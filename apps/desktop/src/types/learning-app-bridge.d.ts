// 学習の画面（learning-app）のメインの枠に preload が公開する口。設定画面を開くことと、画面が持つ表示の設定を渡すことだけで、ログイン・接続・フォルダの操作は含めない。learning-app の src/shells/desktop/desktop-bridge.ts と同じ形

interface DisplaySettings {
  theme: "light" | "dark";
  locale: string;
  locales: { code: string; label: string }[];
}

type DisplayChange = { kind: "theme"; theme: DisplaySettings["theme"] } | { kind: "locale"; locale: string };

interface LearningAppBridge {
  openSettings(): Promise<void>;
  // 設定画面とダイアログを同じ外観にするため、学習の画面の外観を知らせる
  themeChanged(theme: DisplaySettings["theme"]): Promise<void>;
  // 設定画面から頼まれるたびに呼ぶ。change が null なら変えずに、今の設定を返す。返した関数で外す
  serveDisplaySettings(handle: (change: DisplayChange | null) => Promise<DisplaySettings>): () => void;
}

interface Window {
  quriDesktop?: LearningAppBridge;
}
