// 画面に出さないウィンドウで描いて測る待ち行列のテスト（Electron のウィンドウと IPC は偽物に置き換え、時計を進めて確かめる）
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Listener = (...args: unknown[]) => void;

class FakeWindow extends EventEmitter {
  static created: FakeWindow[] = [];
  destroyed = false;
  readonly sent: { channel: string; id: number; markdown: string }[] = [];
  url = "";
  private readonly ipcEvents = new EventEmitter();
  private readonly contentsEvents = new EventEmitter();
  readonly webContents = {
    setBackgroundThrottling: () => undefined,
    setWindowOpenHandler: () => undefined,
    on: (event: string, listener: Listener) => this.contentsEvents.on(event, listener),
    send: (channel: string, id: number, markdown: string) =>
      this.sent.push({ channel, id, markdown }),
    ipc: {
      on: (channel: string, listener: Listener) => this.ipcEvents.on(channel, listener),
      once: (channel: string, listener: Listener) => this.ipcEvents.once(channel, listener),
    },
  };

  constructor() {
    super();
    FakeWindow.created.push(this);
  }

  loadURL(url: string): Promise<void> {
    this.url = url;
    return Promise.resolve();
  }

  isDestroyed(): boolean {
    return this.destroyed;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.emit("closed");
  }

  /** ウィンドウの中の検査が受け付けられるようになった */
  ready(name: CheckName = "slide-check"): void {
    this.ipcEvents.emit(`${name}:ready`);
  }

  respond(id: number, slides: number, name: CheckName = "slide-check"): void {
    const report = { slides, overflowing: [], invalidFigures: [], figureIssues: [] };
    this.ipcEvents.emit(`${name}:result`, {}, id, { ok: true, report });
  }

  crash(): void {
    this.contentsEvents.emit("render-process-gone");
  }
}

vi.mock("electron", () => ({ BrowserWindow: FakeWindow }));

const { Checker } = await import("./checker");

/** 待ちになっている Promise の続きを進める */
const settle = () => vi.advanceTimersByTimeAsync(0);

describe("Checker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeWindow.created = [];
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("ウィンドウで描いて測った結果を返す", async () => {
    const checker = new Checker("app://quri", "slide-check");
    const result = checker.check("## A");
    await settle();
    const window = FakeWindow.created[0];
    window.ready();
    await settle();

    expect(window.url).toBe("app://quri/?slide-check");
    expect(window.sent).toEqual([{ channel: "slide-check:request", id: 1, markdown: "## A" }]);
    window.respond(window.sent[0].id, 1);

    await expect(result).resolves.toMatchObject({ slides: 1 });
  });

  it("前の検査が応答しないまま期限を過ぎたら、待っていた検査も描かずに打ち切る", async () => {
    const checker = new Checker("app://quri", "slide-check");
    const first = checker.check("## A");
    const second = checker.check("## B");
    const failures = [first.catch((e: Error) => e.message), second.catch((e: Error) => e.message)];
    await settle();
    FakeWindow.created[0].ready();
    await settle();

    // 受け付けてから 55 秒で、応答しないウィンドウを閉じ、待っていた後続も期限切れになる
    await vi.advanceTimersByTimeAsync(55_000);

    expect(await Promise.all(failures)).toEqual([
      "slide-check: 描いて測るのに時間がかかりすぎました",
      "slide-check: 前の検査を待つ間に時間切れになりました",
    ]);
    expect(FakeWindow.created[0].isDestroyed()).toBe(true);
    // 期限を過ぎた後続は描かない（新しいウィンドウも開かず、原稿も送らない）
    expect(FakeWindow.created).toHaveLength(1);
    expect(FakeWindow.created[0].sent.map((s) => s.markdown)).toEqual(["## A"]);
  });

  it("前の検査が時間切れになっても、期限の残っている後続は新しいウィンドウで描いて測る", async () => {
    const checker = new Checker("app://quri", "slide-check");
    const first = checker.check("## A").catch((e: Error) => e.message);
    await settle();
    FakeWindow.created[0].ready();
    await settle();
    await vi.advanceTimersByTimeAsync(30_000);
    const second = checker.check("## B");

    await vi.advanceTimersByTimeAsync(25_000);
    expect(await first).toBe("slide-check: 描いて測るのに時間がかかりすぎました");
    const next = FakeWindow.created[1];
    next.ready();
    await settle();
    next.respond(next.sent[0].id, 2);

    await expect(second).resolves.toMatchObject({ slides: 2 });
    expect(next.sent.map((s) => s.markdown)).toEqual(["## B"]);
  });

  it("描く処理が落ちたら、その検査を失敗させ、次の検査は新しいウィンドウで続ける", async () => {
    const checker = new Checker("app://quri", "slide-check");
    const first = checker.check("## A").catch((e: Error) => e.message);
    await settle();
    FakeWindow.created[0].ready();
    await settle();

    FakeWindow.created[0].crash();

    expect(await first).toBe("slide-check: 描いて測れませんでした: ウィンドウが閉じられた");
    const second = checker.check("## B");
    await settle();
    const next = FakeWindow.created[1];
    next.ready();
    await settle();
    next.respond(next.sent[0].id, 1);
    await expect(second).resolves.toMatchObject({ slides: 1 });
  });

  it("大きすぎる原稿は、ウィンドウを開かずに断る", async () => {
    const checker = new Checker("app://quri", "slide-check");

    await expect(checker.check("a".repeat(200_001))).rejects.toThrow("slide-check: 原稿が大きすぎます");
    expect(FakeWindow.created).toHaveLength(0);
  });

  it("原稿の大きさは Unicode の文字数で数え、絵文字も 1 文字として上限まで受け付ける", async () => {
    const checker = new Checker("app://quri", "slide-check");

    // UTF-16 の length は 400,000 だが、バックエンド（Python の len）と同じ 200,000 文字なので描く
    const accepted = checker.check("😀".repeat(200_000));
    await settle();
    expect(FakeWindow.created).toHaveLength(1);
    await expect(checker.check("😀".repeat(200_001))).rejects.toThrow("slide-check: 原稿が大きすぎます");
    const window = FakeWindow.created[0];
    window.ready();
    await settle();
    window.respond(window.sent[0].id, 1);
    await expect(accepted).resolves.toMatchObject({ slides: 1 });
  });

  it("HTML教材の検査は、その名前の画面とチャンネルで描いて測り、上限も HTML教材のものを使う", async () => {
    const checker = new Checker("app://quri", "html-check");

    await expect(checker.check("a".repeat(300_001))).rejects.toThrow("html-check: 原稿が大きすぎます");
    const result = checker.check("a".repeat(300_000));
    await settle();
    const window = FakeWindow.created[0];
    // 別の検査の準備の知らせでは送らない
    window.ready("slide-check");
    await settle();
    expect(window.sent).toHaveLength(0);
    window.ready("html-check");
    await settle();

    expect(window.url).toBe("app://quri/?html-check");
    expect(window.sent.map((sent) => sent.channel)).toEqual(["html-check:request"]);
    window.respond(window.sent[0].id, 1, "html-check");
    await expect(result).resolves.toMatchObject({ slides: 1 });
  });
});
