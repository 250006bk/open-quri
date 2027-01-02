import{j as e,r as $}from"./iframe-xfno1bAX.js";import{C as s,a as q}from"./chat-message-CPWskrS-.js";import{C as A}from"./chat-markdown-CQt7ZgPa.js";import{C as x,b as a,I as k}from"./InstructorQuestionPopover-CfPW2RuC.js";import"./instructorQuestionCoachmarkStore-BUhnSUVw.js";import"./api-context-yz-PfsPm.js";import"./platform-DTCI2wB0.js";import{u as L}from"./messages-B0j0kEfs.js";import"./prompt-input-Ds469E1P.js";import"./react-error-boundary--mX8LAXE.js";import"./api-DpuF4Rz7.js";import{T as C,a as j}from"./thumbs-up-Br3K7vfl.js";import{C as M}from"./copy-DYv7OeWE.js";import"./preload-helper-PPVm8Dsz.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./createLucideIcon-Ct492c1d.js";import"./check-CYUNGfQE.js";import"./button-kK-ZwjIn.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./label--F58oxvM.js";import"./index-QTrI3xGD.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./popover-C5JVNq69.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-BhxH1TTT.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./textarea-CAQs1Gsi.js";import"./tooltip-BRi5C8nr.js";import"./content-locale-C40Yjg_x.js";import"./x-BiS0nRQm.js";import"./circle-check-DqfcYVws.js";import"./info-Cff6Slm7.js";import"./loader-circle-DtwC3yXW.js";import"./middleware-3xuusGPK.js";import"./search-B35cVT7G.js";import"./file-text-lSFYS_L8.js";import"./index-hNU1DSyb.js";const Ne={title:"Components/ui/ChatMessage",component:s,tags:["autodocs"],parameters:{layout:"padded"},decorators:[r=>e.jsx("div",{className:"mx-auto max-w-2xl space-y-4",children:e.jsx(r,{})})]},b={args:{role:"user",children:"逆伝播法について教えて"}},y={args:{role:"assistant",children:"逆伝播法（Backpropagation）は、ニューラルネットワークの学習において最も重要なアルゴリズムの一つです。出力層から入力層に向かって誤差を伝播させ、各重みの勾配を効率的に計算します。"}},_={args:{role:"assistant"},render:r=>e.jsxs(s,{...r,children:[e.jsx("p",{children:"逆伝播法のポイントは以下の通りです："}),e.jsxs("ul",{className:"mt-2 list-disc space-y-1 pl-5",children:[e.jsxs("li",{children:[e.jsx("strong",{children:"連鎖律"}),"を使って勾配を計算"]}),e.jsx("li",{children:"出力層から入力層へ逆方向に伝播"}),e.jsx("li",{children:"各層の重みを勾配降下法で更新"})]}),e.jsx("pre",{className:"mt-3 rounded-lg bg-muted p-3 text-sm",children:e.jsx("code",{children:`loss = criterion(output, target)
loss.backward()
optimizer.step()`})})]})},t={render:()=>e.jsxs(s,{role:"assistant",children:[e.jsx("p",{children:"学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01 の範囲から始め、学習曲線を観察しながら調整します。"}),e.jsxs(x,{children:[e.jsx(a,{label:"Good",children:e.jsx(C,{className:"size-3.5"})}),e.jsx(a,{label:"Bad",children:e.jsx(j,{className:"size-3.5"})}),e.jsx(a,{label:"コピー",children:e.jsx(M,{className:"size-3.5"})})]})]})},n={render:()=>e.jsxs(s,{role:"assistant",children:[e.jsx("p",{children:"学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01 の範囲から始め、学習曲線を観察しながら調整します。"}),e.jsxs(x,{children:[e.jsx(a,{label:"Good",active:!0,children:e.jsx(C,{className:"size-3.5",fill:"currentColor"})}),e.jsx(a,{label:"Bad",children:e.jsx(j,{className:"size-3.5"})}),e.jsx(a,{label:"コピー",children:e.jsx(M,{className:"size-3.5"})})]})]})},o={render:()=>e.jsxs(s,{role:"assistant",children:[e.jsx("p",{children:"学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01 の範囲から始め、学習曲線を観察しながら調整します。"}),e.jsxs(x,{children:[e.jsx(a,{label:"Good",children:e.jsx(C,{className:"size-3.5"})}),e.jsx(a,{label:"Bad",active:!0,children:e.jsx(j,{className:"size-3.5",fill:"currentColor"})}),e.jsx(a,{label:"コピー",children:e.jsx(M,{className:"size-3.5"})})]})]})},i={render:()=>e.jsxs(s,{role:"assistant",children:[e.jsx("p",{children:"学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01 の範囲から始め、学習曲線を観察しながら調整します。"}),e.jsxs(x,{children:[e.jsx(a,{label:"Good",active:!0,disabled:!0,children:e.jsx(C,{className:"size-3.5",fill:"currentColor"})}),e.jsx(a,{label:"Bad",disabled:!0,children:e.jsx(j,{className:"size-3.5"})}),e.jsx(a,{label:"コピー",children:e.jsx(M,{className:"size-3.5"})})]})]})},T="学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01 の範囲から始め、学習曲線を観察しながら調整します。";function S({popover:r}){return e.jsxs(s,{role:"assistant",children:[e.jsx("p",{children:T}),e.jsxs(x,{children:[e.jsx(a,{label:"Good",children:e.jsx(C,{className:"size-3.5"})}),e.jsx(a,{label:"Bad",children:e.jsx(j,{className:"size-3.5"})}),e.jsx(a,{label:"コピー",children:e.jsx(M,{className:"size-3.5"})}),r]})]})}const c={render:()=>e.jsx(G,{})};function G(){const[r,U]=$.useState(!1),[I,v]=$.useState(!1),[B,N]=$.useState(!1);return e.jsx(S,{popover:e.jsx(k,{open:r,onOpenChange:z=>{U(z),z||N(!1)},canAskInstructor:!0,scopeLabel:"LLM講座 2026 Spring / 第3回",initialQuestion:"学習率の決め方について教えてください",isSubmitting:I,submitted:B,onSubmit:()=>{v(!0),window.setTimeout(()=>{v(!1),N(!0)},600)}})})}const l={render:()=>e.jsx(P,{})};function P(){const r=L();return e.jsx(S,{popover:e.jsx(k,{open:!1,onOpenChange:()=>{},canAskInstructor:!1,disabledReason:r("chat_ask_instructor_scope_required"),initialQuestion:"",onSubmit:()=>{}})})}const d={render:()=>e.jsx(F,{})};function F(){const r=L();return e.jsx(S,{popover:e.jsx(k,{open:!1,onOpenChange:()=>{},canAskInstructor:!1,disabledReason:r("chat_ask_instructor_pending_reason"),initialQuestion:"",onSubmit:()=>{}})})}const f={render:()=>e.jsxs("div",{className:"space-y-4",children:[e.jsx(s,{role:"user",children:"ニューラルネットワークとは何ですか？"}),e.jsx(s,{role:"assistant",children:"ニューラルネットワークは、人間の脳の神経回路を模倣した計算モデルです。入力層、隠れ層、出力層から構成され、各層のニューロン間の重みを学習によって調整します。"}),e.jsx(s,{role:"user",children:"隠れ層の数はどうやって決めるの？"}),e.jsx(s,{role:"assistant",children:"隠れ層の数は問題の複雑さに依存します。一般的に、単純な問題では1〜2層、複雑なパターン認識では多層（ディープラーニング）が有効です。過学習に注意しながら実験的に決定することが多いです。"})]})},p={args:{role:"user",children:"この記事が参考になりました：https://www.example.com/very/long/path/that/exceeds/the/bubble/width/and/should/wrap/properly/instead/of/overflowing/the/container/boundary?query=parameter&another=value&token=abcdef1234567890"}},m={render:()=>e.jsxs("div",{className:"space-y-4",children:[e.jsx(s,{role:"user",children:"参考になるURLを教えて"}),e.jsx(s,{role:"assistant",children:e.jsx(A,{children:`以下のリンクを参照してください：

https://www.example.com/very/long/path/that/exceeds/the/bubble/width/and/should/wrap/properly/instead/of/overflowing/the/container/boundary?query=parameter&another=value&token=abcdef1234567890

また、Markdownリンクも正しく折り返されます：

[長いリンクテキストの例](https://www.example.com/another/extremely/long/url/path/to/verify/that/markdown/links/also/break/correctly/within/the/chat/bubble/boundary)

通常のテキストと混在する場合も問題ありません。詳細は https://developer.mozilla.org/ja/docs/Web/CSS/overflow-wrap を参照してください。`})})]})},h={render:()=>e.jsxs("div",{className:"space-y-4",children:[e.jsx(s,{role:"user",children:"逆伝播法の数式を教えて"}),e.jsx(s,{role:"assistant",children:e.jsx(A,{children:`逆伝播法では連鎖律を使って勾配を計算します。

インライン数式の例: 損失関数 $L = \\frac{1}{2}(y - \\hat{y})^2$

重みの更新式（ディスプレイ数式）:

$$w_{ij}^{(l)} := w_{ij}^{(l)} - \\eta \\frac{\\partial L}{\\partial w_{ij}^{(l)}}$$

ここで $\\eta$ は学習率、$l$ は層のインデックスです。

活性化関数としてシグモイド関数 $\\sigma(x) = \\frac{1}{1 + e^{-x}}$ を使う場合：

$$\\frac{\\partial L}{\\partial w_{ij}^{(l)}} = \\delta_j^{(l)} \\cdot a_i^{(l-1)}$$`})})]})},u={render:()=>e.jsx(s,{role:"assistant",children:e.jsx(A,{children:String.raw`短い式 $x^2 + y^2 = z^2$ は文章の途中にあります。

長い式 $\displaystyle \frac{a_1+a_2+a_3+a_4+a_5+a_6+a_7+a_8+a_9+a_{10}+a_{11}+a_{12}}{\sqrt{1+\frac{x_1^2+x_2^2}{1+y_1^2+y_2^2}}}$ の続きです。

背の高い式 $\displaystyle \sum_{i=1}^{n} \frac{\sqrt{\frac{x_i^2+1}{y_i^2+1}}}{1+\frac{1}{1+x_i}}$ も読めます。

ブロック数式:

$$
\displaystyle \frac{a_1+a_2+a_3+a_4+a_5+a_6+a_7+a_8+a_9+a_{10}+a_{11}+a_{12}}{1+x^2}
$$`})})},g={render:()=>e.jsxs("div",{className:"space-y-4",children:[e.jsx(s,{role:"user",children:"Python のサンプルコードを見せて"}),e.jsx(s,{role:"assistant",children:e.jsx(A,{children:`以下が Python の例です。

\`\`\`python
def fibonacci(n: int) -> list[int]:
    """n 番目までのフィボナッチ数列を返す"""
    if n <= 0:
        return []
    seq = [0, 1]
    for i in range(2, n):
        seq.append(seq[i - 1] + seq[i - 2])
    return seq[:n]
\`\`\`

TypeScript の型定義の例：

\`\`\`typescript
interface User {
  id: string
  name: string
  email: string
}

type UserList = User[]
\`\`\`

インラインコード \`console.log("hello")\` は従来どおりです。`})})]})},w={render:()=>e.jsxs("div",{className:"space-y-4",children:[e.jsx(s,{role:"user",children:"活性化関数の種類は？"}),e.jsx(q,{})]})};b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    role: 'user',
    children: '逆伝播法について教えて'
  }
}`,...b.parameters?.docs?.source}}};y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    role: 'assistant',
    children: '逆伝播法（Backpropagation）は、ニューラルネットワークの学習において最も重要なアルゴリズムの一つです。出力層から入力層に向かって誤差を伝播させ、各重みの勾配を効率的に計算します。'
  }
}`,...y.parameters?.docs?.source}}};_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    role: 'assistant'
  },
  render: args => <ChatMessage {...args}>
      <p>逆伝播法のポイントは以下の通りです：</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          <strong>連鎖律</strong>を使って勾配を計算
        </li>
        <li>出力層から入力層へ逆方向に伝播</li>
        <li>各層の重みを勾配降下法で更新</li>
      </ul>
      <pre className="mt-3 rounded-lg bg-muted p-3 text-sm">
        <code>{\`loss = criterion(output, target)
loss.backward()
optimizer.step()\`}</code>
      </pre>
    </ChatMessage>
}`,..._.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  render: () => <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good">
          <ThumbsUp className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad">
          <ThumbsDown className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
}`,...t.parameters?.docs?.source},description:{story:"AI 応答の初期状態で、Good/Bad どちらも選ばれていない",...t.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  render: () => <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good" active>
          <ThumbsUp className="size-3.5" fill="currentColor" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad">
          <ThumbsDown className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
}`,...n.parameters?.docs?.source},description:{story:"Good 選択中は、ボタンがアクセントカラーと塗りつぶしアイコンでハイライトされる。再押下で解除できる",...n.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good">
          <ThumbsUp className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad" active>
          <ThumbsDown className="size-3.5" fill="currentColor" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
}`,...o.parameters?.docs?.source},description:{story:"Bad 選択中。Good 選択中に Bad を押すと上書きされ、Bad 再押下で解除される",...o.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  render: () => <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good" active disabled>
          <ThumbsUp className="size-3.5" fill="currentColor" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad" disabled>
          <ThumbsDown className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
}`,...i.parameters?.docs?.source},description:{story:"保存中は連打によるレースを防ぐため Good/Bad を押せない。コピーはフィードバックと独立なので押せる",...i.parameters?.docs?.description}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  render: () => <AskInstructorStory />
}`,...c.parameters?.docs?.source},description:{story:"「講師にも質問する」を押すと Popover が開き、既定の質問を編集して送信から確認ビューまで試せる",...c.parameters?.docs?.description}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  render: () => <AskInstructorNoScopeStory />
}`,...l.parameters?.docs?.source},description:{story:"スレッドにスコープが無いと押せず、スコープを選ぶと質問できる旨を tooltip で示す",...l.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  render: () => <AskInstructorPendingStory />
}`,...d.parameters?.docs?.source},description:{story:"1 スレッドにオープンな質問は 1 件までなので、回答待ちの間は押せず、その旨を tooltip で示す",...d.parameters?.docs?.description}}};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  render: () => <div className="space-y-4">
      <ChatMessage role="user">ニューラルネットワークとは何ですか？</ChatMessage>
      <ChatMessage role="assistant">
        ニューラルネットワークは、人間の脳の神経回路を模倣した計算モデルです。入力層、隠れ層、出力層から構成され、各層のニューロン間の重みを学習によって調整します。
      </ChatMessage>
      <ChatMessage role="user">隠れ層の数はどうやって決めるの？</ChatMessage>
      <ChatMessage role="assistant">
        隠れ層の数は問題の複雑さに依存します。一般的に、単純な問題では1〜2層、複雑なパターン認識では多層（ディープラーニング）が有効です。過学習に注意しながら実験的に決定することが多いです。
      </ChatMessage>
    </div>
}`,...f.parameters?.docs?.source}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    role: 'user',
    children: 'この記事が参考になりました：https://www.example.com/very/long/path/that/exceeds/the/bubble/width/and/should/wrap/properly/instead/of/overflowing/the/container/boundary?query=parameter&another=value&token=abcdef1234567890'
  }
}`,...p.parameters?.docs?.source},description:{story:"ユーザーバブル内の長いURLが折り返される",...p.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  render: () => <div className="space-y-4">
      <ChatMessage role="user">参考になるURLを教えて</ChatMessage>
      <ChatMessage role="assistant">
        <ChatMarkdown>
          {\`以下のリンクを参照してください：

https://www.example.com/very/long/path/that/exceeds/the/bubble/width/and/should/wrap/properly/instead/of/overflowing/the/container/boundary?query=parameter&another=value&token=abcdef1234567890

また、Markdownリンクも正しく折り返されます：

[長いリンクテキストの例](https://www.example.com/another/extremely/long/url/path/to/verify/that/markdown/links/also/break/correctly/within/the/chat/bubble/boundary)

通常のテキストと混在する場合も問題ありません。詳細は https://developer.mozilla.org/ja/docs/Web/CSS/overflow-wrap を参照してください。\`}
        </ChatMarkdown>
      </ChatMessage>
    </div>
}`,...m.parameters?.docs?.source},description:{story:"アシスタントメッセージ内の長いURLが Markdown レンダリング後も折り返される",...m.parameters?.docs?.description}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  render: () => <div className="space-y-4">
      <ChatMessage role="user">逆伝播法の数式を教えて</ChatMessage>
      <ChatMessage role="assistant">
        <ChatMarkdown>
          {\`逆伝播法では連鎖律を使って勾配を計算します。

インライン数式の例: 損失関数 $L = \\\\frac{1}{2}(y - \\\\hat{y})^2$

重みの更新式（ディスプレイ数式）:

$$w_{ij}^{(l)} := w_{ij}^{(l)} - \\\\eta \\\\frac{\\\\partial L}{\\\\partial w_{ij}^{(l)}}$$

ここで $\\\\eta$ は学習率、$l$ は層のインデックスです。

活性化関数としてシグモイド関数 $\\\\sigma(x) = \\\\frac{1}{1 + e^{-x}}$ を使う場合：

$$\\\\frac{\\\\partial L}{\\\\partial w_{ij}^{(l)}} = \\\\delta_j^{(l)} \\\\cdot a_i^{(l-1)}$$\`}
        </ChatMarkdown>
      </ChatMessage>
    </div>
}`,...h.parameters?.docs?.source},description:{story:"インライン数式 ($...$) とディスプレイ数式 ($$...$$) が KaTeX で描画される",...h.parameters?.docs?.description}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  render: () => <ChatMessage role="assistant">
      <ChatMarkdown>
        {String.raw\`短い式 $x^2 + y^2 = z^2$ は文章の途中にあります。

長い式 $\\displaystyle \\frac{a_1+a_2+a_3+a_4+a_5+a_6+a_7+a_8+a_9+a_{10}+a_{11}+a_{12}}{\\sqrt{1+\\frac{x_1^2+x_2^2}{1+y_1^2+y_2^2}}}$ の続きです。

背の高い式 $\\displaystyle \\sum_{i=1}^{n} \\frac{\\sqrt{\\frac{x_i^2+1}{y_i^2+1}}}{1+\\frac{1}{1+x_i}}$ も読めます。

ブロック数式:

$$
\\displaystyle \\frac{a_1+a_2+a_3+a_4+a_5+a_6+a_7+a_8+a_9+a_{10}+a_{11}+a_{12}}{1+x^2}
$$\`}
      </ChatMarkdown>
    </ChatMessage>
}`,...u.parameters?.docs?.source},description:{story:"狭いチャットでも長い数式の末尾まで読め、分数や根号が欠けない",...u.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  render: () => <div className="space-y-4">
      <ChatMessage role="user">Python のサンプルコードを見せて</ChatMessage>
      <ChatMessage role="assistant">
        <ChatMarkdown>
          {\`以下が Python の例です。

\\\`\\\`\\\`python
def fibonacci(n: int) -> list[int]:
    """n 番目までのフィボナッチ数列を返す"""
    if n <= 0:
        return []
    seq = [0, 1]
    for i in range(2, n):
        seq.append(seq[i - 1] + seq[i - 2])
    return seq[:n]
\\\`\\\`\\\`

TypeScript の型定義の例：

\\\`\\\`\\\`typescript
interface User {
  id: string
  name: string
  email: string
}

type UserList = User[]
\\\`\\\`\\\`

インラインコード \\\`console.log("hello")\\\` は従来どおりです。\`}
        </ChatMarkdown>
      </ChatMessage>
    </div>
}`,...g.parameters?.docs?.source},description:{story:"コードブロックはハイライトされてブロックごとにコピーボタンが付き、インラインコードは簡易表示のまま",...g.parameters?.docs?.description}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  render: () => <div className="space-y-4">
      <ChatMessage role="user">活性化関数の種類は？</ChatMessage>
      <ChatMessageLoading />
    </div>
}`,...w.parameters?.docs?.source}}};const ze=["UserMessage","AssistantMessage","AssistantWithMarkdown","FeedbackUnselected","FeedbackGoodSelected","FeedbackBadSelected","FeedbackPending","AskInstructor","AskInstructorNoScope","AskInstructorPending","Conversation","UserMessageLongUrl","AssistantMessageLongUrl","MathFormulas","LongInlineMath","CodeBlocks","Loading"];export{c as AskInstructor,l as AskInstructorNoScope,d as AskInstructorPending,y as AssistantMessage,m as AssistantMessageLongUrl,_ as AssistantWithMarkdown,g as CodeBlocks,f as Conversation,o as FeedbackBadSelected,n as FeedbackGoodSelected,i as FeedbackPending,t as FeedbackUnselected,w as Loading,u as LongInlineMath,h as MathFormulas,b as UserMessage,p as UserMessageLongUrl,ze as __namedExportsOrder,Ne as default};
