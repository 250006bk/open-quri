// 設定画面。学習の画面を読み込み直さず（回答の途中でも止めず）、同じウィンドウの上に重ねる
import { type BrowserWindow, type WebContents, WebContentsView } from "electron";
import { isolatedWebPreferences } from "./web-preferences";

export class SettingsView {
  private view: WebContentsView | null = null;

  constructor(
    private readonly window: BrowserWindow,
    private readonly page: { preload: string; file: string; guard: (contents: WebContents) => void },
  ) {
    // ウィンドウの resize では、位置も同時に変わったときに、まだ前の大きさが返る
    window.contentView.on("bounds-changed", () => this.fit());
  }

  get contents(): WebContents | null {
    return this.view?.webContents ?? null;
  }

  open(): void {
    if (this.view) {
      this.view.setVisible(true);
      // 隠れている間に変わった状態（接続が無効になった理由など）を見せる
      this.view.webContents.send("setup:settings-opened");
      this.view.webContents.focus();
      return;
    }
    const view = new WebContentsView({ webPreferences: isolatedWebPreferences(this.page.preload) });
    // 後ろの学習の画面が透けて見えるようにする
    view.setBackgroundColor("#00000000");
    this.page.guard(view.webContents);
    this.view = view;
    this.window.contentView.addChildView(view);
    this.fit();
    // hash で、準備画面ではなく設定画面として開く（learning-app の main.desktop-setup.tsx）
    void view.webContents.loadFile(this.page.file, { hash: "settings" });
    view.webContents.focus();
  }

  // 捨てずに隠す。待っているサインインやキーの確認の結果を、開き直したときに見せるため
  close(): void {
    if (!this.view) return;
    this.view.setVisible(false);
    this.window.webContents.focus();
  }

  // 学習の画面から離れるとき
  discard(): void {
    const view = this.view;
    if (!view) return;
    this.view = null;
    this.window.contentView.removeChildView(view);
    // 外しただけでは終わらず、待っている操作とメモリが残る
    view.webContents.close();
  }

  private fit(): void {
    const { width, height } = this.window.contentView.getBounds();
    this.view?.setBounds({ x: 0, y: 0, width, height });
  }
}
