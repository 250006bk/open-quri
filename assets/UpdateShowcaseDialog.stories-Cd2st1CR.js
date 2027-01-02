import{a as R,r as S,j as e}from"./iframe-xfno1bAX.js";import{D as O,a as M,g as I,c as U,f as Y}from"./dialog-DzFMnVxH.js";import{u as B}from"./messages-B0j0kEfs.js";import{c as k}from"./utils-DFkqoX9a.js";import{X as z}from"./x-BiS0nRQm.js";import{C as A}from"./chevron-left-CkD3LgU0.js";import{C as F}from"./chevron-right-COMVHI1Q.js";import"./preload-helper-PPVm8Dsz.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./bundle-mjs-Bbg69IUi.js";import"./createLucideIcon-Ct492c1d.js";function G(a){return a==="ja"?"ja":"en"}function C({entry:a,open:o,onOpenChange:n,onCloseAutoFocus:L}){const x=B(),v=G(R()),{steps:T}=a.showcase,y=T.length,[s,_]=S.useState(0),[D,P]=S.useState(o);D!==o&&(P(o),o&&_(0));const N=s===y-1,w=T[s],b=i=>_(Math.min(y-1,Math.max(0,i)));return e.jsx(O,{open:o,onOpenChange:n,children:e.jsxs(M,{showCloseButton:!1,onKeyDown:i=>{i.key==="ArrowRight"&&b(s+1),i.key==="ArrowLeft"&&b(s-1)},onCloseAutoFocus:L,className:k("flex max-w-none flex-col gap-0 overflow-hidden bg-showcase-surface p-0 sm:max-w-none","w-[343px] min-[560px]:w-[620px]","scale-[min(1,calc((100dvw-1.5rem)/343px),calc((100dvh-1.5rem-2*env(safe-area-inset-bottom))/424px))] min-[560px]:scale-[min(1,calc((100dvw-2rem)/620px),calc((100dvh-3rem-2*env(safe-area-inset-bottom))/578px))]"),children:[e.jsx(I,{"aria-label":x("common_close"),className:"tap-target absolute right-2 top-2 z-10 flex items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:right-4 lg:top-4",children:e.jsx(z,{className:"size-4"})}),e.jsx("span",{"aria-live":"polite",className:"sr-only",children:w.title[v]}),e.jsx("div",{className:"shrink-0 pb-4 pl-6 pr-12 pt-5 min-[560px]:pl-8 min-[560px]:pt-6",children:e.jsx(U,{className:"line-clamp-2 min-h-[54px] text-lg font-semibold leading-normal min-[560px]:line-clamp-1 min-[560px]:min-h-0 min-[560px]:text-xl",children:w.title[v]})}),e.jsx("div",{className:"flex min-h-0 shrink items-center justify-center overflow-hidden px-6 min-[560px]:px-8",children:e.jsx("img",{src:w.image,alt:"",className:"aspect-[16/10] w-full rounded-lg bg-muted object-cover",draggable:!1})}),e.jsx(Y,{className:"line-clamp-2 min-h-[64px] px-6 pt-4 text-sm leading-6 text-secondary-foreground min-[560px]:min-h-[68px] min-[560px]:px-8 min-[560px]:pt-5",children:w.description[v]}),e.jsxs("div",{className:"mt-auto flex shrink-0 items-center justify-end gap-3 px-6 py-5 min-[560px]:px-8 min-[560px]:py-6",children:[e.jsxs("button",{type:"button",onClick:()=>b(s-1),disabled:s===0,className:k("tap-target-y inline-flex items-center gap-1 rounded-sm px-1 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",s===0&&"invisible"),children:[e.jsx(A,{className:"size-4","aria-hidden":"true"}),x("changelog_showcase_back")]}),y>1&&e.jsx("div",{"aria-hidden":"true",className:"mx-auto flex gap-1.5",children:Array.from({length:y},(i,E)=>e.jsx("span",{className:E===s?"h-1.5 w-4 rounded-full bg-accent":"size-1.5 rounded-full bg-muted-foreground opacity-30"},E))}),e.jsx("button",{type:"button",onClick:()=>N?n(!1):b(s+1),className:"tap-target-y inline-flex items-center gap-1 rounded-sm px-1 py-2 text-sm font-semibold text-accent transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",children:N?x("changelog_showcase_done"):e.jsxs(e.Fragment,{children:[x("changelog_showcase_next"),e.jsx(F,{className:"size-4","aria-hidden":"true"})]})})]})]})})}const{userEvent:H,within:K}=__STORYBOOK_MODULE_TEST__,u=`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800">
    <rect width="1280" height="800" fill="#ffffff"/>
    <rect width="280" height="800" fill="#fafafa"/>
    <rect x="32" y="40" width="150" height="18" rx="9" fill="#dfe1e4"/>
    <rect x="32" y="104" width="216" height="14" rx="7" fill="#eceef0"/>
    <rect x="32" y="138" width="180" height="14" rx="7" fill="#eceef0"/>
    <rect x="32" y="172" width="200" height="14" rx="7" fill="#eceef0"/>
    <rect x="344" y="72" width="420" height="24" rx="12" fill="#dfe1e4"/>
    <rect x="344" y="140" width="880" height="290" rx="16" fill="#fbfbfc" stroke="#eceef0"/>
    <rect x="384" y="184" width="440" height="18" rx="9" fill="#e4e6e9"/>
    <rect x="384" y="226" width="700" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="384" y="256" width="640" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="384" y="286" width="520" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="344" y="470" width="880" height="230" rx="16" fill="#fbfbfc" stroke="#eceef0"/>
    <rect x="384" y="514" width="360" height="16" rx="8" fill="#e4e6e9"/>
    <rect x="384" y="552" width="700" height="14" rx="7" fill="#f0f1f3"/>
    <rect x="384" y="582" width="560" height="14" rx="7" fill="#f0f1f3"/>
  </svg>`)}`,t={date:"2026-06-18",type:"feature",title:{ja:"演習ノートブックをGoogle Colabで開いて実行できるようになりました",en:"You can now open and run exercise notebooks in Google Colab"},description:{ja:"",en:""},categories:[{ja:"教材",en:"Materials"}],showcase:{id:"colab-2026-06-18",steps:[{image:u,title:{ja:"教材を開く",en:"Open the material"},description:{ja:"コースの教材一覧から、演習ノートブックの教材を選びます。",en:"Pick a notebook material from the course material list."}},{image:u,title:{ja:"Colab で開く",en:"Open in Colab"},description:{ja:"教材の画面から Colab に移動できます。あなたのアカウントにコピーが作られます。",en:"Move to Colab from the material screen. A copy is created in your own account."}},{image:u,title:{ja:"コードを実行する",en:"Run the code"},description:{ja:"コピーなので自由に書き換えられます。元の教材は変わりません。",en:"It is your own copy, so you can edit it freely. The original material stays untouched."}},{image:u,title:{ja:"マイドライブで再開",en:"Resume from My Drive"},description:{ja:"次からはマイドライブのリンクから、続きを開けます。",en:"From then on you can reopen it from the link in your Drive."}}]}},V={date:"2026-06-11",type:"improvement",title:{ja:"チャットのプログラムコードが見やすくなり、コピーもしやすくなりました",en:"Code in chat is now easier to read and copy"},description:{ja:"",en:""},categories:[{ja:"チャット",en:"Chat"}],showcase:{id:"code-2026-06-11",steps:[{image:u,title:{ja:"色分けとコピー",en:"Highlighting and copy"},description:{ja:"言語名のラベルとコピーボタンが付き、ワンクリックで全体をコピーできます。",en:"A language label and a copy button let you copy the whole block in one click."}}]}};function r({entry:a}){const[o,n]=S.useState(!0);return e.jsx(C,{entry:a,open:o,onOpenChange:n})}async function j(a){const o=K(document.body);for(let n=0;n<a;n++)await H.click(await o.findByRole("button",{name:/次へ|Next/}))}const de={title:"Components/changelog/UpdateShowcaseDialog",component:C,tags:["autodocs"],parameters:{layout:"fullscreen"}},c={render:()=>e.jsx(r,{entry:t})},l={render:()=>e.jsx(r,{entry:t}),play:async()=>{await j(1)}},p={render:()=>e.jsx(r,{entry:t}),play:async()=>{await j(3)}},d={render:()=>e.jsx(r,{entry:V})},m={globals:{viewport:{value:"iphonePro"}},render:()=>e.jsx(r,{entry:t}),play:async()=>{await j(1)}},h={globals:{viewport:{value:"desktopShort"}},render:()=>e.jsx(r,{entry:t}),play:async()=>{await j(1)}},g={globals:{viewport:{value:"iphonePro"}},render:()=>e.jsx(r,{entry:{...t,showcase:{...t.showcase,steps:[{...t.showcase.steps[0],description:{ja:"コースの教材一覧から、演習ノートブックの教材を選びます。ノートブックの教材にはアイコンが付いているので、資料と見分けられます。開くと本文がそのまま読める状態で表示され、右上に Colab で開くためのボタンが出ます。",en:"Pick a notebook material from the course material list. Notebook materials carry their own icon, so you can tell them apart from documents. Opening one shows the contents right away, with a button in the top right for opening it in Colab."}}]}}})},f={render:()=>e.jsx(r,{entry:{...t,showcase:{...t.showcase,steps:[{...t.showcase.steps[0],image:"/showcase/does-not-exist.webp"}]}}})};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />
}`,...c.parameters?.docs?.source},description:{story:"開いた直後の 1 枚目。表紙を挟まず、いきなり画面つきで「何がリリースされたか」を伝える",...c.parameters?.docs?.description}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(1);
  }
}`,...l.parameters?.docs?.source},description:{story:"「次へ」で進んだ 2 枚目。スクリーンショットは見出し・説明と同じ左右の余白で置く",...l.parameters?.docs?.description}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(3);
  }
}`,...p.parameters?.docs?.source},description:{story:"最後のステップ。ここだけ右のボタンが「完了」になり、押すと閉じる",...p.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  render: () => <OpenDialog entry={SINGLE_STEP_ENTRY} />
}`,...d.parameters?.docs?.source},description:{story:"小さな改善を告知する 1 枚だけのアップデート。ドットが出ず、開いた直後から「完了」になる",...d.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'iphonePro'
    }
  },
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(1);
  }
}`,...m.parameters?.docs?.source},description:{story:"スマートフォン幅。余白とタイトルが一段小さくなり、カードは画面に収まってスクロールは出ない",...m.parameters?.docs?.description}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'desktopShort'
    }
  },
  render: () => <OpenDialog entry={MULTI_STEP_ENTRY} />,
  play: async () => {
    await clickNext(1);
  }
}`,...h.parameters?.docs?.source},description:{story:"画面の高さが足りない window。画像だけでなく、文字も余白も含めてカードごと同じ比率で縮める",...h.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'iphonePro'
    }
  },
  render: () => <OpenDialog entry={{
    ...MULTI_STEP_ENTRY,
    showcase: {
      ...MULTI_STEP_ENTRY.showcase,
      steps: [{
        ...MULTI_STEP_ENTRY.showcase.steps[0],
        description: {
          ja: 'コースの教材一覧から、演習ノートブックの教材を選びます。ノートブックの教材にはアイコンが付いているので、資料と見分けられます。開くと本文がそのまま読める状態で表示され、右上に Colab で開くためのボタンが出ます。',
          en: 'Pick a notebook material from the course material list. Notebook materials carry their own icon, so you can tell them apart from documents. Opening one shows the contents right away, with a button in the top right for opening it in Colab.'
        }
      }]
    }
  }} />
}`,...g.parameters?.docs?.source},description:{story:"説明が 2 行を超え、省略記号で切られる状態",...g.parameters?.docs?.description}}};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  render: () => <OpenDialog entry={{
    ...MULTI_STEP_ENTRY,
    showcase: {
      ...MULTI_STEP_ENTRY.showcase,
      steps: [{
        ...MULTI_STEP_ENTRY.showcase.steps[0],
        image: '/showcase/does-not-exist.webp'
      }]
    }
  }} />
}`,...f.parameters?.docs?.source},description:{story:"画像が読み込めなかった状態。帯ごと畳まれてカードが縮むが、タイトル・説明・ページ送りは使える",...f.parameters?.docs?.description}}};const me=["FirstStep","Step","LastStep","SingleStep","MobileStep","ShortViewport","LongDescription","BrokenImage"];export{f as BrokenImage,c as FirstStep,p as LastStep,g as LongDescription,m as MobileStep,h as ShortViewport,d as SingleStep,l as Step,me as __namedExportsOrder,de as default};
