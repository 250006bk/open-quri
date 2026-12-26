// ChatGPT のサインイン（auth.openai.com）と回答のモデル（api.openai.com の Responses API）の代わり
import { setTimeout as sleep } from "node:timers/promises";

export type ModelOutput =
  | { type: "text"; text: string }
  | { type: "tool_call"; name: string; arguments: Record<string, unknown> };

/** モデルへの 1 回の要求に返すもの */
export type ModelReply = ModelOutput[];

const DEFAULT_REPLY: ModelReply = [{ type: "text", text: "動作確認用の固定の回答です。" }];
// 使えない API キーの代わり。ほかのキーは、どれも使えるものとして受け付ける
const REJECTED_API_KEYS = new Map([
  ["sk-verify-invalid", { status: 401, code: "invalid_api_key" }],
  ["sk-verify-no-credit", { status: 429, code: "insufficient_quota" }],
]);
// 本物の OpenAI で起こる、質問にそのままでは答えられない状態。接続し直しが要るのは revoked だけ
const CONDITIONS = ["normal", "revoked", "expired", "unavailable", "usage-limit"] as const;
export type OpenAICondition = (typeof CONDITIONS)[number];
// トークンを更新している途中で、画面の読み込み直しや終了を起こせるだけの長さ
const SLOW_REFRESH_MS = 5_000;
// 本物の OpenAI がプランの利用上限で返した文。コードはわかっていないので付けない
const PLAN_LIMIT_MESSAGE =
  "The ChatGPT user has reached their Subscription Sharing usage limit. Ask the user to try again after their usage limit resets or use an API key instead.";
const CLIENT_ID = "verify-chatgpt-client";
const PLAN_USAGE_SCOPE = "chatgpt.tokens.use.direct";
const CALLBACK_ATTEMPTS = 50;
const CALLBACK_INTERVAL_MS = 100;
const DELTA_LENGTH = 12;
const DELTA_INTERVAL_MS = 15;

export function parseModelReply(text: string): ModelReply {
  const value: unknown = JSON.parse(text);
  const valid =
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((output: Partial<Record<string, unknown>> | null) => {
      if (output?.type === "text") return typeof output.text === "string";
      if (output?.type !== "tool_call" || typeof output.name !== "string") return false;
      return typeof output.arguments === "object" && output.arguments !== null;
    });
  if (!valid) {
    throw new Error(
      '回答は [{"type":"text","text":"…"}] か [{"type":"tool_call","name":"…","arguments":{…}}] の形で渡してください',
    );
  }
  return value as ModelReply;
}

export function parseCondition(text: string): OpenAICondition {
  const condition = CONDITIONS.find((name) => name === text);
  if (!condition) throw new Error(`OpenAI の状態は ${CONDITIONS.join("・")} のどれかで渡してください`);
  return condition;
}

const refuse = (status: number, code: string) =>
  Response.json({ error: { message: `動作確認用に断りました: ${code}`, code } }, { status });

const bearerOf = (request: Request) => request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";

function idToken(nonce: string): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = {
    iss: "https://auth.openai.com",
    aud: CLIENT_ID,
    sub: "verify-user",
    nonce,
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  return `${encode({ alg: "none" })}.${encode(claims)}.`;
}

function* deltas(text: string): Generator<string> {
  const characters = Array.from(text);
  for (let i = 0; i < characters.length; i += DELTA_LENGTH) {
    yield characters.slice(i, i + DELTA_LENGTH).join("");
  }
}

