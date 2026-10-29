// 準備画面に preload が公開する操作（main・preload・準備画面で共有する型）

interface SetupStatus {
  quriSignedIn: boolean;
  chatgpt: { signed_in: boolean; model: string };
}

interface DesktopBridge {
  status(): Promise<SetupStatus>;
  quriLogin(): Promise<void>;
  chatgptLogin(): Promise<void>;
  openApp(): Promise<void>;
  onQuriCode(callback: (code: string) => void): void;
}

interface Window {
  desktop: DesktopBridge;
}
