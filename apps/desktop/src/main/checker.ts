// バックエンドが生成した教材（スライド・HTML の教材）を、learning-app と同じ部品で描いて測る（画面に出さないウィンドウで learning-app の検査を呼ぶ）
import { BrowserWindow } from "electron";
import path from "node:path";
import { isolatedWebPreferences } from "./web-preferences";

// 原稿が大きすぎると描くのに時間がかかり、ウィンドウの描画も重くなる（生成するスライドは 30 枚程度まで。HTML の教材は 1 つのファイルに収める）
const MAX_SOURCE_LENGTH: Record<CheckName, number> = {
  "slide-check": 200_000,
  "html-check": 300_000,
};

// バックエンド（Python の len）と同じく Unicode の文字数で数える。length は UTF-16 の単位数なので、絵文字の多い原稿はバックエンドを通ってもここで断られ、AI が同じ原稿で呼び直し続ける
function exceeds(source: string, limit: number): boolean {
  if (source.length <= limit) return false;
  let count = 0;
  for (const _character of source) if (++count > limit) return true;
  return false;
}

// バックエンドは要求を送ってから 60 秒で打ち切る。待ち行列で待つ時間も含めてその前に切り上げ、捨てられる結果を描かない
const CHECK_DEADLINE_MS = 55_000;

type CheckResult = { ok: true; report: unknown } | { ok: false; error: string };

export class Checker {
  private window: BrowserWindow | null = null;
  private ready: Promise<void> | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, (result: CheckResult) => void>();
  // 1 つのウィンドウで 1 つずつ描く（同時に描くと、測る間に別の原稿が混ざる）
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly appOrigin: string,
    private readonly name: CheckName,
  ) {}

  check(source: string): Promise<unknown> {
    if (exceeds(source, MAX_SOURCE_LENGTH[this.name])) {
      return Promise.reject(new Error(`${this.name}: 原稿が大きすぎます`));
    }
    // 期限は受け付けたときから数える（前の検査を待つ間も、バックエンドの待ち時間は進む）
    const deadline = Date.now() + CHECK_DEADLINE_MS;
    const run = this.queue.then(() => this.runWithTimeout(source, deadline));
    this.queue = run.catch(() => undefined);
    return run;
  }

  // ウィンドウが固まったりクラッシュしたりして結果が来なくても、待ちをほどき、ウィンドウを作り直す
  private async runWithTimeout(source: string, deadline: number): Promise<unknown> {
    const remaining = deadline - Date.now();
    // 待っている間に期限が過ぎた要求は、バックエンドがもう結果を待っていないので描かない
    if (remaining <= 0) throw new Error(`${this.name}: 前の検査を待つ間に時間切れになりました`);
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        this.close();
        reject(new Error(`${this.name}: 描いて測るのに時間がかかりすぎました`));
      }, remaining);
    });
    try {
      return await Promise.race([this.run(source), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async run(source: string): Promise<unknown> {
    const window = await this.open();
    const id = this.nextId++;
    // 原稿はスクリプトに埋め込まず、IPC で渡す（preload/check.ts が learning-app の検査に渡す）
    const result = await new Promise<CheckResult>((resolve) => {
      this.pending.set(id, resolve);
      window.webContents.send(`${this.name}:request`, id, source);
    });
    if (!result.ok) throw new Error(`${this.name}: 描いて測れませんでした: ${result.error}`);
    return result.report;
  }

  private open(): Promise<BrowserWindow> {
    if (this.window && !this.window.isDestroyed() && this.ready) {
      return this.ready.then(() => this.window as BrowserWindow);
    }
    const window = new BrowserWindow({
      show: false,
      // スライド（1280×720）を等倍で描ける大きさ
      width: 1400,
      height: 900,
      webPreferences: isolatedWebPreferences(path.join(__dirname, "..", "preload", "check.js")),
    });
    // 画面に出していなくても描画と requestAnimationFrame を止めない（はみ出しを測るため）
    window.webContents.setBackgroundThrottling(false);
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    // このウィンドウの IPC だけを受ける（ほかのウィンドウから結果を偽って送らせない）
    window.webContents.ipc.on(`${this.name}:result`, (_event, id: number, result: CheckResult) => {
      this.pending.get(id)?.(result);
      this.pending.delete(id);
    });
    const registered = new Promise<void>((resolve) => {
      window.webContents.ipc.once(`${this.name}:ready`, () => resolve());
    });
    // 描く処理が落ちたり応答しなくなったりしたらウィンドウを閉じる（待っている検査は closed で失敗させる）
    window.webContents.on("render-process-gone", () => window.destroy());
    window.on("unresponsive", () => window.destroy());
    window.on("closed", () => {
      this.window = null;
      this.ready = null;
      for (const resolve of this.pending.values()) resolve({ ok: false, error: "ウィンドウが閉じられた" });
      this.pending.clear();
    });
    this.window = window;
    this.ready = window.loadURL(`${this.appOrigin}/?${this.name}`).then(() => registered);
    return this.ready.then(() => window);
  }

  close(): void {
    this.window?.destroy();
  }
}
