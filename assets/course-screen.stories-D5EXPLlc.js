import{u as $,j as e,r as A}from"./iframe-xfno1bAX.js";import{u as N}from"./messages-B0j0kEfs.js";import{g as R}from"./content-locale-C40Yjg_x.js";import"./instructorQuestionCoachmarkStore-BUhnSUVw.js";import"./api-context-yz-PfsPm.js";import"./platform-DTCI2wB0.js";import"./chat-markdown-CQt7ZgPa.js";import"./prompt-input-Ds469E1P.js";import{C as F}from"./chat-history-list-FHJEhCYD.js";import{C as G,m as E}from"./material-grid-columns-CaeHLWH-.js";import"./react-error-boundary--mX8LAXE.js";import"./api-DpuF4Rz7.js";import{B as z}from"./badge-Dc6QlFVH.js";import{f as q}from"./date-Qd_wuqcN.js";import{c as Q}from"./createLucideIcon-Ct492c1d.js";import{M as V,a as Y}from"./material-list-card-C2Htbocw.js";import{I as K}from"./info-Cff6Slm7.js";import{A as J}from"./AppLayout-BQwegN1p.js";import"./index-CO7XxMCQ.js";import{S as X}from"./SidebarContent-C-WXkUTi.js";import"./themeStore-BTeKzB76.js";import{m as Z,l as T}from"./material-card-story-data-ooDR2wOx.js";import{m as ee}from"./mock-sidebar-data-BfMJ11dv.js";import"./preload-helper-PPVm8Dsz.js";import"./middleware-3xuusGPK.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./check-CYUNGfQE.js";import"./copy-DYv7OeWE.js";import"./button-kK-ZwjIn.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./popover-C5JVNq69.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-BhxH1TTT.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./search-B35cVT7G.js";import"./file-text-lSFYS_L8.js";import"./x-BiS0nRQm.js";import"./editable-chat-list-DIPYWGmh.js";import"./dropdown-menu-HixCCJCH.js";import"./index-CFw6dCR2.js";import"./chevron-right-COMVHI1Q.js";import"./dialog-DzFMnVxH.js";import"./index-DVaWjvrg.js";import"./chat-suggestion-DJ0YcbDa.js";import"./arrow-up-C6_crwWB.js";import"./index-hNU1DSyb.js";import"./external-link-Ct0I2xKq.js";import"./overlay-panel-ZX-QeakJ.js";import"./useMediaQuery-Czvbrkpm.js";import"./book-open-DZfTBILJ.js";import"./index-BG5L4eqG.js";import"./plus-C0xl0nXY.js";import"./circle-user-CdpbyDgc.js";import"./chevron-down-KclDewTk.js";import"./settings-Czk2aYtb.js";import"./sun-BslFfCaT.js";import"./log-out-CpU43DS9.js";import"./circle-check-DqfcYVws.js";import"./clock-Bd4XqMiv.js";import"./tooltip-BRi5C8nr.js";import"./circle-alert-wLQ8kWq0.js";const te=[["path",{d:"M8 2v4",key:"1cmpym"}],["path",{d:"M16 2v4",key:"4m81vk"}],["rect",{width:"18",height:"18",x:"3",y:"4",rx:"2",key:"1hopcy"}],["path",{d:"M3 10h18",key:"8toen8"}]],re=Q("calendar",te);function ae({lectures:t,nextSlug:r,onLectureClick:s}){const n=N(),m=$(a=>a.locale);return t.length===0?null:e.jsx("div",{className:"grid grid-cols-[auto_1fr_auto] divide-y divide-border rounded-xl border border-border bg-card/80 backdrop-blur-sm",children:t.map(a=>{const C=a.slug===r?n("course_lecture_next_badge"):void 0,i=a.scheduledAt?q(a.scheduledAt,m):null;return e.jsxs("button",{onClick:()=>s?.(a),className:"col-span-3 grid cursor-pointer grid-cols-subgrid items-center gap-5 px-4 py-3 text-start transition-colors hover:bg-muted/80 first:rounded-t-xl last:rounded-b-xl",children:[i?e.jsxs("span",{className:"flex items-center gap-1 whitespace-nowrap text-xs tabular-nums text-foreground/70",children:[e.jsx(re,{className:"size-3"}),e.jsx("span",{children:i.date}),e.jsx("span",{children:i.time})]}):e.jsx("span",{className:"text-xs text-muted-foreground/50",children:n("course_lecture_date_unknown")}),e.jsx("span",{className:"min-w-0 truncate text-sm font-medium text-foreground",...R(a.titleLocale),children:a.title}),C?e.jsx(z,{variant:"muted",children:C}):e.jsx("span",{})]},a.slug)})})}function W(t){const{title:r,closed:s=!1,placeholder:n,lectures:m=[],nextLectureSlug:a,chats:C=[],materials:i=[],onChatClick:U,onRenameChat:I,onLectureClick:P,onMaterialClick:B,onLinkMaterialClick:O,onThumbnailError:D,materialCardLayout:_=!1}=t,o=N(),H=n??o("course_prompt_placeholder");return e.jsxs("div",{className:"relative flex h-full flex-col overflow-y-auto px-6",children:[e.jsx("div",{className:"shrink-0 basis-[8vh] lg:basis-[20vh]"}),e.jsxs("div",{className:"relative z-10 mx-auto w-full max-w-2xl space-y-8 sm:max-w-3xl",children:[e.jsxs("div",{className:"space-y-1 text-center",children:[e.jsx("p",{className:"text-xs font-medium text-muted-foreground",children:o("course_label")}),e.jsx("h1",{className:"text-2xl font-medium tracking-tight text-foreground",...R(t.titleLocale),children:r})]}),s&&e.jsxs("div",{role:"status",className:"flex items-start gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground",children:[e.jsx(K,{className:"mt-0.5 size-4 shrink-0 text-muted-foreground","aria-hidden":"true"}),e.jsx("p",{children:o("course_closed_notice")})]}),e.jsx(G,{placeholder:H,submitLabel:o("common_send"),promptSuggestions:t.promptSuggestions,attachedContexts:t.attachedContexts,availableContexts:t.availableContexts,onAttachContext:t.onAttachContext,onDetachContext:t.onDetachContext,onSubmit:t.onSubmit,onPromptSuggestionClick:t.onPromptSuggestionClick}),m.length>0&&e.jsxs("div",{children:[e.jsx("p",{className:"mb-2 text-xs font-medium text-muted-foreground",children:o("course_lecture_schedule_heading")}),e.jsx(ae,{lectures:m,nextSlug:a,onLectureClick:P})]}),(i.length>0||s)&&e.jsxs("div",{children:[e.jsx("p",{className:"mb-2 text-xs font-medium text-muted-foreground",children:o("course_materials_heading")}),i.length===0&&e.jsx("p",{className:"text-sm text-muted-foreground",children:o("course_materials_closed_empty")}),e.jsx(V,{materialCardLayout:_,children:i.map(b=>e.jsx(Y,{material:b,materialCardLayout:_,onMaterialClick:B?()=>B(b):void 0,onLinkClick:()=>O?.(b),onThumbnailError:D},b.id))})]}),e.jsx(F,{heading:o("course_recent_chats_heading"),chats:C,onChatClick:U,onRenameChat:I})]}),e.jsx("div",{className:"shrink-0 basis-8"})]})}const{expect:l,fn:se,userEvent:S,within:ne}=__STORYBOOK_MODULE_TEST__,ft={title:"Screens/CourseScreen",component:W,tags:["autodocs"],parameters:{layout:"fullscreen"},args:{onMaterialClick:se()},decorators:[t=>{const[r,s]=A.useState(!0);return e.jsx(J,{sidebarOpen:r,onToggleSidebar:()=>s(!r),sidebar:e.jsx(X,{...ee}),activeCourseSlug:"llm-2026s",children:e.jsx(t,{})})}]},k=[{slug:"lecture-01",title:"第1回 大規模言語モデルの基礎",scheduledAt:"2026-04-08T10:00:00+09:00"},{slug:"lecture-02",title:"第2回 Transformer アーキテクチャ",scheduledAt:"2026-04-15T10:00:00+09:00"},{slug:"lecture-03",title:"第3回 ファインチューニングと RLHF",scheduledAt:"2026-04-22T10:00:00+09:00"},{slug:"lecture-04",title:"第4回 プロンプトエンジニアリング",scheduledAt:"2026-05-06T10:00:00+09:00"},{slug:"lecture-05",title:"第5回 RAG と応用"}],v=[{id:"2",title:"Attention機構の直感的な理解"},{id:"3",title:"バッチ正規化の効果について"}],c=[{id:"cmat-1",title:"コースシラバス",documentType:"file",fileType:"pdf",thumbnailUrl:Z,description:"PDF · 3ページ",externalUrl:null,isIndexingSkipped:!1},{id:"cmat-2",title:"参考文献リスト",documentType:"link",fileType:null,thumbnailUrl:null,description:"外部リンク",externalUrl:"https://example.com/references",isIndexingSkipped:!1},{id:"cmat-3",title:"環境構築ガイド",documentType:"file",fileType:"pdf",thumbnailUrl:null,description:"PDF · 8ページ",externalUrl:null,isIndexingSkipped:!1}],j=[...c,{id:"cmat-4",title:"関連 YouTube 動画",documentType:"link",fileType:null,thumbnailUrl:null,description:"外部リンク",externalUrl:"https://www.youtube.com/watch?v=example",isIndexingSkipped:!0}],w=["このコースの概要を教えて","シラバスを要約して","次に何を学ぶべき？"],p={args:{title:"LLM講座 2026 Spring",lectures:k,nextLectureSlug:"lecture-03",chats:v,materials:c,promptSuggestions:w},play:async({args:t,canvas:r})=>{await S.click(r.getByRole("button",{name:/コースシラバス/})),await l(t.onMaterialClick).toHaveBeenCalledWith(l.objectContaining({id:"cmat-1",documentType:"file"})),await l(E(r.getByText("コースシラバス"),r.getByText("参考文献リスト"))).toBe(2)}},u={args:{title:"LLM講座 2026 Spring",lectures:k,nextLectureSlug:"lecture-03"}},g={args:{title:"LLM講座 2026 Spring",closed:!0,lectures:k,chats:v,materials:[]}},x={args:{title:"LLM講座 2026 Spring"}},h={args:{title:"LLM講座 2026 Spring",lectures:k,nextLectureSlug:"lecture-03",chats:v,materials:j,promptSuggestions:w}};function oe(){const[t,r]=A.useState(v);return e.jsx(W,{title:"LLM講座 2026 Spring",lectures:k,nextLectureSlug:"lecture-03",promptSuggestions:w,chats:t,onRenameChat:(s,n)=>r(m=>m.map(a=>a.id===s.id?{...a,title:n}:a))})}const M={render:()=>e.jsx(oe,{}),play:async({canvas:t})=>{await S.click(t.getAllByRole("button",{name:/その他の操作/})[0]),await S.click(ne(document.body).getByRole("menuitem",{name:"名前を変更"}));const r=t.getByRole("textbox",{name:/の名前を変更$/});await S.clear(r),await S.type(r,"Attentionの復習{enter}"),await l(t.getByText("Attentionの復習")).toBeVisible()}},y={args:{title:"LLM講座 2026 Spring",materials:[c[0],c[0],j.at(-1)].map((t,r)=>({...t,id:`long-${r}`,title:T[r]})),materialCardLayout:!0},play:async({canvas:t})=>{await l(E(t.getByText(T[0]),t.getByText(T[1]))).toBe(3)}},d={args:{title:"LLM講座 2026 Spring",materials:[c[0],{...c[0],id:"skipped-pdf",isIndexingSkipped:!0},j.at(-1)],materialCardLayout:!0}},L={args:{...d.args,materials:[!1,!0].map((t,r)=>({...c[0],id:`no-metadata-${r}`,fileType:null,thumbnailUrl:null,description:void 0,isIndexingSkipped:t}))},play:async({canvasElement:t})=>{const r=Array.from(t.querySelectorAll("[data-card-body]"));await l(r).toHaveLength(2);const s=r.map(n=>n.lastElementChild.getBoundingClientRect().top-n.getBoundingClientRect().top);await l(s[1]).toBeCloseTo(s[0],1)}},f={globals:{locale:"en"},args:{title:"Quri: مقدمة في النماذج اللغوية",titleLocale:"ar",lectures:[{slug:"lecture-01",title:"Lecture 1: Fundamentals of Large Language Models",titleLocale:"en"}]}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'LLM講座 2026 Spring',
    lectures: mockLectures,
    nextLectureSlug: 'lecture-03',
    chats: mockChats,
    materials: mockMaterials,
    promptSuggestions: mockPromptSuggestions
  },
  play: async ({
    args,
    canvas
  }) => {
    // ファイル教材カードが button として描画され、クリックで教材ごと親へ通知される
    await userEvent.click(canvas.getByRole('button', {
      name: /コースシラバス/
    }));
    await expect(args.onMaterialClick).toHaveBeenCalledWith(expect.objectContaining({
      id: 'cmat-1',
      documentType: 'file'
    }));
    await expect(materialGridColumns(canvas.getByText('コースシラバス'), canvas.getByText('参考文献リスト'))).toBe(2);
  }
}`,...p.parameters?.docs?.source},description:{story:"標準表示（講義スケジュール + 資料 + チャット履歴）",...p.parameters?.docs?.description}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'LLM講座 2026 Spring',
    lectures: mockLectures,
    nextLectureSlug: 'lecture-03'
  }
}`,...u.parameters?.docs?.source},description:{story:"講義スケジュールのみ（資料・チャットなし）",...u.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'LLM講座 2026 Spring',
    closed: true,
    lectures: mockLectures,
    chats: mockChats,
    materials: []
  }
}`,...g.parameters?.docs?.source},description:{story:"提供終了したコースは情報アイコン付きの案内を本文色で出し、教材を空状態にするが、過去のチャットと講義への導線は残す",...g.parameters?.docs?.description}}};x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'LLM講座 2026 Spring'
  }
}`,...x.parameters?.docs?.source},description:{story:"コンテンツなし（新規コース）",...x.parameters?.docs?.description}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'LLM講座 2026 Spring',
    lectures: mockLectures,
    nextLectureSlug: 'lecture-03',
    chats: mockChats,
    materials: mockMaterialsWithSkipped,
    promptSuggestions: mockPromptSuggestions
  }
}`,...h.parameters?.docs?.source},description:{story:"Notion 以外の外部 URL の教材はインデックス化されず、質問に対応していない旨のサブラベルが出る",...h.parameters?.docs?.description}}};M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  render: () => <RenameChatStory />,
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getAllByRole('button', {
      name: /その他の操作/
    })[0]);
    await userEvent.click(within(document.body).getByRole('menuitem', {
      name: '名前を変更'
    }));
    const input = canvas.getByRole('textbox', {
      name: /の名前を変更$/
    });
    await userEvent.clear(input);
    await userEvent.type(input, 'Attentionの復習{enter}');
    await expect(canvas.getByText('Attentionの復習')).toBeVisible();
  }
}`,...M.parameters?.docs?.source}}};y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'LLM講座 2026 Spring',
    materials: [mockMaterials[0], mockMaterials[0], mockMaterialsWithSkipped.at(-1)!].map((m, i) => ({
      ...m,
      id: \`long-\${i}\`,
      title: longMaterialTitles[i]
    })),
    materialCardLayout: true
  },
  play: async ({
    canvas
  }) => {
    await expect(materialGridColumns(canvas.getByText(longMaterialTitles[0]), canvas.getByText(longMaterialTitles[1]))).toBe(3);
  }
}`,...y.parameters?.docs?.source},description:{story:"新レイアウトでは日英混在や非常に長い教材名も、カード内で省略されてはみ出さない",...y.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'LLM講座 2026 Spring',
    materials: [mockMaterials[0], {
      ...mockMaterials[0],
      id: 'skipped-pdf',
      isIndexingSkipped: true
    }, mockMaterialsWithSkipped.at(-1)!],
    materialCardLayout: true
  }
}`,...d.parameters?.docs?.source},description:{story:"質問非対応の警告をファイル種類の左に置き、カードの高さを揃えて表示する。",...d.parameters?.docs?.description}}};L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  args: {
    ...MaterialCardLayoutWithNotices.args,
    materials: [false, true].map((isIndexingSkipped, index) => ({
      ...mockMaterials[0],
      id: \`no-metadata-\${index}\`,
      fileType: null,
      thumbnailUrl: null,
      description: undefined,
      isIndexingSkipped
    }))
  },
  play: async ({
    canvasElement
  }) => {
    const cards = Array.from(canvasElement.querySelectorAll('[data-card-body]'));
    await expect(cards).toHaveLength(2);
    const offsets = cards.map(card => card.lastElementChild!.getBoundingClientRect().top - card.getBoundingClientRect().top);
    await expect(offsets[1]).toBeCloseTo(offsets[0], 1);
  }
}`,...L.parameters?.docs?.source},description:{story:"メタ情報がなくても警告の有無で表紙の開始位置を揃える。",...L.parameters?.docs?.description}}};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  globals: {
    locale: 'en'
  },
  args: {
    title: 'Quri: مقدمة في النماذج اللغوية',
    titleLocale: 'ar',
    lectures: [{
      slug: 'lecture-01',
      title: 'Lecture 1: Fundamentals of Large Language Models',
      titleLocale: 'en'
    }]
  }
}`,...f.parameters?.docs?.source},description:{story:"アラビア語のコース名と英語へフォールバックした講義名は、それぞれの本文方向で表示される。",...f.parameters?.docs?.description}}};const St=["Default","LecturesOnly","Closed","Empty","WithSkippedMaterial","RenameChat","MaterialCardLayoutLongTitles","MaterialCardLayoutWithNotices","MaterialCardLayoutWithoutMetadata","ArabicCourseWithEnglishLecture"];export{f as ArabicCourseWithEnglishLecture,g as Closed,p as Default,x as Empty,u as LecturesOnly,y as MaterialCardLayoutLongTitles,d as MaterialCardLayoutWithNotices,L as MaterialCardLayoutWithoutMetadata,M as RenameChat,h as WithSkippedMaterial,St as __namedExportsOrder,ft as default};
