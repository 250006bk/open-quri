import{j as t,P as x,r as S}from"./iframe-xfno1bAX.js";import{m as T}from"./mock-sidebar-data-BfMJ11dv.js";import"./index-CO7XxMCQ.js";import"./api-context-yz-PfsPm.js";import{S as g}from"./SidebarContent-C-WXkUTi.js";import"./themeStore-BTeKzB76.js";import{D as m}from"./DesktopLayout-DDw0A1n3.js";import"./preload-helper-PPVm8Dsz.js";import"./index-BG5L4eqG.js";import"./createLucideIcon-Ct492c1d.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./messages-B0j0kEfs.js";import"./dropdown-menu-HixCCJCH.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-Bl9lNURT.js";import"./index-CFw6dCR2.js";import"./index-GbP-nrNn.js";import"./index-BhxH1TTT.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./chevron-right-COMVHI1Q.js";import"./check-CYUNGfQE.js";import"./editable-chat-list-DIPYWGmh.js";import"./button-kK-ZwjIn.js";import"./index-BP1BFjtu.js";import"./dialog-DzFMnVxH.js";import"./index-DVaWjvrg.js";import"./x-BiS0nRQm.js";import"./content-locale-C40Yjg_x.js";import"./plus-C0xl0nXY.js";import"./circle-user-CdpbyDgc.js";import"./chevron-down-KclDewTk.js";import"./settings-Czk2aYtb.js";import"./sun-BslFfCaT.js";import"./log-out-CpU43DS9.js";import"./circle-check-DqfcYVws.js";import"./clock-Bd4XqMiv.js";import"./middleware-3xuusGPK.js";import"./chevron-left-CkD3LgU0.js";const{expect:c,fn:n,within:h}=__STORYBOOK_MODULE_TEST__,st={title:"Shells/desktop/DesktopLayout",component:m,parameters:{layout:"fullscreen"},args:{sidebar:t.jsx(g,{...T}),sidebarOpen:!0,onToggleSidebar:n(),onBack:n(),onForward:n(),children:null},render:function(e){const[d,l]=S.useState(e.sidebarOpen);return t.jsx(m,{...e,sidebarOpen:d,onToggleSidebar:()=>l(u=>!u),children:t.jsx("div",{className:"p-8 text-sm text-muted-foreground",children:"本文"})})}},o={args:{title:"Attention機構の直感的な理解"}},i={args:{sidebarOpen:!1}},a={decorators:[r=>t.jsx(x,{dir:"rtl",children:t.jsx("div",{dir:"rtl",children:t.jsx(r,{})})})]},p="Transformer の Self-Attention で、Query・Key・Value の行列をどう計算し、スケーリングとソフトマックスを経て出力を得るかを、具体的な数値の例で一つずつ確かめたい",s={args:{title:p},decorators:[r=>t.jsx("div",{className:"w-[720px]",children:t.jsx(r,{})})],play:async({canvasElement:r})=>{const e=h(r).getByText(p);await c(e.scrollWidth).toBeGreaterThan(e.clientWidth),await c(e).toHaveAttribute("title",p)}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'Attention機構の直感的な理解'
  }
}`,...o.parameters?.docs?.source}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    sidebarOpen: false
  }
}`,...i.parameters?.docs?.source}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  decorators: [Story => <DirectionProvider dir="rtl">
        <div dir="rtl">
          <Story />
        </div>
      </DirectionProvider>]
}`,...a.parameters?.docs?.source}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    title: LONG_TITLE
  },
  decorators: [Story => <div className="w-[720px]">
        <Story />
      </div>],
  play: async ({
    canvasElement
  }) => {
    const title = within(canvasElement).getByText(LONG_TITLE);
    await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    await expect(title).toHaveAttribute('title', LONG_TITLE);
  }
}`,...s.parameters?.docs?.source}}};const nt=["SidebarOpen","SidebarClosed","RightToLeft","LongTitle"];export{s as LongTitle,a as RightToLeft,i as SidebarClosed,o as SidebarOpen,nt as __namedExportsOrder,st as default};
