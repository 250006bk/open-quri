// Python のバックエンド（apps/desktop/backend）を子プロセスとして動かし、標準入出力の JSON 行でやり取りする
import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";

const BACKEND_DIR = path.resolve(__dirname, "../../backend");

// バックエンドからの 1 行。どの要求への応答かを id で示す（cloud_get・open_url は id を持たない）
export interface BackendEvent {
  id?: string;
  event: string;
  [key: string]: unknown;
}

export interface CloudGetRequest {
  request_id: string;
  path: string;
}

type EventHandler = (message: BackendEvent) => void;

// 開発中は uv でバックエンドを起動する。同梱した Python で動かすときは QURI_DESKTOP_BACKEND_CMD で差し替える
function backendCommand(): { command: string; args: string[] } {
  if (process.env.QURI_DESKTOP_BACKEND_CMD) {
    const [command, ...args] = process.env.QURI_DESKTOP_BACKEND_CMD.split(" ");
    return { command, args };
  }
  return {
    command: "uv",
    args: ["run", "--quiet", "--project", BACKEND_DIR, "quri-desktop-backend", "serve"],
  };
}

const TERMINAL_EVENTS = new Set(["done", "error", "cancelled"]);

export class Backend {
  private readonly handlers = new Map<string, EventHandler>();
  private nextId = 1;
  private readonly process: ChildProcessWithoutNullStreams;

  constructor(callbacks: {
    onCloudGet: (request: CloudGetRequest) => void;
    onOpenUrl: (url: string) => void;
    onExit: (code: number | null) => void;
  }) {
    const { command, args } = backendCommand();
    this.process = spawn(command, args, {
      cwd: BACKEND_DIR,
      env: { ...process.env, PYTHONUNBUFFERED: "1" },
      stdio: ["pipe", "pipe", "pipe"],
    });
    readline.createInterface({ input: this.process.stdout }).on("line", (line) => {
      let message: BackendEvent;
      try {
        message = JSON.parse(line) as BackendEvent;
      } catch {
        console.error("[backend] 応答を読めませんでした:", line);
        return;
      }
      if (message.event === "cloud_get") {
        callbacks.onCloudGet(message as unknown as CloudGetRequest);
        return;
      }
      if (message.event === "open_url") {
        callbacks.onOpenUrl(String(message.url));
        return;
      }
      const handler = message.id ? this.handlers.get(message.id) : undefined;
      if (!handler || !message.id) return;
      handler(message);
      if (TERMINAL_EVENTS.has(message.event)) this.handlers.delete(message.id);
    });
    this.process.stderr.on("data", (chunk: Buffer) => process.stderr.write(`[backend] ${chunk}`));
    this.process.on("exit", (code) => callbacks.onExit(code));
  }

  write(message: object): void {
    this.process.stdin.write(`${JSON.stringify(message)}\n`);
  }

  // 要求を送り、イベントを onEvent で受け取る。要求の ID を返す
  request(method: string, params: object, onEvent?: EventHandler): string {
    const id = String(this.nextId++);
    if (onEvent) this.handlers.set(id, onEvent);
    this.write({ id, method, params });
    return id;
  }

  // 1 つの結果だけを待つ要求（status など）。最後に受け取った done 以外のイベントを返す
  call(method: string, params: object = {}): Promise<BackendEvent | null> {
    return new Promise((resolve, reject) => {
      let result: BackendEvent | null = null;
      this.request(method, params, (message) => {
        if (message.event === "error") reject(new Error(String(message.message)));
        else if (message.event === "done") resolve(result);
        else result = message;
      });
    });
  }

  cancel(id: string): void {
    this.write({ id: `cancel-${id}`, method: "cancel", params: { target: id } });
  }

  stop(): void {
    // 標準入力を閉じると、バックエンドは実行中の処理を止めて終わる
    this.process.stdin.end();
  }
}
