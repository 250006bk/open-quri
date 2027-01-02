import{j as e,r as b}from"./iframe-xfno1bAX.js";import{A as g}from"./AppLayout-BQwegN1p.js";import"./index-CO7XxMCQ.js";import"./api-context-yz-PfsPm.js";import{R as h,S as f}from"./SidebarContent-C-WXkUTi.js";import"./themeStore-BTeKzB76.js";import{u as x}from"./messages-B0j0kEfs.js";import{c as v}from"./utils-DFkqoX9a.js";import{c as y}from"./createLucideIcon-Ct492c1d.js";import{X as j}from"./x-BiS0nRQm.js";import"./preload-helper-PPVm8Dsz.js";import"./overlay-panel-ZX-QeakJ.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-BhxH1TTT.js";import"./useMediaQuery-Czvbrkpm.js";import"./book-open-DZfTBILJ.js";import"./index-BG5L4eqG.js";import"./dropdown-menu-HixCCJCH.js";import"./index-CFw6dCR2.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./chevron-right-COMVHI1Q.js";import"./check-CYUNGfQE.js";import"./editable-chat-list-DIPYWGmh.js";import"./button-kK-ZwjIn.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./dialog-DzFMnVxH.js";import"./content-locale-C40Yjg_x.js";import"./plus-C0xl0nXY.js";import"./circle-user-CdpbyDgc.js";import"./chevron-down-KclDewTk.js";import"./settings-Czk2aYtb.js";import"./sun-BslFfCaT.js";import"./log-out-CpU43DS9.js";import"./circle-check-DqfcYVws.js";import"./clock-Bd4XqMiv.js";import"./middleware-3xuusGPK.js";const w=[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"m12 5 7 7-7 7",key:"xquz4c"}]],k=y("arrow-right",w);function p({title:r,onOpen:l,onDismiss:c}){const t=x();return e.jsxs("div",{className:v("group fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-[calc(1rem+env(safe-area-inset-left))] z-40 w-[min(256px,calc(100vw-2rem))] animate-in fade-in slide-in-from-bottom-[calc(100%+2.5rem)] duration-[450ms] delay-[600ms] ease-[cubic-bezier(0.2,0.9,0.3,1.15)] motion-reduce:animate-none","fill-mode-backwards","lg:bottom-[4.25rem]"),children:[e.jsxs("button",{type:"button",onClick:l,"aria-label":`${t("changelog_showcase_banner_open")}: ${r}`,className:"flex w-full items-center gap-2.5 rounded-xl border border-border bg-background py-2.5 pl-3 pr-2.5 text-left shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",children:[e.jsx(h,{className:"size-4 shrink-0 text-accent",fill:"currentColor",stroke:"var(--background)",strokeWidth:1.5,"aria-hidden":"true",children:e.jsx("path",{d:"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z",fill:"currentColor",stroke:"none"})}),e.jsxs("span",{className:"min-w-0 flex-1",children:[e.jsx("span",{className:"block text-sm font-semibold leading-normal text-foreground",children:t("changelog_showcase_banner_heading")}),e.jsx("span",{className:"line-clamp-2 text-xs leading-normal text-secondary-foreground",children:r})]}),e.jsx(k,{className:"size-4 shrink-0 text-muted-foreground"})]}),e.jsx("span",{"aria-hidden":!0,className:"pulse-accent-border pointer-events-none absolute inset-0 rounded-xl border border-transparent"}),e.jsx("button",{type:"button","data-slot":"showcase-dismiss",onClick:c,"aria-label":t("changelog_showcase_banner_dismiss"),className:"tap-target absolute -right-[18px] -top-[18px] flex items-center justify-center rounded-full opacity-0 transition-opacity focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring group-hover:opacity-100 lg:-right-1.5 lg:-top-1.5 [@media(hover:none)]:opacity-100",children:e.jsx("span",{className:"flex size-5 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-colors group-hover:text-foreground",children:e.jsx(j,{className:"size-3"})})})]})}const d="PDF教材内のリンクをクリックして開けるようになりました",m="演習ノートブックをGoogle Colabで開いて実行できるようになりました";function n({title:r,sidebarOpen:l}){const[c,t]=b.useState(!1);return e.jsxs(g,{sidebarOpen:l,onToggleSidebar:()=>{},renderHomeLink:u=>e.jsx("a",{href:"/",...u}),sidebar:e.jsx(f,{courses:[{slug:"llm-2026s",title:"LLM講座 2026 Spring",lectures:[{slug:"lecture-01",title:"第1回: LLMの概要と歴史"},{slug:"lecture-02",title:"第2回: Transformer アーキテクチャ"}]}],activeCourseSlug:"llm-2026s",recentChats:[{id:"1",title:"Attention機構の直感的な理解"},{id:"2",title:"バッチ正規化の効果"}],user:{email:"tanaka@example.com"},theme:"light"}),children:[e.jsx("div",{className:"flex h-full items-center justify-center",children:e.jsx("p",{className:"text-muted-foreground",children:"メインコンテンツ領域"})}),!c&&e.jsx(p,{title:r,onOpen:()=>{},onDismiss:()=>t(!0)})]})}const me={title:"Components/changelog/UpdateShowcaseBanner",component:p,tags:["autodocs"],parameters:{layout:"fullscreen"}},s={globals:{viewport:{value:"desktop"}},render:()=>e.jsx(n,{title:d,sidebarOpen:!0})},o={globals:{viewport:{value:"desktop"}},render:()=>e.jsx(n,{title:d,sidebarOpen:!0}),decorators:[r=>e.jsxs(e.Fragment,{children:[e.jsx("style",{children:'[data-slot="showcase-dismiss"] { opacity: 1 }'}),e.jsx(r,{})]})]},i={globals:{viewport:{value:"desktop"}},render:()=>e.jsx(n,{title:m,sidebarOpen:!0})},a={globals:{viewport:{value:"iphonePro"}},render:()=>e.jsx(n,{title:m,sidebarOpen:!1})};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'desktop'
    }
  },
  render: () => <AppWithBanner title={SHORT_TITLE} sidebarOpen={true} />
}`,...s.parameters?.docs?.source},description:{story:"デスクトップのアプリ上に重なり、背後も操作できる通常状態",...s.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'desktop'
    }
  },
  render: () => <AppWithBanner title={SHORT_TITLE} sidebarOpen={true} />,
  decorators: [Story => <>
        {/* CSS の :hover は play 関数から作れないので、この story では出しっぱなしにする */}
        <style>{\`[data-slot="showcase-dismiss"] { opacity: 1 }\`}</style>
        <Story />
      </>]
}`,...o.parameters?.docs?.source},description:{story:"閉じる ✕ が出た状態。普段はカーソルを乗せたときだけ現れ、タッチ端末では常に出る",...o.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'desktop'
    }
  },
  render: () => <AppWithBanner title={LONG_TITLE} sidebarOpen={true} />
}`,...i.parameters?.docs?.source},description:{story:"題名が 2 行に収まらない場合。超える分は省略記号で切る",...i.parameters?.docs?.description}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  // サイドバーを開くと \`UpdateShowcase\` 側でバナーが隠れるため、閉じた状態で描画する
  globals: {
    viewport: {
      value: 'iphonePro'
    }
  },
  render: () => <AppWithBanner title={LONG_TITLE} sidebarOpen={false} />
}`,...a.parameters?.docs?.source},description:{story:"スマートフォン幅では画面左下に出て、画面幅から左右 16px を引いた幅まで縮む",...a.parameters?.docs?.description}}};const ue=["InApp","Dismissible","LongTitle","Mobile"];export{o as Dismissible,s as InApp,i as LongTitle,a as Mobile,ue as __namedExportsOrder,me as default};
