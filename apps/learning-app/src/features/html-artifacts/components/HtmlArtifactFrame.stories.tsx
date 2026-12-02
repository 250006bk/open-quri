import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, waitFor } from 'storybook/test'
import { checkHtmlArtifact } from '../check-html-artifact'
import { HtmlArtifactFrame } from './HtmlArtifactFrame'

const quiz = `<!DOCTYPE html>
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
</script>
</body>
</html>`

const meta = {
  title: 'Features/html-artifacts/HtmlArtifactFrame',
  component: HtmlArtifactFrame,
  args: { html: quiz, title: '二分探索', onReport: fn() },
  render: (args) => (
    <div className="h-[360px] w-[480px] border border-border">
      <HtmlArtifactFrame {...args} />
    </div>
  ),
} satisfies Meta<typeof HtmlArtifactFrame>

export default meta
type Story = StoryObj<typeof meta>

/** AI が作った小さなクイズを、アプリから切り離した枠で動かす */
export const クイズ: Story = {}

/** 教材が quri.report で知らせた結果は、形を確かめてから欄の持ち主に渡る */
export const 結果を知らせる教材: Story = {
  args: {
    html: '<p>読み終えました</p><script>quri.report({ completed: true, score: 3, maxScore: 3 })</script>',
  },
  play: async ({ args }) => {
    await waitFor(() =>
      expect(args.onReport).toHaveBeenCalledWith({ completed: true, score: 3, maxScore: 3 })
    )
  },
}

/** !manifest */
export const 外へ届かない検査: Story = {
  play: async () => {
    // sandbox と CSP は jsdom では効かないので、実際のブラウザで表示と同じ囲いの検査を確かめる
    const report = await checkHtmlArtifact(`<!DOCTYPE html><html><body>
<img src="https://example.com/x.png">
<button onclick="doesNotExist()">押す</button>
<script>
try { parent.document.title } catch (e) { setTimeout(() => { throw new Error('parent: ' + e.name) }) }
try { localStorage.length } catch (e) { setTimeout(() => { throw new Error('storage: ' + e.name) }) }
fetch('https://example.com/?typed=secret')
</script>
</body></html>`)

    await expect(report.blocked).toEqual([
      'img-src https://example.com/x.png',
      'connect-src https://example.com/?typed=secret',
    ])
    await expect(report.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('doesNotExist is not defined (line 3)'),
        expect.stringContaining('parent: SecurityError'),
        expect.stringContaining('storage: SecurityError'),
        expect.stringContaining('Failed to fetch'),
      ])
    )
  },
}

/** 図の中の SVG のボタン（click を持たない要素）も押して、検査の結果を返す */
export const SVGのボタンも押す検査: Story = {
  play: async () => {
    const report = await checkHtmlArtifact(`<svg width="40" height="40">
<g role="button" onclick="quri.report({ completed: true })"><rect width="40" height="40"/></g>
</svg>`)

    await expect(report.errors).toEqual([])
    await expect(report.reported).toBe(true)
  },
}

/** 押す途中で思わぬ例外が起きても、検査は時間切れにならず、例外を結果に入れて返す */
export const 押す途中で止まっても返す検査: Story = {
  play: async () => {
    const report = await checkHtmlArtifact(`<button id="b">押す</button>
<script>document.getElementById('b').click = () => { throw new Error('押せない') }</script>`)

    await expect(report.errors).toEqual([expect.stringContaining('押せない')])
    await expect(report.textLength).toBe(2)
  },
}

/** 約束の形でない quri.report は、表示の側と同じく知らせたことにしない */
export const 約束の形でない結果の検査: Story = {
  play: async () => {
    const report = await checkHtmlArtifact(
      '<p>途中</p><script>quri.report({ score: 3 }); quri.report(undefined)</script>'
    )

    await expect(report.reported).toBe(false)
  },
}

/** !manifest */
export const WebRTCを使う教材の検査: Story = {
  play: async () => {
    // CSP は WebRTC を止めないので、STUN / TURN へつなごうとしたことを、止めた読み込みと同じ欄で AI に返すかを実際のブラウザで確かめる
    const report = await checkHtmlArtifact(`<p>送る</p><script>
const servers = [{ urls: 'stun:127.0.0.1:9' }, { urls: ['turn:127.0.0.1:9?transport=tcp'], username: 'typed', credential: 'x' }];
for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection']) {
  try { new window[name]({ iceServers: servers }).createDataChannel('x') } catch (e) { setTimeout(() => { throw new Error(name + ': ' + e.name) }) }
}
</script>`)

    await expect(report.blocked).toEqual(['webrtc stun:127.0.0.1:9 turn:127.0.0.1:9?transport=tcp'])
    await expect(report.errors).toEqual([
      expect.stringContaining('RTCPeerConnection: SecurityError'),
      expect.stringContaining('webkitRTCPeerConnection: SecurityError'),
    ])
  },
}

export const javascriptのURLの枠を動かさない検査: Story = {
  play: async () => {
    // javascript: の URL の子の枠は、メインプロセスが WebRTC を消すより先に動くので、CSP でスクリプトごと止まるかを実際のブラウザで確かめる
    const child = `try{new RTCPeerConnection({iceServers:[{urls:'stun:127.0.0.1:9'}]});parent.postMessage('made','*')}catch(e){parent.postMessage('failed','*')}`
    const report = await checkHtmlArtifact(`<p>送る</p><script>
addEventListener('message', (event) => { if (typeof event.data === 'string') setTimeout(() => { throw new Error('child ran: ' + event.data) }) });
const late = document.createElement('iframe'); late.src = "javascript:${child}"; document.body.appendChild(late);
</script><iframe src="javascript:${child}"></iframe><button onclick="quri.report({ completed: true })">終える</button>`)

    await expect(report.errors).toEqual([])
    await expect(report.blocked).toEqual([expect.stringContaining('script-src-elem')])
    await expect(report.reported).toBe(true)
  },
}
