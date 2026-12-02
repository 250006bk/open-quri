// バックエンドが生成したスライドを、learning-app と同じ部品で描いて測る（画面に出さない窓で checkSlides を呼ぶ）
import { BrowserWindow } from "electron";
import path from "node:path";

export interface SlideCheckRequest {
  request_id: string;
  markdown: string;
}

export interface SlideCheckReport {
  slides: number;
  overflowing: number[];
  invalidFigures: number[];
  figureIssues: { slide: number; issue: string }[];
}

// 原稿が大きすぎると描くのに時間がかかり、窓の描画も重くなる（生成するスライドは 30 枚程度まで）
const MAX_MARKDOWN_LENGTH = 200_000;

// バックエンドは要求を送ってから 60 秒で打ち切る。待ち行列で待つ時間も含めてその前に切り上げ、捨てられる結果を描かない
const CHECK_DEADLINE_MS = 55_000;

type CheckResult = { ok: true; report: SlideCheckReport } | { ok: false; error: string };

export class SlideChecker {
  private window: BrowserWindow | null = null;
  private ready: Promise<void> | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, (result: CheckResult) => void>();
  // 1 つの窓で 1 つずつ描く（同時に描くと、測る間に別のスライドが混ざる）
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly appOrigin: string) {}

  check(markdown: string): Promise<SlideCheckReport> {
    if (markdown.length > MAX_MARKDOWN_LENGTH) {
      return Promise.reject(new Error("スライドの原稿が大きすぎます"));
    }
    // 期限は受け付けたときから数える（前の検査を待つ間も、バックエンドの待ち時間は進む）
    const deadline = Date.now() + CHECK_DEADLINE_MS;
    const run = this.queue.then(() => this.runWithTimeout(markdown, deadline));
    this.queue = run.catch(() => undefined);
    return run;
  }

  // 窓が固まったりクラッシュしたりして結果が来なくても、待ちをほどき、窓を作り直す
  private async runWithTimeout(markdown: string, deadline: number): Promise<SlideCheckReport> {
    const remaining = deadline - Date.now();
    // 待っている間に期限が過ぎた要求は、バックエンドがもう結果を待っていないので描かない
    if (remaining <= 0) throw new Error("前の検査を待つ間に時間切れになりました");
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        this.close();
        reject(new Error("スライドを描いて測るのに時間がかかりすぎました"));
      }, remaining);
    });
    try {
      return await Promise.race([this.run(markdown), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async run(markdown: string): Promise<SlideCheckReport> {
    const window = await this.open();
    const id = this.nextId++;
    // 原稿はスクリプトに埋め込まず、IPC で渡す（preload/slide-check.ts が checkSlides に渡す）
    const result = await new Promise<CheckResult>((resolve) => {
      this.pending.set(id, resolve);
      window.webContents.send("slide-check:request", id, markdown);
    });
    if (!result.ok) throw new Error(`スライドを描いて測れませんでした: ${result.error}`);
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
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        preload: path.join(__dirname, "..", "preload", "slide-check.js"),
      },
    });
    // 画面に出していなくても描画と requestAnimationFrame を止めない（はみ出しを測るため）
    window.webContents.setBackgroundThrottling(false);
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    // この窓の IPC だけを受ける（ほかの窓から結果を偽って送らせない）
    window.webContents.ipc.on("slide-check:result", (_event, id: number, result: CheckResult) => {
      this.pending.get(id)?.(result);
      this.pending.delete(id);
    });
    const registered = new Promise<void>((resolve) => {
      window.webContents.ipc.once("slide-check:ready", () => resolve());
    });
    // 描く処理が落ちたり応答しなくなったりしたら窓を閉じる（待っている検査は closed で失敗させる）
    window.webContents.on("render-process-gone", () => window.destroy());
    window.on("unresponsive", () => window.destroy());
    window.on("closed", () => {
      this.window = null;
      this.ready = null;
      for (const resolve of this.pending.values()) resolve({ ok: false, error: "窓が閉じられた" });
      this.pending.clear();
    });
    this.window = window;
    this.ready = window.loadURL(`${this.appOrigin}/?slide-check`).then(() => registered);
    return this.ready.then(() => window);
  }

  close(): void {
    this.window?.destroy();
  }
}
