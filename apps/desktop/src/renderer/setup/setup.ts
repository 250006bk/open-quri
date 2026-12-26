// モジュールにせず、そのままスクリプトとして読み込むため import を使わず window.desktop だけを使う
const bridge = window.desktop;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} がありません`);
  return found as T;
}

function quriStatusText(signedIn: boolean, loginUnreadable: boolean): string {
  if (signedIn) return "ログイン済み";
  if (loginUnreadable) {
    return "保存したログイン情報を読めませんでした（mac でキーチェーンの使用が許可されなかったなど）。もう一度ログインしてください。";
  }
  return "ログインしていません";
}

const CONNECTION_NAMES: Record<AiConnectionKind, string> = {
  chatgpt: "ChatGPT のプラン",
  api_key: "OpenAI の API キー",
};

const REJECTED_TEXTS: Record<AiConnectionKind, string> = {
  chatgpt:
    "ChatGPT との接続が無効になりました（期限が切れた、ChatGPT の設定で接続を外したなど）。もう一度サインインしてください。",
  api_key:
    "OpenAI の API キーが無効になりました（キーを削除したなど）。使えるキーで、もう一度接続してください。",
};

const LEFTOVER_TEXT =
  "前の接続の情報をファイルから消せなかったため、次に起動したときに、前の接続に戻ることがあります。";

function aiStatusText({ connection, model, storage, leftover, rejected }: SetupStatus["ai"]): string {
  if (!connection && rejected) return leftover ? REJECTED_TEXTS[rejected] + LEFTOVER_TEXT : REJECTED_TEXTS[rejected];
  const current = connection ? `${CONNECTION_NAMES[connection]}で接続済み（モデル ${model}）` : "接続していません";
  // 次の起動で起きることを左右するので、ほかの知らせより先に見せる
  if (leftover) return `${current}。${LEFTOVER_TEXT}`;
  if (storage === "unreadable") {
    return "保存した接続の情報を読めませんでした（mac でキーチェーンの使用が許可されなかったなど）。もう一度接続してください。";
  }
  if (storage === "unsaved") {
    return `${current}。接続の情報を暗号化して保存できなかったため、次に起動したときに、もう一度接続が必要です。`;
  }
  return current;
}

function renderFolders(folders: string[]): void {
  const items = folders.map((folder) => {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.className = "url";
    name.textContent = folder;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "外す";
    remove.addEventListener("click", () => void run(remove, () => bridge.removeFolder(folder)));
    item.append(name, remove);
    return item;
  });
  element("folders").replaceChildren(...items);
}

async function refresh(): Promise<void> {
  element("retry").hidden = true;
  let status: SetupStatus;
  try {
    status = await bridge.status();
  } catch (error) {
    // 状態がわからないとどのボタンも出せないので、確かめ直すボタンを出す
    showError(error);
    element("retry").hidden = false;
    return;
  }
  const { quriSignedIn, quriLoginUnreadable, ai, folders } = status;
  renderFolders(folders);
  element("quri-status").textContent = quriStatusText(quriSignedIn, quriLoginUnreadable);
  element("quri-login").hidden = quriSignedIn;
  element("ai-status").textContent = aiStatusText(ai);
  element("ai-connect").hidden = ai.connection !== null;
  // 次に接続を替えるときに、前に入れたキーと断られた理由を残さない
  if (ai.connection) {
    element<HTMLInputElement>("api-key").value = "";
    element("api-key-error").textContent = "";
  }
  element("ai-disconnect").hidden = ai.connection === null;
  element("ai-delete-leftover").hidden = !ai.leftover;
  element<HTMLButtonElement>("open-app").disabled = !(quriSignedIn && ai.connection);
}

function showError(error: unknown, id = "error"): void {
  element(id).textContent = (error as Error).message.replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    "",
  );
}

async function run(button: HTMLButtonElement, action: () => Promise<void>): Promise<void> {
  button.disabled = true;
  element("error").textContent = "";
  try {
    await action();
  } catch (error) {
    showError(error);
  } finally {
    button.disabled = false;
    await refresh();
  }
}

// 待つ間もボタンを押せるままにし、押し直したらやり直す。画面を戻すのは最後に始めたログインが終わったときだけ
let quriLoginRun = 0;
async function quriLogin(): Promise<void> {
  const current = ++quriLoginRun;
  element("error").textContent = "";
  try {
    await bridge.quriLogin();
  } catch (error) {
    if (current === quriLoginRun) showError(error);
  } finally {
    if (current === quriLoginRun) {
      element("quri-code").hidden = true;
      element("quri-url-row").hidden = true;
      await refresh();
    }
  }
}

bridge.onQuriCode((code, url) => {
  element("quri-code").hidden = false;
  element("quri-url-row").hidden = false;
  element("quri-code").textContent = `ブラウザに表示されたコードが ${code} であることを確かめて、承認してください。`;
  element("quri-url").textContent = url;
});

// Quri と同じく、待つ間もボタンを押せるままにし、押し直したらやり直す（前のサインインはバックエンドが止める）
let chatgptLoginRun = 0;
async function chatgptLogin(): Promise<void> {
  const current = ++chatgptLoginRun;
  element("error").textContent = "";
  element("chatgpt-url-row").hidden = true;
  try {
    await bridge.chatgptLogin();
  } catch (error) {
    if (current === chatgptLoginRun) showError(error);
  } finally {
    if (current === chatgptLoginRun) {
      element("chatgpt-retry").hidden = true;
      element("chatgpt-url-row").hidden = true;
      await refresh();
    }
  }
}

bridge.onChatgptUrl((url) => {
  element("chatgpt-retry").hidden = false;
  element("chatgpt-url-row").hidden = false;
  element("chatgpt-url").textContent = url;
});

async function connectApiKey(): Promise<void> {
  const button = element<HTMLButtonElement>("api-key-connect");
  element("api-key-error").textContent = "";
  button.disabled = true;
  button.textContent = "確認しています…";
  try {
    await bridge.connectApiKey(element<HTMLInputElement>("api-key").value);
    // 接続できると、バックエンドは待っているサインインを止める。止まった知らせを失敗として残さない
    element("error").textContent = "";
    await refresh();
  } catch (error) {
    // 画面の下端の #error は、入力欄を見ていると見えないことがあるので、入力欄のそばに出す
    showError(error, "api-key-error");
  } finally {
    button.disabled = false;
    button.textContent = "API キーで接続";
  }
}

async function disconnectAi(): Promise<void> {
  element("error").textContent = "";
  try {
    await bridge.disconnectAi();
    // 解除すると、バックエンドは確かめている API キーと待っているサインインも止める。止まった知らせを失敗として残さない
    element("error").textContent = "";
    element("api-key-error").textContent = "";
    await refresh();
  } catch (error) {
    showError(error);
  }
}

function copyButton(id: string, copy: () => Promise<void>): void {
  element(id).addEventListener("click", () => {
    void copy().then(() => {
      const button = element(id);
      button.classList.add("copied");
      setTimeout(() => button.classList.remove("copied"), 1200);
    });
  });
}

element("quri-login").addEventListener("click", () => void quriLogin());
copyButton("quri-copy", () => bridge.copyQuriLoginUrl());
element("chatgpt-login").addEventListener("click", () => void chatgptLogin());
copyButton("chatgpt-copy", () => bridge.copyChatgptLoginUrl());
element("api-key-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void connectApiKey();
});
element("ai-disconnect").addEventListener("click", () => void disconnectAi());
const deleteLeftover = element<HTMLButtonElement>("ai-delete-leftover");
deleteLeftover.addEventListener("click", () => void run(deleteLeftover, () => bridge.deleteAiLeftover()));
const addFolder = element<HTMLButtonElement>("add-folder");
addFolder.addEventListener("click", () => void run(addFolder, () => bridge.addFolder()));
element("open-app").addEventListener("click", () => void bridge.openApp());

element("retry").addEventListener("click", () => {
  element("error").textContent = "";
  void refresh();
});

void refresh();
