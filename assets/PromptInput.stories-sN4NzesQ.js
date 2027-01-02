import{j as e,r as I,R as D}from"./iframe-xfno1bAX.js";import{P as n,a as i,b as l,c,d as C,e as R,f as E}from"./prompt-input-Ds469E1P.js";import{C as z}from"./chat-message-CPWskrS-.js";import{B as k}from"./button-kK-ZwjIn.js";import{A as p}from"./arrow-up-C6_crwWB.js";import"./preload-helper-PPVm8Dsz.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./popover-C5JVNq69.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./messages-B0j0kEfs.js";import"./createLucideIcon-Ct492c1d.js";import"./search-B35cVT7G.js";import"./file-text-lSFYS_L8.js";import"./check-CYUNGfQE.js";import"./x-BiS0nRQm.js";import"./index-BP1BFjtu.js";const{expect:o,userEvent:m,waitFor:T,within:H}=__STORYBOOK_MODULE_TEST__,he={title:"Components/ui/PromptInput",component:n,tags:["autodocs"],parameters:{layout:"padded"},decorators:[t=>e.jsx("div",{className:"mx-auto max-w-2xl",children:e.jsx(t,{})})]},f={render:()=>e.jsxs(n,{onSubmit:t=>t.preventDefault(),children:[e.jsx(i,{placeholder:"質問を入力..."}),e.jsx(l,{children:e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})})]})},x={render:()=>e.jsx("div",{dir:"rtl",children:e.jsxs(n,{onSubmit:t=>t.preventDefault(),children:[e.jsx(i,{placeholder:"اسأل عن هذه المحاضرة..."}),e.jsx(l,{children:e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"إرسال"})]})})]})}),play:async({canvas:t})=>{const a=t.getByPlaceholderText("اسأل عن هذه المحاضرة..."),r=a.ownerDocument.defaultView;await a.focus(),await o(r.getComputedStyle(a).direction).toBe("rtl"),await m.type(a,"https://example.com"),await o(r.getComputedStyle(a).direction).toBe("ltr")}};function F(){const[t,a]=I.useState("以前の下書き");return e.jsxs("div",{dir:"rtl",children:[e.jsx("button",{type:"button",onClick:()=>a(""),children:"下書きを空にする"}),e.jsxs(n,{onSubmit:r=>r.preventDefault(),children:[e.jsx(i,{placeholder:"質問を入力...",defaultValue:t}),e.jsx(l,{children:e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})})]})]})}const h={render:()=>e.jsx(F,{}),play:async({canvas:t})=>{const a=t.getByPlaceholderText("質問を入力..."),r="https://example.com";await m.clear(a),await m.type(a,r),await o(a).toHaveValue(r),await o(a).toHaveAttribute("dir","auto"),await m.click(t.getByRole("button",{name:"下書きを空にする"})),await o(a).toHaveValue(r),await o(a).toHaveAttribute("dir","auto")}},g={render:()=>e.jsxs(n,{onSubmit:t=>t.preventDefault(),children:[e.jsx(i,{placeholder:"質問を入力...",defaultValue:"逆伝播法について教えてください。特に連鎖律の役割と、各層での勾配計算の流れを詳しく知りたいです。"}),e.jsx(l,{children:e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})})]})},v={render:()=>e.jsxs(n,{onSubmit:t=>t.preventDefault(),children:[e.jsx(i,{placeholder:"質問を入力..."}),e.jsxs(l,{children:[e.jsx(k,{variant:"ghost",size:"icon-sm","aria-label":"ファイル添付",children:e.jsx(C,{className:"size-4"})}),e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})]})]})},A=[{id:"mat-1",title:"講義スライド",description:"LLM講座 2026 Spring/第2回: Transformer アーキテクチャ"},{id:"mat-2",title:"Attention Is All You Need",description:"LLM講座 2026 Spring/第2回: Transformer アーキテクチャ"},{id:"mat-3",title:"演習ノートブック",description:"LLM講座 2026 Spring/第2回: Transformer アーキテクチャ"},{id:"mat-4",title:"コースシラバス",description:"LLM講座 2026 Spring/第1回: LLMの概要と歴史"},{id:"mat-5",title:"参考文献リスト",description:"LLM講座 2026 Spring/第1回: LLMの概要と歴史"}];function O(){const[t,a]=I.useState([A[0]]);return e.jsxs(n,{onSubmit:r=>r.preventDefault(),children:[e.jsx(E,{items:t,onRemove:r=>a(s=>s.filter(u=>u.id!==r))}),e.jsx(i,{placeholder:"質問を入力..."}),e.jsxs(l,{children:[e.jsx(R,{attached:t,available:A,onAttach:r=>a(s=>[...s,r]),onDetach:r=>a(s=>s.filter(u=>u.id!==r))}),e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})]})]})}const P={render:()=>e.jsx(O,{}),play:async({canvasElement:t})=>{const a=t.querySelector('[aria-haspopup="dialog"]'),r=H(t.ownerDocument.body);await m.click(a);const s=await r.findByPlaceholderText("情報源を検索…");await T(()=>o(s).toHaveFocus()),await m.type(s,"講義"),await m.keyboard("{Escape}"),await T(()=>o(r.queryByPlaceholderText("情報源を検索…")).toBeNull()),await m.click(a);const u=await r.findByPlaceholderText("情報源を検索…");await o(u).toHaveValue(""),await T(()=>o(u).toHaveFocus())}},b={render:()=>e.jsxs(n,{disabled:!0,onSubmit:t=>t.preventDefault(),children:[e.jsx(i,{placeholder:"応答を待っています..."}),e.jsx(l,{children:e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})})]})};function y({width:t,label:a,initialValue:r=""}){const[s,u]=I.useState(r),[M,L]=I.useState([]);return e.jsxs("div",{style:{width:t},children:[e.jsxs("p",{className:"mb-2 text-xs text-muted-foreground",children:[a,"（",t,"px）"]}),e.jsxs(n,{onSubmit:d=>d.preventDefault(),children:[e.jsx(i,{placeholder:"質問を入力...",value:s,onChange:d=>u(d.target.value)}),e.jsxs(l,{children:[e.jsx(R,{attached:M,available:A,onAttach:d=>L(N=>[...N,d]),onDetach:d=>L(N=>N.filter(V=>V.id!==d))}),e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})]})]})]})}const j={decorators:[t=>e.jsx("div",{className:"flex flex-wrap items-start gap-8",children:e.jsx(t,{})})],render:()=>e.jsxs(e.Fragment,{children:[e.jsx(y,{width:288,label:"教材サイドバー 最小"}),e.jsx(y,{width:336,label:"教材サイドバー 既定"}),e.jsx(y,{width:640,label:"チャット画面"})]})},B="この講義の第 3 章で説明されていた勾配消失問題について、具体例を交えてもう少し詳しく教えてください。".repeat(12),w={decorators:[t=>e.jsx("div",{className:"flex flex-wrap items-start gap-8",children:e.jsx(t,{})})],render:()=>e.jsxs(e.Fragment,{children:[e.jsx(y,{width:336,label:"教材サイドバー 既定",initialValue:B}),e.jsx(y,{width:640,label:"チャット画面",initialValue:B})]})},U=[{role:"user",text:"ニューラルネットワークとは何ですか？"},{role:"assistant",text:"ニューラルネットワークは、人間の脳の神経回路を模倣した計算モデルです。入力層、隠れ層、出力層から構成され、各層のニューロン間の重みを学習によって調整します。"},{role:"user",text:"隠れ層の数はどうやって決めるの？"},{role:"assistant",text:"隠れ層の数は問題の複雑さに依存します。一般的に、単純な問題では1〜2層、複雑なパターン認識では多層（ディープラーニング）が有効です。過学習に注意しながら実験的に決定することが多いです。"},{role:"user",text:"活性化関数にはどんな種類がありますか？"},{role:"assistant",text:"代表的な活性化関数には以下があります。ReLU（Rectified Linear Unit）は現在最も広く使われており、勾配消失問題を緩和します。Sigmoid は出力を0〜1に圧縮し、確率の出力に適しています。Tanh は-1〜1の範囲で、ゼロ中心の出力が得られます。"},{role:"user",text:"過学習を防ぐにはどうすればいい？"},{role:"assistant",text:"過学習を防ぐ主な手法として、ドロップアウト（学習時にランダムにニューロンを無効化）、正則化（L1/L2ペナルティで重みの大きさを抑制）、早期終了（検証誤差が上昇し始めたら学習を停止）、データ拡張（学習データを人工的に増やす）などがあります。"},{role:"user",text:"バッチ正規化の効果を教えて"},{role:"assistant",text:"バッチ正規化は各層の入力を正規化することで、学習を安定させ高速化する手法です。内部共変量シフトを軽減し、より高い学習率を使用できるようになります。また、正則化効果もあるため、ドロップアウトの必要性が減る場合があります。"}];function _({children:t}){const a=D.useRef(null);return D.useEffect(()=>{a.current?.scrollTo({top:a.current.scrollHeight})},[]),e.jsx("div",{ref:a,className:"flex-1 space-y-4 overflow-y-auto p-4 pb-36",children:t})}const S={parameters:{layout:"fullscreen"},decorators:[t=>e.jsx("div",{className:"relative mx-auto flex h-[420px] max-w-2xl flex-col bg-background",children:e.jsx(t,{})})],render:()=>e.jsxs(e.Fragment,{children:[e.jsx(_,{children:U.map((t,a)=>e.jsx(z,{role:t.role,children:t.text},a))}),e.jsx("div",{className:"absolute inset-x-0 bottom-0 p-4",children:e.jsxs(n,{onSubmit:t=>t.preventDefault(),children:[e.jsx(i,{placeholder:"質問を入力..."}),e.jsx(l,{children:e.jsxs(c,{children:[e.jsx(p,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:"送信"})]})})]})})]})};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  render: () => <PromptInput onSubmit={e => e.preventDefault()}>
      <PromptInputTextarea placeholder="質問を入力..." />
      <PromptInputActions>
        <PromptInputSubmit>
          <ArrowUp className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
}`,...f.parameters?.docs?.source}}};x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  render: () => <div dir="rtl">
      <PromptInput onSubmit={e => e.preventDefault()}>
        <PromptInputTextarea placeholder="اسأل عن هذه المحاضرة..." />
        <PromptInputActions>
          <PromptInputSubmit>
            <ArrowUp className="size-4" />
            <span className="sr-only">إرسال</span>
          </PromptInputSubmit>
        </PromptInputActions>
      </PromptInput>
    </div>,
  play: async ({
    canvas
  }) => {
    const textarea = canvas.getByPlaceholderText('اسأل عن هذه المحاضرة...');
    const window = textarea.ownerDocument.defaultView!;
    await textarea.focus();
    await expect(window.getComputedStyle(textarea).direction).toBe('rtl');
    await userEvent.type(textarea, 'https://example.com');
    await expect(window.getComputedStyle(textarea).direction).toBe('ltr');
  }
}`,...x.parameters?.docs?.source},description:{story:"RTL の空欄では右から入力を始め、英字を入力するとLTRへ切り替わる動きを確認します。",...x.parameters?.docs?.description}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  render: () => <RightToLeftDefaultValueResetPlayground />,
  play: async ({
    canvas
  }) => {
    const textarea = canvas.getByPlaceholderText('質問を入力...');
    const url = 'https://example.com';
    await userEvent.clear(textarea);
    await userEvent.type(textarea, url);
    await expect(textarea).toHaveValue(url);
    await expect(textarea).toHaveAttribute('dir', 'auto');
    await userEvent.click(canvas.getByRole('button', {
      name: '下書きを空にする'
    }));
    await expect(textarea).toHaveValue(url);
    await expect(textarea).toHaveAttribute('dir', 'auto');
  }
}`,...h.parameters?.docs?.source},description:{story:"RTL中のURL入力後、親の defaultValue が空に更新される場面を再現します。",...h.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  render: () => <PromptInput onSubmit={e => e.preventDefault()}>
      <PromptInputTextarea placeholder="質問を入力..." defaultValue="逆伝播法について教えてください。特に連鎖律の役割と、各層での勾配計算の流れを詳しく知りたいです。" />
      <PromptInputActions>
        <PromptInputSubmit>
          <ArrowUp className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
}`,...g.parameters?.docs?.source}}};v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  render: () => <PromptInput onSubmit={e => e.preventDefault()}>
      <PromptInputTextarea placeholder="質問を入力..." />
      <PromptInputActions>
        <Button variant="ghost" size="icon-sm" aria-label="ファイル添付">
          <Paperclip className="size-4" />
        </Button>
        <PromptInputSubmit>
          <ArrowUp className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
}`,...v.parameters?.docs?.source}}};P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  render: () => <InteractiveContextPicker />,
  play: async ({
    canvasElement
  }) => {
    const trigger = canvasElement.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!;
    const portal = within(canvasElement.ownerDocument.body);
    await userEvent.click(trigger);
    const search = await portal.findByPlaceholderText('情報源を検索…');
    await waitFor(() => expect(search).toHaveFocus());
    await userEvent.type(search, '講義');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(portal.queryByPlaceholderText('情報源を検索…')).toBeNull());
    await userEvent.click(trigger);
    const reopened = await portal.findByPlaceholderText('情報源を検索…');
    await expect(reopened).toHaveValue('');
    await waitFor(() => expect(reopened).toHaveFocus());
  }
}`,...P.parameters?.docs?.source}}};b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  render: () => <PromptInput disabled onSubmit={e => e.preventDefault()}>
      <PromptInputTextarea placeholder="応答を待っています..." />
      <PromptInputActions>
        <PromptInputSubmit>
          <ArrowUp className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
}`,...b.parameters?.docs?.source}}};j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  decorators: [Story => <div className="flex flex-wrap items-start gap-8">
        <Story />
      </div>],
  render: () => <>
      <MorphPlayground width={288} label="教材サイドバー 最小" />
      <MorphPlayground width={336} label="教材サイドバー 既定" />
      <MorphPlayground width={640} label="チャット画面" />
    </>
}`,...j.parameters?.docs?.source},description:{story:"1 行 ⇄ 複数行は幅が狭いほど早く切り替わるため、想定する 3 つの幅を並べています。",...j.parameters?.docs?.description}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  decorators: [Story => <div className="flex flex-wrap items-start gap-8">
        <Story />
      </div>],
  render: () => <>
      <MorphPlayground width={336} label="教材サイドバー 既定" initialValue={longQuestion} />
      <MorphPlayground width={640} label="チャット画面" initialValue={longQuestion} />
    </>
}`,...w.parameters?.docs?.source},description:{story:"高さの上限に達したあとは textarea 内のスクロールに切り替わり、アクション行は隠れません。",...w.parameters?.docs?.description}}};S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  parameters: {
    layout: 'fullscreen'
  },
  decorators: [Story => <div className="relative mx-auto flex h-[420px] max-w-2xl flex-col bg-background">
        <Story />
      </div>],
  render: () => <>
      <ScrollToBottom>
        {chatMessages.map((m, i) => <ChatMessage key={i} role={m.role}>
            {m.text}
          </ChatMessage>)}
      </ScrollToBottom>

      <div className="absolute inset-x-0 bottom-0 p-4">
        <PromptInput onSubmit={e => e.preventDefault()}>
          <PromptInputTextarea placeholder="質問を入力..." />
          <PromptInputActions>
            <PromptInputSubmit>
              <ArrowUp className="size-4" />
              <span className="sr-only">送信</span>
            </PromptInputSubmit>
          </PromptInputActions>
        </PromptInput>
      </div>
    </>
}`,...S.parameters?.docs?.source}}};const je=["Default","RightToLeft","RightToLeftDefaultValueReset","WithText","WithActions","WithContextPicker","Disabled","OneLineToMultiLine","ReachesMaxHeight","OverlayOnChat"];export{f as Default,b as Disabled,j as OneLineToMultiLine,S as OverlayOnChat,w as ReachesMaxHeight,x as RightToLeft,h as RightToLeftDefaultValueReset,v as WithActions,P as WithContextPicker,g as WithText,je as __namedExportsOrder,he as default};
