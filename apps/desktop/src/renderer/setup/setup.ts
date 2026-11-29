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
    return "保存したログイン情報を読めませんでした（キーチェーンの使用が許可されなかったなど）。もう一度ログインしてください。";
  }
  return "ログインしていません";
}

async function refresh(): Promise<void> {
  const { quriSignedIn, quriLoginUnreadable, chatgpt } = await bridge.status();
  element("quri-status").textContent = quriStatusText(quriSignedIn, quriLoginUnreadable);
  element("quri-login").hidden = quriSignedIn;
  element("chatgpt-status").textContent = chatgpt.signed_in
    ? `接続済み（モデル ${chatgpt.model}）`
    : "接続していません";
  element("chatgpt-login").hidden = chatgpt.signed_in;
  element<HTMLButtonElement>("open-app").disabled = !(quriSignedIn && chatgpt.signed_in);
}

function showError(error: unknown): void {
  element("error").textContent = (error as Error).message.replace(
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

element("quri-login").addEventListener("click", () => void quriLogin());
element("quri-copy").addEventListener("click", () => {
  void bridge.copyQuriLoginUrl().then(() => {
    const button = element("quri-copy");
    button.classList.add("copied");
    setTimeout(() => button.classList.remove("copied"), 1200);
  });
});
const chatgptLogin = element<HTMLButtonElement>("chatgpt-login");
chatgptLogin.addEventListener("click", () => void run(chatgptLogin, () => bridge.chatgptLogin()));
element("open-app").addEventListener("click", () => void bridge.openApp());

refresh().catch((error: Error) => {
  element("error").textContent = error.message;
});
