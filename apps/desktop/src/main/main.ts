// Quri デスクトップアプリの外殻（検証用）
//
// - 画面は learning-app（ローカル demo-api モードでビルドし、app://quri/ で配る。learning-app のコードは変えない）
// - main が app://quri/v1/* を振り分ける: チャット・スレッドはローカルのバックエンド、そのほかはクラウドの Quri
// - Auth0 のトークンは main だけが持ち、ChatGPT の資格情報はバックエンドだけが持つ。画面にはどちらも渡さない
// - ログイン・サインインは OS のブラウザで行う
import {
  app,
  BrowserWindow,
  dialog,
  type IpcMainInvokeEvent,
  ipcMain,
  net,
  protocol,
  session,
  shell,
} from "electron";
import path from "node:path";
import { Backend, type CloudGetRequest } from "./backend";
import * as cloudAuth from "./cloud-auth";
import { cloudApiUrl, materialsOrigin, invalidSettings } from "./config";
import { createHandler } from "./router";

const APP_ORIGIN = "app://quri";
// バックエンドが開いてよい URL（ChatGPT のサインイン画面だけ）
const CHATGPT_SIGN_IN_HOST = "auth.openai.com";
// バックエンドがクラウドから読んでよいもの（講座と講義の詳細だけ）。「..」などで外れないよう、slug の文字も絞る
const BACKEND_READABLE_PATH = /^\/v1\/courses\/[\w-]+(\/lectures\/[\w-]+)?$/;

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let backend: Backend;

function showSetup(): void {
  // 画面の読み込み中に要求がいくつも 401 になっても、準備画面へ戻すのは一度だけにする
  if (!mainWindow || mainWindow.webContents.getURL().startsWith("file://")) return;
  void mainWindow.loadFile(path.join(__dirname, "..", "renderer", "setup", "setup.html"));
}

// クラウドがトークンを拒否したら、保存したログイン情報を捨て、準備画面でログインし直してもらう
// （捨てないと、ローカルの有効期限内は「ログイン済み」と表示され、ログインのボタンが出ない）
function rejectCloudLogin(): void {
  cloudAuth.logout();
  setTimeout(showSetup, 0);
}

// バックエンドがクラウドの Quri を読むとき（講座・講義の名前など）は、main がトークンを付けて取りに行く
async function cloudGet({ request_id, path: apiPath }: CloudGetRequest): Promise<void> {
  let result: { request_id: string; status: number; body: unknown };
  try {
    if (!BACKEND_READABLE_PATH.test(apiPath)) throw new Error(`許可していないパス: ${apiPath}`);
    const target = new URL(apiPath, cloudApiUrl);
    const response = await net.fetch(target.toString(), {
      headers: { authorization: `Bearer ${cloudAuth.accessToken()}` },
    });
    if (response.status === 401) rejectCloudLogin();
    result = {
      request_id,
      status: response.status,
      body: response.ok ? await response.json() : null,
    };
  } catch (error) {
    console.error("[cloud_get]", error);
    result = { request_id, status: 502, body: null };
  }
  backend.write({ method: "cloud_result", params: result });
}

function startBackend(): void {
  backend = new Backend({
    onCloudGet: (request) => void cloudGet(request),
    onOpenUrl: (url) => {
      const target = URL.parse(url);
      if (target?.protocol === "https:" && target.hostname === CHATGPT_SIGN_IN_HOST) {
        void shell.openExternal(target.toString());
      }
    },
    onExit: (code) => console.error(`[backend] 終了しました (code=${code})`),
  });
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    title: "Quri",
    webPreferences: {
      preload: path.join(__dirname, "..", "preload", "setup.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  mainWindow = window;
  // 外部のリンクは OS のブラウザで開き、アプリの画面は app://quri と準備画面の外へ移動させない
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(`${APP_ORIGIN}/`) && !url.startsWith("file://")) event.preventDefault();
  });
  showSetup();
}

// 準備画面（クラウドの Quri へのログインと、ChatGPT のサインイン）からだけ呼べる操作。
// 読み込み中は frame の URL がまだ空のことがあるので、learning-app（app://）からでないことを確かめる
// （preload も、準備画面にしか操作を公開しない）
function assertFromSetupPage(event: IpcMainInvokeEvent): void {
  const fromSetup =
    event.sender === mainWindow?.webContents && !event.senderFrame?.url.startsWith("app:");
  if (!fromSetup) throw new Error("unexpected sender");
}

ipcMain.handle("setup:status", async (event): Promise<SetupStatus> => {
  assertFromSetupPage(event);
  const chatgpt = await backend.call("status");
  return {
    quriSignedIn: cloudAuth.accessToken() !== null,
    quriLoginUnreadable: cloudAuth.storedLoginUnreadable(),
    chatgpt: {
      signed_in: chatgpt?.signed_in === true,
      model: typeof chatgpt?.model === "string" ? chatgpt.model : "",
    },
  };
});

ipcMain.handle("setup:quri-login", async (event) => {
  assertFromSetupPage(event);
  await cloudAuth.login((code) => event.sender.send("setup:quri-code", code));
});

ipcMain.handle("setup:chatgpt-login", async (event) => {
  assertFromSetupPage(event);
  await backend.call("login");
});

ipcMain.handle("setup:open-app", async (event) => {
  assertFromSetupPage(event);
  await mainWindow?.loadURL(`${APP_ORIGIN}/`);
});

// 教材ファイルの配信元は Web 版のオリジンにしか CORS を許可していないため、app://quri からも読めるようにする
// （検証用の回避。製品では配信元の CORS にアプリのオリジンを足すか、main 経由で取得する）
function allowMaterialsFromApp(): void {
  session.defaultSession.webRequest.onHeadersReceived(
    { urls: [`${materialsOrigin}/*`] },
    (details, callback) => {
      const responseHeaders = Object.fromEntries(
        Object.entries(details.responseHeaders ?? {}).filter(
          ([name]) => name.toLowerCase() !== "access-control-allow-origin",
        ),
      );
      responseHeaders["Access-Control-Allow-Origin"] = [APP_ORIGIN];
      callback({ responseHeaders });
    },
  );
}

void app.whenReady().then(() => {
  if (invalidSettings.length > 0) {
    dialog.showErrorBox(
      "接続先の設定が足りないか、正しくありません",
      `次の環境変数を正しく設定してから起動してください: ${invalidSettings.join(", ")}`,
    );
    app.quit();
    return;
  }
  allowMaterialsFromApp();
  startBackend();
  protocol.handle(
    "app",
    createHandler({
      backend,
      accessToken: () => cloudAuth.accessToken(),
      // ログインしていなければ、準備画面に戻ってログインしてもらう
      onLoginRequired: () => setTimeout(showSetup, 0),
      onTokenRejected: rejectCloudLogin,
    }),
  );
  createWindow();
});

app.on("window-all-closed", () => app.quit());

app.on("before-quit", () => backend?.stop());
