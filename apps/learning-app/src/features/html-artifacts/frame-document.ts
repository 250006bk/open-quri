// javascript: の URL は nonce を持てないので、script 要素を nonce で許すと止まる（子の枠の最初の文書では、メインプロセスが WebRTC を消すより先に動くため）。nonce は秘密でなくてよい
const NONCE = 'quri'

// 外へは何も読み込ませず、送らせない。教材は 1 つのファイルに収める約束なので、外の画像・フォント・通信は要らない（CSP で止まらない WebRTC は、デスクトップ版のメインプロセスがどの枠からも消し、検査ではつなごうとしたことを止めた読み込みとして返す）
const POLICY = [
  "default-src 'none'",
  `script-src 'nonce-${NONCE}'`,
  "script-src-attr 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'media-src data: blob:',
  'font-src data:',
  "form-action 'none'",
  "base-uri 'none'",
].join('; ')

const BUTTONS = 'button, [role="button"], input[type="button"], input[type="submit"]'
const INTERACTIVE = 'button, [role="button"], input, select, textarea, [contenteditable], summary'

// 教材より先に動く口（枠は opaque origin なので宛先は '*'）。検査では例外と止めた読み込みを集め、ボタンを 1 回ずつ押してから、途中で何が起きても結果を送る
const hostScript = (check: boolean) =>
  `
(() => {
  const check = ${check};
  const post = (message) => parent.postMessage({ source: 'quri-artifact', ...message }, '*');
  window.quri = Object.freeze({
    report(result) {
      let plain;
      try { plain = JSON.parse(JSON.stringify(result)); } catch { return; }
      post({ type: 'report', result: plain });
    },
  });
  if (!check) return;
  const errors = [];
  const blocked = [];
  const note = (list, text) => {
    const line = String(text).slice(0, 300);
    if (list.length < 10 && !list.includes(line)) list.push(line);
  };
  const describe = (value) => { try { return String(value); } catch { return typeof value; } };
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  addEventListener('error', (event) => {
    note(errors, event.lineno ? event.message + ' (line ' + event.lineno + ')' : event.message);
  });
  addEventListener('unhandledrejection', (event) => {
    note(errors, 'Unhandled rejection: ' + describe(event.reason));
  });
  document.addEventListener('securitypolicyviolation', (event) => {
    note(blocked, event.effectiveDirective + ' ' + event.blockedURI);
  });
  const refuseWebRTC = function (config) {
    let servers = '';
    try { servers = config.iceServers.flatMap((server) => server?.urls ?? server?.url ?? []).filter((url) => typeof url === 'string' && url).join(' '); } catch {}
    note(blocked, 'webrtc ' + (servers || 'RTCPeerConnection'));
    throw new DOMException('WebRTC is not available in Quri HTML artifacts', 'SecurityError');
  };
  window.RTCPeerConnection = refuseWebRTC;
  window.webkitRTCPeerConnection = refuseWebRTC;
  addEventListener('load', async () => {
    const report = { errors, blocked, textLength: 0, overflowsWidth: false, interactive: 0 };
    try {
      await pause(300);
      report.textLength = document.body ? document.body.innerText.trim().length : 0;
      report.overflowsWidth = document.documentElement.scrollWidth > innerWidth + 1;
      report.interactive = document.querySelectorAll('${INTERACTIVE}').length;
      const clicked = new Set();
      for (let i = 0; i < 30; i++) {
        const target = [...document.querySelectorAll('${BUTTONS}')].find(
          (element) => !clicked.has(element) && !element.disabled
        );
        if (!target) break;
        clicked.add(target);
        if (typeof target.click === 'function') target.click();
        else target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await pause(0);
      }
      await pause(100);
    } catch (error) {
      note(errors, 'Check failed: ' + describe(error));
    } finally {
      post({ type: 'check', report });
    }
  });
})();
`
    // 例外の行番号を教材の原稿の行と合わせるため、前に置くものは 1 行にする（どの文も ; で終える）
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')

// 教材の script の開始タグに nonce を足す（引用符を使わないのは、スクリプトの文字列の中の <script を壊さないため）。後ろに空白を置いて <script/> の / を nonce の値にせず、HTML がタグ名の終わりとする文字の前だけを見る。行は増やさない
const withNonce = (html: string) => html.replace(/<script(?=[\t\n\f\r />])/gi, `$& nonce=${NONCE} `)

/** sandbox="allow-scripts" の枠の srcdoc（表示と検査で同じもの）。教材の文書は後ろに付け、CSP と口を教材のどのコードよりも先に効かせる */
export function buildFrameDocument(html: string, options: { check: boolean }): string {
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><script nonce=${NONCE}>${hostScript(options.check)}</script>${withNonce(html)}`
}
