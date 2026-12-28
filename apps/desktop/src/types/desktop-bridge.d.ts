// 準備画面と設定画面に preload が公開する操作（main と preload で共有する型。画面の側は、同じ形の learning-app の src/features/desktop-setup/bridge.ts）

// OS の鍵で暗号化して預かる秘密（ChatGPT の資格情報と OpenAI の API キー）の保管の状態。unreadable は保存したものを読めなかった、unsaved は暗号化して保存できず、アプリを閉じると消える
type SecretStorage = "ok" | "unreadable" | "unsaved";

// AI への接続（どちらか 1 つ）。chatgpt は ChatGPT のプラン、api_key は OpenAI の API キー
type AiConnectionKind = "chatgpt" | "api_key";

interface SetupStatus {
  quriSignedIn: boolean;
  // 保存したログイン情報を読めなかった（mac でキーチェーンの確認が拒否されたなど）
  quriLoginUnreadable: boolean;
  // connection が null なら接続していない。storage は、いまの接続（なければ、保存してあった接続）の情報の保管の状態。leftover は、前の接続の情報のファイルを消せずに残していて、次に起動すると前の接続に戻りうること。rejected は、OpenAI に断られて無効になり、まだ接続し直していない接続
  ai: {
    connection: AiConnectionKind | null;
    model: string;
    storage: SecretStorage;
    leftover: boolean;
    rejected: AiConnectionKind | null;
  };
  // AI に読ませてよいと選んだ手元のフォルダ（絶対パス）
  folders: string[];
}

interface DesktopBridge {
  status(): Promise<SetupStatus>;
  quriLogin(): Promise<void>;
  copyQuriLoginUrl(): Promise<void>;
  // 会話と教材は残し、準備画面に戻る
  quriLogout(): Promise<void>;
  chatgptLogin(): Promise<void>;
  addFolder(): Promise<void>;
  removeFolder(path: string): Promise<void>;
  copyChatgptLoginUrl(): Promise<void>;
  connectApiKey(apiKey: string): Promise<void>;
  disconnectAi(): Promise<void>;
  // 消せずに残った前の接続の情報を消し直す。いまの接続は変えない
  deleteAiLeftover(): Promise<void>;
  // 学習の画面が持つ表示の設定。設定画面でだけ使える
  displaySettings(): Promise<DisplaySettings>;
  changeDisplay(change: DisplayChange): Promise<DisplaySettings>;
  openApp(): Promise<void>;
  closeSettings(): Promise<void>;
  // 閉じた（隠した）設定画面を、もう一度開いたとき
  onSettingsOpened(callback: () => void): void;
  onQuriCode(callback: (code: string, url: string) => void): void;
  onChatgptUrl(callback: (url: string) => void): void;
}

interface Window {
  desktop: DesktopBridge;
}