/** Responses API のストリームのイベントを、届く順に並べる */
export function* responseEvents(
  reply: ModelReply,
  responseNumber: number,
  model: string,
): Generator<{ type: string } & Record<string, unknown>> {
  let sequence = 0;
  const event = (type: string, body: object) => ({ type, sequence_number: sequence++, ...body });
  const response = (status: string, output: object[], usage: object | null) => ({
    id: `resp_${responseNumber}`,
    object: "response",
    created_at: Math.floor(Date.now() / 1000),
    status,
    model,
    output,
    usage,
    parallel_tool_calls: true,
    tool_choice: "auto",
    tools: [],
  });
  yield event("response.created", { response: response("in_progress", [], null) });
  const items: object[] = [];
  for (const [output_index, output] of reply.entries()) {
    const item_id = `item_${responseNumber}_${output_index}`;
    if (output.type === "text") {
      const position = { item_id, output_index, content_index: 0 };
      const message = { id: item_id, type: "message", role: "assistant" };
      const part = { type: "output_text", text: "", annotations: [] };
      yield event("response.output_item.added", { output_index, item: { ...message, status: "in_progress", content: [] } });
      yield event("response.content_part.added", { ...position, part });
      for (const delta of deltas(output.text)) {
        yield event("response.output_text.delta", { ...position, delta, logprobs: [] });
      }
      const donePart = { ...part, text: output.text };
      yield event("response.output_text.done", { ...position, text: output.text, logprobs: [] });
      yield event("response.content_part.done", { ...position, part: donePart });
      const item = { ...message, status: "completed", content: [donePart] };
      yield event("response.output_item.done", { output_index, item });
      items.push(item);
    } else {
      const args = JSON.stringify(output.arguments);
      const call = { id: item_id, type: "function_call", call_id: `call_${responseNumber}_${output_index}`, name: output.name };
      yield event("response.output_item.added", { output_index, item: { ...call, status: "in_progress", arguments: "" } });
      yield event("response.function_call_arguments.delta", { item_id, output_index, delta: args });
      yield event("response.function_call_arguments.done", { item_id, output_index, name: output.name, arguments: args });
      const item = { ...call, status: "completed", arguments: args };
      yield event("response.output_item.done", { output_index, item });
      items.push(item);
    }
  }
  const usage = {
    input_tokens: 1,
    input_tokens_details: { cached_tokens: 0 },
    output_tokens: 1,
    output_tokens_details: { reasoning_tokens: 0 },
    total_tokens: 2,
  };
  yield event("response.completed", { response: response("completed", items, usage) });
}

/** 本物と同じく、200 で始めたストリームの途中で利用上限を伝える */
function* planLimitEvents(responseNumber: number, model: string): Generator<{ type: string }> {
  for (const event of responseEvents([], responseNumber, model)) {
    if (event.type === "response.created") yield event;
  }
  const refusal = { type: "error", error: { message: PLAN_LIMIT_MESSAGE } };
  yield refusal;
}

function eventStream(events: Iterator<{ type: string }>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = events.next();
      if (next.done) {
        controller.close();
        return;
      }
      controller.enqueue(encoder.encode(`event: ${next.value.type}\ndata: ${JSON.stringify(next.value)}\n\n`));
      await sleep(DELTA_INTERVAL_MS);
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream" } });
}

export class FakeOpenAI {
  private readonly replies: ModelReply[] = [];
  private readonly nonces = new Map<string, string>();
  private readonly onModelRequest: (body: unknown) => void;
  private count = 0;
  private condition: Exclude<OpenAICondition, "revoked" | "expired"> = "normal";
  // 取り消したあとに使えるようになったトークンと API キー。取り消すまでは null で、前の起動で保存されたものも含めてどれも受け付ける
  private usable: Set<string> | null = null;
  private readonly refusedKeys = new Set<string>();
  // 期限が切れたあとに発行したアクセストークン。期限を切らすまでは null
  private unexpired: Set<string> | null = null;
  // 更新用トークンは 1 回しか使えない
  private readonly spent = new Set<string>();
  private readonly slowRefreshMs: number;

  constructor(onModelRequest: (body: unknown) => void, slowRefreshMs = SLOW_REFRESH_MS) {
    this.onModelRequest = onModelRequest;
    this.slowRefreshMs = slowRefreshMs;
  }

  /** モデルへの次の要求に返すものを足す。足したものがなくなったら、固定の文を返す */
  enqueue(reply: ModelReply): void {
    this.replies.push(reply);
  }

  /** 次の要求からの状態を決める。revoked は今の資格情報を取り消し、expired は今のアクセストークンだけを期限切れにする */
  become(condition: OpenAICondition): void {
    if (condition === "revoked") this.usable = new Set();
    if (condition === "expired") this.unexpired = new Set();
    this.condition = condition === "revoked" || condition === "expired" ? "normal" : condition;
  }

