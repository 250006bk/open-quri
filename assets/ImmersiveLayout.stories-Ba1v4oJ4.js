import{j as e,r as f,P as h}from"./iframe-xfno1bAX.js";import{I as u}from"./ImmersiveLayout-DUgYxoRe.js";import{C as y,a as j,H as v,P as b,b as N,c as w}from"./chat-BhZlmbMv.js";import{C as x}from"./chat-message-CPWskrS-.js";import{P,a as S,b as C,c as M}from"./prompt-input-Ds469E1P.js";import{C as E}from"./chevron-left-CkD3LgU0.js";import{C as R}from"./chevron-right-COMVHI1Q.js";import{D as L}from"./download-Do2ALapw.js";import{P as A}from"./plus-C0xl0nXY.js";import{A as T}from"./arrow-up-C6_crwWB.js";import"./preload-helper-PPVm8Dsz.js";import"./messages-B0j0kEfs.js";import"./overlay-panel-ZX-QeakJ.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./useMediaQuery-Czvbrkpm.js";import"./utils-XXeCU7TR.js";import"./createLucideIcon-Ct492c1d.js";import"./loader-circle-DtwC3yXW.js";import"./x-BiS0nRQm.js";import"./button-kK-ZwjIn.js";import"./index-BP1BFjtu.js";import"./popover-C5JVNq69.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./search-B35cVT7G.js";import"./file-text-lSFYS_L8.js";import"./check-CYUNGfQE.js";const{expect:p,userEvent:g,within:O}=__STORYBOOK_MODULE_TEST__,he={title:"Components/layout/ImmersiveLayout",component:u,tags:["autodocs"],parameters:{layout:"fullscreen"}};function B({onClose:r}){return e.jsxs(y,{children:[e.jsxs(j,{children:[e.jsxs("span",{className:"inline-flex items-center rounded-full border border-border glass px-1",children:[e.jsx("button",{className:"p-2 text-secondary-foreground hover:text-foreground transition-colors",children:e.jsx(v,{className:"size-4"})}),e.jsx("button",{className:"p-2 text-secondary-foreground hover:text-foreground transition-colors",children:e.jsx(A,{className:"size-4"})})]}),r&&e.jsx("button",{onClick:r,className:"inline-flex rounded-full border border-border glass p-2 text-secondary-foreground hover:text-foreground transition-colors","aria-label":"チャットを閉じる",children:e.jsx(b,{className:"size-4"})})]}),e.jsx(N,{children:e.jsxs("div",{className:"space-y-4",children:[e.jsx(x,{role:"user",children:"この教材の Attention 機構について質問があります"}),e.jsx(x,{role:"assistant",children:"はい、Attention機構についてお答えします。Attentionは入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。何について詳しく知りたいですか？"})]})}),e.jsx(w,{children:e.jsxs(P,{onSubmit:t=>t.preventDefault(),children:[e.jsx(S,{placeholder:"質問を入力…"}),e.jsx(C,{children:e.jsx(M,{children:e.jsx(T,{className:"size-4"})})})]})})]})}function m({direction:r="ltr",initiallyOpen:t=!0}){const[o,s]=f.useState(t);return e.jsx(h,{dir:r,children:e.jsx("div",{dir:r,className:"contents",children:e.jsx(u,{onClose:()=>{},headerActions:e.jsxs(e.Fragment,{children:[e.jsx("button",{className:"p-2 text-secondary-foreground hover:text-foreground transition-colors",children:e.jsx(E,{className:"size-4 rtl:-scale-x-100"})}),e.jsx("span",{className:"text-xs text-secondary-foreground",children:e.jsx("bdi",{dir:"ltr",children:"3 / 12"})}),e.jsx("button",{className:"p-2 text-secondary-foreground hover:text-foreground transition-colors",children:e.jsx(R,{className:"size-4 rtl:-scale-x-100"})}),e.jsx("button",{className:"p-2 text-secondary-foreground hover:text-foreground transition-colors",children:e.jsx(L,{className:"size-4"})})]}),sidePanel:e.jsx(B,{onClose:()=>s(!1)}),sidePanelOpen:o,onToggleSidePanel:()=>s(!o),children:e.jsx("div",{className:"flex h-full items-center justify-center text-muted-foreground",children:"PDF ビューア領域"})})})})}const l={render:()=>e.jsx(m,{})},a={render:()=>e.jsx(m,{direction:"rtl"})},n={globals:{viewport:{value:"iphoneSE"}},render:()=>e.jsx(m,{direction:"rtl",initiallyOpen:!1}),play:async({canvas:r,canvasElement:t})=>{const o=r.getByRole("button",{name:"パネルを開く"});await g.click(o);const s=O(t.ownerDocument.body);await p(s.getByRole("dialog")).toHaveAttribute("dir","rtl"),await g.keyboard("{Escape}"),await p(s.queryByRole("dialog")).toBeNull(),await p(o).toHaveFocus()}},i={globals:{viewport:{value:"iphoneSE"}},render:()=>e.jsx(m,{})},c={args:{onClose:()=>{},children:null},render:r=>e.jsx(u,{...r,children:e.jsxs("div",{className:"mx-auto flex h-full max-w-2xl flex-col justify-center gap-8 px-8",children:[e.jsx("div",{className:"text-lg font-medium text-foreground",children:"問題 2 / 5"}),e.jsx("div",{className:"text-foreground",children:"Attention機構において、Query・Key・Value の3つの行列が果たす役割をそれぞれ簡潔に説明してください。"}),e.jsx("textarea",{className:"min-h-[120px] rounded-lg border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring",placeholder:"回答を入力..."}),e.jsx("div",{className:"flex justify-end",children:e.jsx("button",{className:"rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity",children:"回答する"})})]})})},d={args:{onClose:()=>{},children:e.jsx("div",{className:"flex h-full items-center justify-center text-muted-foreground",children:"コンテンツ領域"})}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  render: () => <MaterialViewerStory />
}`,...l.parameters?.docs?.source}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  render: () => <MaterialViewerStory direction="rtl" />
}`,...a.parameters?.docs?.source},description:{story:"RTL ではメイン教材の右側を開始側にし、チャットを左の終了側に置く。",...a.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'iphoneSE'
    }
  },
  render: () => <MaterialViewerStory direction="rtl" initiallyOpen={false} />,
  play: async ({
    canvas,
    canvasElement
  }) => {
    const trigger = canvas.getByRole('button', {
      name: 'パネルを開く'
    });
    await userEvent.click(trigger);
    const portal = within(canvasElement.ownerDocument.body);
    await expect(portal.getByRole('dialog')).toHaveAttribute('dir', 'rtl');
    await userEvent.keyboard('{Escape}');
    await expect(portal.queryByRole('dialog')).toBeNull();
    await expect(trigger).toHaveFocus();
  }
}`,...n.parameters?.docs?.source},description:{story:"モバイル幅のRTLで補助パネルの配置と、閉じた後のトリガーへのフォーカス復帰を確認する。",...n.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'iphoneSE'
    }
  },
  render: () => <MaterialViewerStory />
}`,...i.parameters?.docs?.source},description:{story:"<lg で右パネルが overlay 化し、操作バーがノッチに被らないことの確認用（iPhone 幅）",...i.parameters?.docs?.description}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => {},
    children: null
  },
  render: args => <ImmersiveLayout {...args}>
      <div className="mx-auto flex h-full max-w-2xl flex-col justify-center gap-8 px-8">
        <div className="text-lg font-medium text-foreground">問題 2 / 5</div>
        <div className="text-foreground">
          Attention機構において、Query・Key・Value
          の3つの行列が果たす役割をそれぞれ簡潔に説明してください。
        </div>
        <textarea className="min-h-[120px] rounded-lg border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring" placeholder="回答を入力..." />
        <div className="flex justify-end">
          <button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity">
            回答する
          </button>
        </div>
      </div>
    </ImmersiveLayout>
}`,...c.parameters?.docs?.source}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => {},
    children: <div className="flex h-full items-center justify-center text-muted-foreground">
        コンテンツ領域
      </div>
  }
}`,...d.parameters?.docs?.source}}};const ye=["MaterialViewer","RightToLeft","MobileRightToLeft","Mobile","ProbingSession","Minimal"];export{l as MaterialViewer,d as Minimal,i as Mobile,n as MobileRightToLeft,c as ProbingSession,a as RightToLeft,ye as __namedExportsOrder,he as default};
