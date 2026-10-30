// 準備画面: クラウドの Quri へのログインと ChatGPT への接続がそろったら、learning-app を開く
// （preload が公開した window.desktop だけを使う。モジュールにせず、そのままスクリプトとして読み込む）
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

async function run(button: HTMLButtonElement, action: () => Promise<void>): Promise<void> {
  button.disabled = true;
  element("error").textContent = "";
  try {
    await action();
  } catch (error) {
    element("error").textContent = (error as Error).message.replace(
      /^Error invoking remote method '[^']+': (Error: )?/,
      "",
    );
  } finally {
    button.disabled = false;
    element("quri-code").hidden = true;
    await refresh();
  }
}

bridge.onQuriCode((code) => {
  const message = element("quri-code");
  message.hidden = false;
  message.textContent = `ブラウザに表示されたコードが ${code} であることを確かめて、承認してください。`;
});

for (const [id, action] of [
  ["quri-login", () => bridge.quriLogin()],
  ["chatgpt-login", () => bridge.chatgptLogin()],
] as const) {
  const button = element<HTMLButtonElement>(id);
  button.addEventListener("click", () => void run(button, action));
}
element("open-app").addEventListener("click", () => void bridge.openApp());

refresh().catch((error: Error) => {
  element("error").textContent = error.message;
});