  /** 開いたサインイン画面（signIn）で許可した・拒んだときと同じ通知を、バックエンドの受け口へ送る */
  async finishSignIn({ searchParams }: URL, decision: "approve" | "deny"): Promise<void> {
    const callback = new URL(searchParams.get("redirect_uri") ?? "");
    callback.searchParams.set("state", searchParams.get("state") ?? "");
    if (decision === "approve") {
      const code = `code-${++this.count}`;
      this.nonces.set(code, searchParams.get("nonce") ?? "");
      callback.searchParams.set("code", code);
      callback.searchParams.set("client_id", CLIENT_ID);
    } else {
      callback.searchParams.set("error", "access_denied");
    }
    // バックエンドは、サインイン画面を開かせたあとに受け口を開く。人が許可するより早く送るので、開くまで待つ
    for (let attempt = 1; ; attempt++) {
      try {
        await fetch(callback);
        return;
      } catch (error) {
        if (attempt === CALLBACK_ATTEMPTS) {
          throw new Error("バックエンドがサインインの通知を受け取れませんでした", { cause: error });
        }
        await sleep(CALLBACK_INTERVAL_MS);
      }
    }
  }

  async handle(request: Request, pathname: string): Promise<Response> {
    if (pathname === "/api/accounts/oauth/token") return this.token(new URLSearchParams(await request.text()));
    if (pathname === "/v1/responses") return this.respond(request);
    return Response.json({ error: { message: `動作確認用の OpenAI にない要求です: ${pathname}` } }, { status: 404 });
  }

  private isRevoked(credential: string): boolean {
    return this.usable !== null && !this.usable.has(credential);
  }

  private async token(params: URLSearchParams): Promise<Response> {
    if (this.condition === "unavailable") return Response.json({ error: "server_error" }, { status: 503 });
    const refreshToken = params.get("refresh_token");
    if (refreshToken !== null && this.isRevoked(refreshToken)) {
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    }
    if (refreshToken !== null) {
      if (this.spent.has(refreshToken)) return refuse(401, "refresh_token_reused");
      this.spent.add(refreshToken);
      if (this.unexpired) await sleep(this.slowRefreshMs);
    }
    const number = ++this.count;
    const nonce = this.nonces.get(params.get("code") ?? "");
    const access_token = `verify-chatgpt-access-${number}`;
    const refresh_token = `verify-chatgpt-refresh-${number}`;
    this.usable?.add(access_token).add(refresh_token);
    this.unexpired?.add(access_token);
    return Response.json({
      access_token,
      refresh_token,
      scope: `openid offline_access ${PLAN_USAGE_SCOPE}`,
      // 更新のときは ID トークンを返さない（nonce はサインインのときだけ確かめられる）
      ...(nonce === undefined ? {} : { id_token: idToken(nonce) }),
    });
  }

  private async respond(request: Request): Promise<Response> {
    const credential = bearerOf(request);
    const rejected = REJECTED_API_KEYS.get(credential);
    if (rejected) return refuse(rejected.status, rejected.code);
    // 期限の切れたアクセストークンと同じく断り、トークンの取り直しまで進ませる
    if (this.condition === "unavailable") return refuse(credential.startsWith("sk-") ? 503 : 401, "unavailable");
    const isPlan = credential.startsWith("verify-chatgpt-");
    if (this.condition === "usage-limit" && !isPlan) return refuse(429, "insufficient_quota");
    if (isPlan && this.unexpired?.has(credential) === false) {
      return refuse(401, "token_expired");
    }
    const body = (await request.json()) as { model: string; stream?: boolean; tools?: unknown[] };
    if (this.condition === "usage-limit") return eventStream(planLimitEvents(++this.count, body.model));
    // API キーの確認だけが、ストリームもツールも使わない
    const isKeyCheck = !body.stream && !body.tools?.length;
    // 確認で初めて見る API キーは、新しいキーとして受け付ける
    if (isKeyCheck && !this.refusedKeys.has(credential)) this.usable?.add(credential);
    if (this.isRevoked(credential)) {
      this.refusedKeys.add(credential);
      return refuse(401, "invalid_api_key");
    }
    this.onModelRequest(body);
    // API キーの確認には固定の応答を返し、会話などのために足した回答を使い切らない
    const reply = (isKeyCheck ? undefined : this.replies.shift()) ?? DEFAULT_REPLY;
    const events = responseEvents(reply, ++this.count, body.model);
    // API キーで接続しているときのメモリの更新は、ツールを使うが、ストリームは使わない
    if (!body.stream) return Response.json([...events].at(-1)?.response);
    return eventStream(events);
  }
}
