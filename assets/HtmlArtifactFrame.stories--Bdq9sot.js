import{r as x,j as v}from"./iframe-xfno1bAX.js";import"./preload-helper-PPVm8Dsz.js";const C="quri",j=["default-src 'none'",`script-src 'nonce-${C}'`,"script-src-attr 'unsafe-inline'","style-src 'unsafe-inline'","img-src data: blob:","media-src data: blob:","font-src data:","form-action 'none'","base-uri 'none'"].join("; "),W='button, [role="button"], input[type="button"], input[type="submit"]',N='button, [role="button"], input, select, textarea, [contenteditable], summary',B=e=>`
(() => {
  const check = ${e};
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
      report.interactive = document.querySelectorAll('${N}').length;
      const clicked = new Set();
      for (let i = 0; i < 30; i++) {
        const target = [...document.querySelectorAll('${W}')].find(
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
`.split(`
`).map(t=>t.trim()).filter(Boolean).join(" "),H=e=>e.replace(/<script(?=[\t\n\f\r />])/gi,`$& nonce=${C} `);function A(e,t){return`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${j}"><script nonce=${C}>${B(t.check)}<\/script>${H(e)}`}const O=10,P=300;function k(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function S(e){return Array.isArray(e)?e.filter(t=>typeof t=="string").slice(0,O).map(t=>t.slice(0,P)):[]}function q(e){return typeof e=="number"&&Number.isFinite(e)?Math.max(0,Math.floor(e)):0}function $(e){const t=k(e)?e:{};return{errors:S(t.errors),blocked:S(t.blocked),textLength:q(t.textLength),overflowsWidth:t.overflowsWidth===!0,interactive:q(t.interactive)}}const E=(e,t)=>e===void 0||t(e),R=e=>typeof e=="number"&&Number.isFinite(e);function F(e){if(!k(e)||typeof e.completed!="boolean")return null;const{completed:t,score:n,maxScore:o,detail:s}=e;return!E(n,R)||!E(o,R)||!E(s,c=>typeof c=="string")?null:{completed:t,...n===void 0?{}:{score:n},...o===void 0?{}:{maxScore:o},...s===void 0?{}:{detail:s.slice(0,P)}}}function M(e){if(!k(e)||e.source!=="quri-artifact")return null;if(e.type==="check")return{type:"check",report:$(e.report)};if(e.type!=="report")return null;const t=F(e.result);return t?{type:"report",result:t}:null}const _=15e3,I=360;function a(e){const t=document.createElement("iframe");t.setAttribute("sandbox","allow-scripts"),t.style.cssText=`position:fixed;left:0;top:0;width:${I}px;height:720px;border:0;pointer-events:none`,t.srcdoc=A(e,{check:!0});let n=()=>{},o,s=!1;const c=new Promise((p,y)=>{n=i=>{const T=t.contentWindow;if(!T||i.origin!=="null"||i.source!==T)return;const b=M(i.data);b?.type==="report"&&(s=!0),b?.type==="check"&&p({...b.report,reported:s})},window.addEventListener("message",n),o=setTimeout(()=>y(new Error("HTML の教材の検査が時間内に終わりませんでした")),_)});return document.body.append(t),c.finally(()=>{clearTimeout(o),window.removeEventListener("message",n),t.remove()})}function L({html:e,title:t,onReport:n}){const o=x.useRef(null),s=x.useMemo(()=>A(e,{check:!1}),[e]);return x.useEffect(()=>{const c=p=>{const y=o.current?.contentWindow;if(!y||p.origin!=="null"||p.source!==y)return;const i=M(p.data);i?.type==="report"&&n(i.result)};return window.addEventListener("message",c),()=>window.removeEventListener("message",c)},[n]),v.jsx("iframe",{ref:o,title:t,sandbox:"allow-scripts",srcDoc:s,className:"size-full border-0 bg-white"})}const{expect:r,fn:D,waitFor:U}=__STORYBOOK_MODULE_TEST__,Y=`<!DOCTYPE html>
<html lang="ja">
<head><meta charset="UTF-8"><title>二分探索</title>
<style>body{font-family:sans-serif;margin:16px}button{margin-right:8px}</style></head>
<body>
<h1>二分探索クイズ</h1>
<p>配列 [1, 3, 5, 7, 9] で 7 を探すとき、最初に比べる値は？</p>
<div id="choices"><button data-v="5">5</button><button data-v="1">1</button><button data-v="9">9</button></div>
<p id="feedback"></p>
<script>
document.querySelectorAll('#choices button').forEach((button) => button.addEventListener('click', () => {
  const ok = button.dataset.v === '5';
  document.getElementById('feedback').textContent = ok ? '正解！真ん中の 5 と比べます' : 'ちがいます';
  document.querySelectorAll('#choices button').forEach((b) => { b.disabled = true; });
  quri.report({ completed: true, score: ok ? 1 : 0, maxScore: 1 });
}));
<\/script>
</body>
</html>`,G={title:"Features/html-artifacts/HtmlArtifactFrame",component:L,args:{html:Y,title:"二分探索",onReport:D()},render:e=>v.jsx("div",{className:"h-[360px] w-[480px] border border-border",children:v.jsx(L,{...e})})},l={},u={args:{html:"<p>読み終えました</p><script>quri.report({ completed: true, score: 3, maxScore: 3 })<\/script>"},play:async({args:e})=>{await U(()=>r(e.onReport).toHaveBeenCalledWith({completed:!0,score:3,maxScore:3}))}},d={play:async()=>{const e=await a(`<!DOCTYPE html><html><body>
<img src="https://example.com/x.png">
<button onclick="doesNotExist()">押す</button>
<script>
try { parent.document.title } catch (e) { setTimeout(() => { throw new Error('parent: ' + e.name) }) }
try { localStorage.length } catch (e) { setTimeout(() => { throw new Error('storage: ' + e.name) }) }
fetch('https://example.com/?typed=secret')
<\/script>
</body></html>`);await r(e.blocked).toEqual(["img-src https://example.com/x.png","connect-src https://example.com/?typed=secret"]),await r(e.errors).toEqual(r.arrayContaining([r.stringContaining("doesNotExist is not defined (line 3)"),r.stringContaining("parent: SecurityError"),r.stringContaining("storage: SecurityError"),r.stringContaining("Failed to fetch")]))}},m={play:async()=>{const e=await a(`<svg width="40" height="40">
<g role="button" onclick="quri.report({ completed: true })"><rect width="40" height="40"/></g>
</svg>`);await r(e.errors).toEqual([]),await r(e.reported).toBe(!0)}},g={play:async()=>{const e=await a(`<button id="b">押す</button>
<script>document.getElementById('b').click = () => { throw new Error('押せない') }<\/script>`);await r(e.errors).toEqual([r.stringContaining("押せない")]),await r(e.textLength).toBe(2)}},h={play:async()=>{const e=await a("<p>途中</p><script>quri.report({ score: 3 }); quri.report(undefined)<\/script>");await r(e.reported).toBe(!1)}},f={play:async()=>{const e=await a(`<p>送る</p><script>
const servers = [{ urls: 'stun:127.0.0.1:9' }, { urls: ['turn:127.0.0.1:9?transport=tcp'], username: 'typed', credential: 'x' }];
for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection']) {
  try { new window[name]({ iceServers: servers }).createDataChannel('x') } catch (e) { setTimeout(() => { throw new Error(name + ': ' + e.name) }) }
}
<\/script>`);await r(e.blocked).toEqual(["webrtc stun:127.0.0.1:9 turn:127.0.0.1:9?transport=tcp"]),await r(e.errors).toEqual([r.stringContaining("RTCPeerConnection: SecurityError"),r.stringContaining("webkitRTCPeerConnection: SecurityError")])}},w={play:async()=>{const e="try{new RTCPeerConnection({iceServers:[{urls:'stun:127.0.0.1:9'}]});parent.postMessage('made','*')}catch(e){parent.postMessage('failed','*')}",t=await a(`<p>送る</p><script>
addEventListener('message', (event) => { if (typeof event.data === 'string') setTimeout(() => { throw new Error('child ran: ' + event.data) }) });
const late = document.createElement('iframe'); late.src = "javascript:${e}"; document.body.appendChild(late);
<\/script><iframe src="javascript:${e}"></iframe><button onclick="quri.report({ completed: true })">終える</button>`);await r(t.errors).toEqual([]),await r(t.blocked).toEqual([r.stringContaining("script-src-elem")]),await r(t.reported).toBe(!0)}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:"{}",...l.parameters?.docs?.source},description:{story:"AI が作った小さなクイズを、アプリから切り離した枠で動かす",...l.parameters?.docs?.description}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    html: '<p>読み終えました</p><script>quri.report({ completed: true, score: 3, maxScore: 3 })<\/script>'
  },
  play: async ({
    args
  }) => {
    await waitFor(() => expect(args.onReport).toHaveBeenCalledWith({
      completed: true,
      score: 3,
      maxScore: 3
    }));
  }
}`,...u.parameters?.docs?.source},description:{story:"教材が quri.report で知らせた結果は、形を確かめてから欄の持ち主に渡る",...u.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  play: async () => {
    // sandbox と CSP は jsdom では効かないので、実際のブラウザで表示と同じ囲いの検査を確かめる
    const report = await checkHtmlArtifact(\`<!DOCTYPE html><html><body>
<img src="https://example.com/x.png">
<button onclick="doesNotExist()">押す</button>
<script>
try { parent.document.title } catch (e) { setTimeout(() => { throw new Error('parent: ' + e.name) }) }
try { localStorage.length } catch (e) { setTimeout(() => { throw new Error('storage: ' + e.name) }) }
fetch('https://example.com/?typed=secret')
<\/script>
</body></html>\`);
    await expect(report.blocked).toEqual(['img-src https://example.com/x.png', 'connect-src https://example.com/?typed=secret']);
    await expect(report.errors).toEqual(expect.arrayContaining([expect.stringContaining('doesNotExist is not defined (line 3)'), expect.stringContaining('parent: SecurityError'), expect.stringContaining('storage: SecurityError'), expect.stringContaining('Failed to fetch')]));
  }
}`,...d.parameters?.docs?.source},description:{story:"!manifest",...d.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  play: async () => {
    const report = await checkHtmlArtifact(\`<svg width="40" height="40">
<g role="button" onclick="quri.report({ completed: true })"><rect width="40" height="40"/></g>
</svg>\`);
    await expect(report.errors).toEqual([]);
    await expect(report.reported).toBe(true);
  }
}`,...m.parameters?.docs?.source},description:{story:"図の中の SVG のボタン（click を持たない要素）も押して、検査の結果を返す",...m.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  play: async () => {
    const report = await checkHtmlArtifact(\`<button id="b">押す</button>
<script>document.getElementById('b').click = () => { throw new Error('押せない') }<\/script>\`);
    await expect(report.errors).toEqual([expect.stringContaining('押せない')]);
    await expect(report.textLength).toBe(2);
  }
}`,...g.parameters?.docs?.source},description:{story:"押す途中で思わぬ例外が起きても、検査は時間切れにならず、例外を結果に入れて返す",...g.parameters?.docs?.description}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  play: async () => {
    const report = await checkHtmlArtifact('<p>途中</p><script>quri.report({ score: 3 }); quri.report(undefined)<\/script>');
    await expect(report.reported).toBe(false);
  }
}`,...h.parameters?.docs?.source},description:{story:"約束の形でない quri.report は、表示の側と同じく知らせたことにしない",...h.parameters?.docs?.description}}};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  play: async () => {
    // CSP は WebRTC を止めないので、STUN / TURN へつなごうとしたことを、止めた読み込みと同じ欄で AI に返すかを実際のブラウザで確かめる
    const report = await checkHtmlArtifact(\`<p>送る</p><script>
const servers = [{ urls: 'stun:127.0.0.1:9' }, { urls: ['turn:127.0.0.1:9?transport=tcp'], username: 'typed', credential: 'x' }];
for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection']) {
  try { new window[name]({ iceServers: servers }).createDataChannel('x') } catch (e) { setTimeout(() => { throw new Error(name + ': ' + e.name) }) }
}
<\/script>\`);
    await expect(report.blocked).toEqual(['webrtc stun:127.0.0.1:9 turn:127.0.0.1:9?transport=tcp']);
    await expect(report.errors).toEqual([expect.stringContaining('RTCPeerConnection: SecurityError'), expect.stringContaining('webkitRTCPeerConnection: SecurityError')]);
  }
}`,...f.parameters?.docs?.source},description:{story:"!manifest",...f.parameters?.docs?.description}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  play: async () => {
    // javascript: の URL の子の枠は、メインプロセスが WebRTC を消すより先に動くので、CSP でスクリプトごと止まるかを実際のブラウザで確かめる
    const child = \`try{new RTCPeerConnection({iceServers:[{urls:'stun:127.0.0.1:9'}]});parent.postMessage('made','*')}catch(e){parent.postMessage('failed','*')}\`;
    const report = await checkHtmlArtifact(\`<p>送る</p><script>
addEventListener('message', (event) => { if (typeof event.data === 'string') setTimeout(() => { throw new Error('child ran: ' + event.data) }) });
const late = document.createElement('iframe'); late.src = "javascript:\${child}"; document.body.appendChild(late);
<\/script><iframe src="javascript:\${child}"></iframe><button onclick="quri.report({ completed: true })">終える</button>\`);
    await expect(report.errors).toEqual([]);
    await expect(report.blocked).toEqual([expect.stringContaining('script-src-elem')]);
    await expect(report.reported).toBe(true);
  }
}`,...w.parameters?.docs?.source}}};const K=["クイズ","結果を知らせる教材","外へ届かない検査","SVGのボタンも押す検査","押す途中で止まっても返す検査","約束の形でない結果の検査","WebRTCを使う教材の検査","javascriptのURLの枠を動かさない検査"];export{m as SVGのボタンも押す検査,f as WebRTCを使う教材の検査,K as __namedExportsOrder,G as default,w as javascriptのURLの枠を動かさない検査,l as クイズ,d as 外へ届かない検査,g as 押す途中で止まっても返す検査,h as 約束の形でない結果の検査,u as 結果を知らせる教材};
