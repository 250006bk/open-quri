// 設定画面の「表示」。言語と外観は学習の画面（learning-app）が持つので、読むのも変えるのもそこへ頼む
import type { WebContents } from "electron";

type DisplayResult = { ok: true; settings: DisplaySettings } | { ok: false; error: string };

// 学習の画面が固まっていても、設定画面を待たせ続けない
const TIMEOUT_MS = 15_000;

export class DisplaySettingsClient {
  private nextId = 1;
  private readonly pending = new Map<number, (result: DisplayResult) => void>();

  // change が null なら、変えずに今の設定だけを受け取る
  async request(learningApp: WebContents, change: DisplayChange | null): Promise<DisplaySettings> {
    const id = this.nextId++;
    let timer: NodeJS.Timeout | undefined;
    try {
      const result = await new Promise<DisplayResult>((resolve) => {
        this.pending.set(id, resolve);
        timer = setTimeout(
          () => resolve({ ok: false, error: "学習の画面から返事がありませんでした。もう一度お試しください。" }),
          TIMEOUT_MS,
        );
        learningApp.send("display:request", id, change);
      });
      if (!result.ok) throw new Error(result.error);
      return result.settings;
    } finally {
      clearTimeout(timer);
      this.pending.delete(id);
    }
  }

  receive(id: number, result: DisplayResult): void {
    this.pending.get(id)?.(result);
  }
}
