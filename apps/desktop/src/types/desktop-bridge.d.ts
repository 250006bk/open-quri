// 準備画面に preload が公開する操作（main・preload・準備画面で共有する型）

// OS の鍵で暗号化して預かる秘密（ChatGPT の資格情報など）の保管の状態。unreadable は保存したものを読めなかった、unsaved は暗号化して保存できず、アプリを閉じると消える
type SecretStorage = "ok" | "unreadable" | "unsaved";

interface SetupStatus {
  quriSignedIn: boolean;
  // 保存したログイン情報を読めなかった（mac でキーチェーンの確認が拒否されたなど）
  quriLoginUnreadable: boolean;
  chatgpt: { signed_in: boolean; model: string; storage: SecretStorage };
  // AI に読ませてよいと選んだ手元のフォルダ（絶対パス）
  folders: string[];
}

interface DesktopBridge {
  status(): Promise<SetupStatus>;
  quriLogin(): Promise<void>;
  copyQuriLoginUrl(): Promise<void>;
  chatgptLogin(): Promise<void>;
  addFolder(): Promise<void>;
  removeFolder(path: string): Promise<void>;
  copyChatgptLoginUrl(): Promise<void>;
  openApp(): Promise<void>;
  onQuriCode(callback: (code: string, url: string) => void): void;
  onChatgptUrl(callback: (url: string) => void): void;
}

interface Window {
  desktop: DesktopBridge;
}
