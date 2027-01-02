import{j as e,r as n,k as H}from"./iframe-xfno1bAX.js";import"./instructorQuestionCoachmarkStore-BUhnSUVw.js";import"./api-context-yz-PfsPm.js";import{P as J}from"./platform-DTCI2wB0.js";import{C as $}from"./ChatConversation-BFg0lWf1.js";import"./chat-markdown-CQt7ZgPa.js";import"./prompt-input-Ds469E1P.js";import"./react-error-boundary--mX8LAXE.js";import"./api-DpuF4Rz7.js";import"./index-CO7XxMCQ.js";import{S as G}from"./SidebarContent-C-WXkUTi.js";import"./themeStore-BTeKzB76.js";import{A as X}from"./AppLayout-BQwegN1p.js";import{m as x}from"./mock-sidebar-data-BfMJ11dv.js";import"./preload-helper-PPVm8Dsz.js";import"./middleware-3xuusGPK.js";import"./chat-message-CPWskrS-.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./InstructorQuestionPopover-CfPW2RuC.js";import"./button-kK-ZwjIn.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./label--F58oxvM.js";import"./index-QTrI3xGD.js";import"./index-Bl9lNURT.js";import"./popover-C5JVNq69.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-BhxH1TTT.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./textarea-CAQs1Gsi.js";import"./tooltip-BRi5C8nr.js";import"./content-locale-C40Yjg_x.js";import"./messages-B0j0kEfs.js";import"./createLucideIcon-Ct492c1d.js";import"./x-BiS0nRQm.js";import"./circle-check-DqfcYVws.js";import"./info-Cff6Slm7.js";import"./loader-circle-DtwC3yXW.js";import"./citation-sources-W89NaPRi.js";import"./collapsible-B7G-Vhlj.js";import"./chevron-down-KclDewTk.js";import"./external-link-Ct0I2xKq.js";import"./file-text-lSFYS_L8.js";import"./dialog-DzFMnVxH.js";import"./index-DVaWjvrg.js";import"./chat-suggestion-DJ0YcbDa.js";import"./InstructorQuestionDetailPanel-hMqk32eZ.js";import"./overlay-panel-ZX-QeakJ.js";import"./useMediaQuery-Czvbrkpm.js";import"./chevron-right-COMVHI1Q.js";import"./check-CYUNGfQE.js";import"./folder-open-Ba9SiBbo.js";import"./arrow-up-C6_crwWB.js";import"./chevron-left-CkD3LgU0.js";import"./thumbs-up-Br3K7vfl.js";import"./copy-DYv7OeWE.js";import"./search-B35cVT7G.js";import"./index-hNU1DSyb.js";import"./index-BG5L4eqG.js";import"./dropdown-menu-HixCCJCH.js";import"./index-CFw6dCR2.js";import"./editable-chat-list-DIPYWGmh.js";import"./plus-C0xl0nXY.js";import"./circle-user-CdpbyDgc.js";import"./settings-Czk2aYtb.js";import"./sun-BslFfCaT.js";import"./log-out-CpU43DS9.js";import"./clock-Bd4XqMiv.js";import"./book-open-DZfTBILJ.js";function u(r){return e.jsx($,{...r})}const{expect:d,userEvent:N,within:y}=__STORYBOOK_MODULE_TEST__,Be={title:"Screens/ChatScreen",component:u,tags:["autodocs"],parameters:{layout:"fullscreen"}};function l({children:r,defaultSidebarOpen:t=!0,instructorQuestions:s,activeInstructorQuestionId:o,onInstructorQuestionClick:i}){const[a,c]=n.useState(t);return e.jsx(X,{sidebarOpen:a,onToggleSidebar:()=>c(!a),sidebar:e.jsx(G,{...x,activeChatId:"1",instructorQuestions:s,activeInstructorQuestionId:o,onInstructorQuestionClick:i}),children:r})}function S(r,t=!1){const[s,o]=n.useState(null),[i,a]=n.useState(!1),[c,p]=n.useState(!1),[g,h]=n.useState(t);return{canAskInstructor:!0,scopeLabel:r,openForMessageId:s,isSubmitting:i,submitted:c,coachmark:g?{onDismiss:()=>h(!1)}:void 0,onOpenChange:(P,b)=>{o(b?P:null),b||p(!1),b&&h(!1)},onSubmit:()=>{a(!0),window.setTimeout(()=>{a(!1),p(!0)},600)}}}const m=[{id:"1",role:"user",content:"Attention機構について教えてください"},{id:"2",role:"assistant",content:`Attention機構は、入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。

## 基本的な仕組み

Attention機構では、**Query（Q）**、**Key（K）**、**Value（V）** の3つの行列を使います。

1. **Query**: 「何を探しているか」を表す
2. **Key**: 「何が提供できるか」を表す
3. **Value**: 「実際に渡す情報」を表す

## 計算手順

\`\`\`
Attention(Q, K, V) = softmax(QK^T / √d_k) V
\`\`\`

QとKの内積でスコアを計算し、softmaxで正規化した後、Vに重みとして適用します。`,citations:[{title:"Transformer アーキテクチャ解説",excerpt:"Attention機構は、入力系列の各位置間の関連度を動的に計算する仕組みである。",materialId:"550e8400-e29b-41d4-a716-446655440002",pageNumber:8},{title:"深層学習の基礎 / スライド資料",excerpt:"Query, Key, Value の3つのベクトルを用いてスケーリング内積注意を計算する。",materialId:"660e8400-e29b-41d4-a716-446655440003",pageNumber:15}]},{id:"3",role:"user",content:"Self-Attentionとの違いは何ですか？"},{id:"4",role:"assistant",content:`Self-Attentionは、Attention機構の一種で、**同じシーケンス内**の要素間で注意を計算する点が特徴です。

通常のAttention（Cross-Attention）では、QとK/Vが異なるシーケンスから来ますが、Self-Attentionでは**すべて同じ入力**から生成されます。

| | Self-Attention | Cross-Attention |
|---|---|---|
| Q の出所 | 入力自身 | 別のシーケンス |
| K/V の出所 | 入力自身 | 別のシーケンス |
| 用途 | エンコーダ内 | デコーダ（エンコーダ出力を参照） |

Transformerでは、エンコーダ層でSelf-Attentionを使い、デコーダ層ではSelf-AttentionとCross-Attentionの両方を使います。`}],Y=[{id:"coachmark-user",role:"user",content:"Self-Attentionとの違いは何ですか？"},{id:"coachmark-assistant",role:"assistant",content:"Self-Attentionは、同じシーケンス内の要素間で注意を計算します。さらに確認したい点は、担当の講師にも質問できます。"}];function z(){const[r,t]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:m,scopeLabel:"第2回: Transformer アーキテクチャ",courses:x.courses,activeCourseSlug:"llm-2026s",activeLectureSlug:"lecture-02",inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S("LLM講座 2026 Spring / 第2回")})})}const Q={render:()=>e.jsx(z,{})};function Z(){const[r,t]=n.useState("");return e.jsx(l,{defaultSidebarOpen:!1,children:e.jsx(u,{messages:Y,scopeLabel:"第2回: Transformer アーキテクチャ",courses:x.courses,activeCourseSlug:"llm-2026s",activeLectureSlug:"lecture-02",inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S("LLM講座 2026 Spring / 第2回",!0)})})}const E={render:()=>e.jsx(Z,{}),parameters:{docs:{description:{story:"講師に質問できる最新のAI回答へ初回案内を表示する。×または✋を押すと案内は消える。"}}}};function tt(){const[r,t]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:m,scopeLabel:"LLM講座 2026 Spring",courses:x.courses,activeCourseSlug:"llm-2026s",inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S("LLM講座 2026 Spring")})})}const T={render:()=>e.jsx(tt,{})};function et(){const[r,t]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:m,scopeLabel:"Quri: مقدمة في النماذج اللغوية",scopeLabelLocale:"ar",scopeLabelIsContent:!0,courses:[{slug:"llm-2026s",title:"Quri: مقدمة في النماذج اللغوية",titleLocale:"ar",lectures:[{slug:"lecture-01",title:"2026: أساسيات النماذج اللغوية",titleLocale:"ar"}]}],activeCourseSlug:"llm-2026s",inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S("Quri: مقدمة في النماذج اللغوية")})})}const B={globals:{locale:"en"},render:()=>e.jsx(et,{}),play:async({canvas:r,canvasElement:t})=>{const s=r.getByRole("button",{name:"Quri: مقدمة في النماذج اللغوية"}),o=y(s).getByText("Quri: مقدمة في النماذج اللغوية");await d(o).toHaveAttribute("lang","ar"),await d(o).toHaveAttribute("dir","rtl"),await N.click(s);const a=await y(t.ownerDocument.body).findByRole("dialog"),c=y(a).getByText("Quri: مقدمة في النماذج اللغوية"),p=y(a).getByText("2026: أساسيات النماذج اللغوية");await d(c).toHaveAttribute("lang","ar"),await d(c).toHaveAttribute("dir","rtl"),await d(p).toHaveAttribute("lang","ar"),await d(p).toHaveAttribute("dir","rtl")}};function rt(){const[r,t]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:m,courses:x.courses,inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S()})})}const M={render:()=>e.jsx(rt,{})},W=[{...m[0],id:"mixed-user",content:"مرحبا English (42) https://example.com"},{...m[1],id:"mixed-assistant",content:`هذا نص عربي مع [English link](https://example.com) ورمز \`value = 42\` ومعادلة $x + y$.

Start at https://example.com ثم تابع بالعربية.

[رابط عربي](https://example.com)

## English heading

- فقرة عربية

- فقرة أخرى

- English list item

| عربية | English |
| --- | --- |
| قيمة | value |

\`\`\`javascript
const result = "hello"
\`\`\``,citations:[{...m[1].citations[0],title:"مصدر English",excerpt:"اقتباس بالعربية مع English",documentId:"mixed-document",documentLocale:"ar",pageNumber:2}]}];function nt(){const[r,t]=n.useState("مرحبا English (42) https://example.com"),[s,o]=n.useState(null),[i,a]=n.useState("ltr"),c=s?[...W,{id:"submitted",role:"user",content:s}]:W;return e.jsx("div",{dir:i,children:e.jsx(l,{children:e.jsx(u,{messages:c,inputValue:r,inputPrefix:e.jsxs("div",{className:"flex items-center gap-2 py-1",children:[e.jsx("button",{type:"button",className:"rounded border px-2 py-1 text-xs",onClick:()=>{H("ar"),a("rtl")},children:"Arabic UI"}),e.jsx("button",{type:"button",className:"rounded border px-2 py-1 text-xs",onClick:()=>{H("en"),a("ltr")},children:"English UI"})]}),onInputChange:t,onSubmit:p=>{o(p),t("")}})})})}const I={render:()=>e.jsx(nt,{}),play:async({canvas:r})=>{const t=r.getByText("فقرة عربية").ownerDocument.defaultView;for(const s of["Arabic UI","English UI"]){await N.click(r.getByRole("button",{name:s}));const o=r.getByText("فقرة عربية"),i=o.closest("li"),a=r.getByText("English list item").closest("li"),p=r.getByRole("link",{name:"رابط عربي"}).closest("p");await d(t.getComputedStyle(i).direction).toBe("rtl"),await d(t.getComputedStyle(a).direction).toBe("ltr"),await d(t.getComputedStyle(o).direction).toBe("rtl"),await d(Number.parseFloat(t.getComputedStyle(i).marginRight)).toBeGreaterThan(Number.parseFloat(t.getComputedStyle(i).marginLeft)),await d(t.getComputedStyle(p).direction).toBe("rtl")}}};function st(){const[r,t]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:[],inputValue:r,onInputChange:t,onSubmit:()=>t(""),suggestions:["この講義の要点を教えて","用語を解説して","演習問題を出して"],instructorQuestion:S()})})}const k={render:()=>e.jsx(st,{})};function ot(){const[r,t]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:m.slice(0,1),isLoading:!0,inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S()})})}const V={render:()=>e.jsx(ot,{})};function at(){const[r,t]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:m.slice(0,2),error:"メッセージの送信に失敗しました。もう一度お試しください。",inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S("LLM講座 2026 Spring")})})}const q={render:()=>e.jsx(at,{})};function U({traceSteps:r}){const[t,s]=n.useState("");return e.jsx(l,{children:e.jsx(u,{messages:[{id:"question",role:"user",content:"勾配降下法を、図を使って説明してください。",sequenceId:"sequence-1",traceSteps:r}],inputValue:t,onInputChange:s,onSubmit:()=>s(""),onStartEditMessage:()=>{}})})}const w={render:()=>e.jsx(U,{})},f={render:()=>e.jsx(J,{value:{openHtmlArtifact:()=>{}},children:e.jsx(U,{traceSteps:[{type:"tool_call",toolCallId:"call-1",toolName:"write_html_artifact",status:"completed",output:{result:JSON.stringify({status:"saved",artifact_id:"material-1"})}}]})})};function it(){const[r,t]=n.useState(!0);return e.jsx(l,{children:e.jsx(u,{messages:m.slice(0,2),operationError:r?{message:"フィードバックを保存できませんでした。",onDismiss:()=>t(!1)}:null,inputValue:"",onInputChange:()=>{},onSubmit:()=>{}})})}const O={render:()=>e.jsx(it,{}),play:async()=>{const r=y(document.body),t=r.getByRole("dialog");await d(t).toHaveTextContent("フィードバックを保存できませんでした。"),await N.click(y(t).getByRole("button",{name:"閉じる"})),await d(r.queryByRole("dialog")).not.toBeInTheDocument()}},R="Attention機構について教えてください",K={id:"iq-sent",role:"instructor_question_status",instructorQuestionStatus:"sent",instructorQuestionId:"iq-1",content:""},ct={id:"iq-answered",role:"instructor_question_status",instructorQuestionStatus:"answered",instructorQuestionId:"iq-1",content:""};function ut(){const[r,t]=n.useState(""),[s,o]=n.useState(!1),i={id:"iq-1",status:"open",scopeLabel:"LLM講座 2026 Spring / 第3回",question:R},a=[{id:"iq-1",question:R,status:"open"}];return e.jsx(l,{instructorQuestions:a,activeInstructorQuestionId:s?"iq-1":void 0,onInstructorQuestionClick:()=>o(!0),children:e.jsx(u,{messages:[...m,K],scopeLabel:"LLM講座 2026 Spring",courses:x.courses,activeCourseSlug:"llm-2026s",inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S("LLM講座 2026 Spring / 第3回"),instructorQuestionDetail:{open:s,onOpenChange:o,detail:i,onOpen:()=>o(!0)}})})}const C={render:()=>e.jsx(ut,{})};function pt(){const[r,t]=n.useState(""),[s,o]=n.useState(!1),[i,a]=n.useState(!0),c=()=>{o(!0),a(!1)},p={id:"iq-1",status:"answered",scopeLabel:"LLM講座 2026 Spring / 第3回",question:R,answer:`良い質問ですね。AI の説明に補足します。

QK^T を √d_k で割るのは、次元 d_k が大きいほど内積の分散が大きくなり、softmax が極端に尖って勾配が消えやすくなるためです。スケーリングで分散を 1 程度に保ち、学習を安定させています。

講義スライド p.12 の数値例も併せて確認してみてください。`},g=[{id:"iq-1",question:R,status:"answered",unread:i}];return e.jsx(l,{instructorQuestions:g,activeInstructorQuestionId:s?"iq-1":void 0,onInstructorQuestionClick:c,children:e.jsx(u,{messages:[...m,K,ct],scopeLabel:"LLM講座 2026 Spring",courses:x.courses,activeCourseSlug:"llm-2026s",inputValue:r,onInputChange:t,onSubmit:()=>t(""),instructorQuestion:S("LLM講座 2026 Spring / 第3回"),instructorQuestionDetail:{open:s,onOpenChange:o,detail:p,onOpen:c}})})}const v={render:()=>e.jsx(pt,{})},_=[{user:"Reactとは何ですか？",assistant:"React は、ユーザーインターフェースを構築するための JavaScript ライブラリです。"},{user:"Vueとは何ですか？",assistant:"Vue は、UI を構築するためのプログレッシブな JavaScript フレームワークです。"},{user:"Svelteとは何ですか？",assistant:"Svelte は、ビルド時に最適化を行うコンパイラ型の UI フレームワークです。"}];function lt(){const[r,t]=n.useState(""),[s,o]=n.useState(_.length-1),i=_[s],a=[{id:"ctx-user",role:"user",content:"プログラミングについて教えてください"},{id:"ctx-assistant",role:"assistant",content:"もちろんです。どんなことが知りたいですか？"},{id:"versioned-user",role:"user",content:i.user,sequenceId:`seq-v${s}`,siblingCount:_.length,siblingIndex:s},{id:"versioned-assistant",role:"assistant",content:i.assistant}];return e.jsx(l,{children:e.jsx(u,{messages:a,scopeLabel:"LLM講座 2026 Spring",courses:x.courses,activeCourseSlug:"llm-2026s",inputValue:r,onInputChange:t,onSubmit:()=>t(""),onSwitchVersion:(c,p)=>o(g=>p==="prev"?Math.max(0,g-1):Math.min(_.length-1,g+1))})})}const L={render:()=>e.jsx(lt,{})};function dt(){const[r,t]=n.useState(""),[s,o]=n.useState(null),[i,a]=n.useState(""),[c,p]=n.useState(["Attention機構について教えてください"]),[g,h]=n.useState(0),b=[{id:"editable-user",role:"user",content:c[g],sequenceId:"seq-edit",parentSequenceId:"seq-edit-parent",siblingCount:c.length,siblingIndex:g},{id:"editable-assistant",role:"assistant",content:"「"+c[g]+"」という質問ですね。要点をかいつまんで説明します。（デモ用の固定応答）"}];return e.jsx(l,{children:e.jsx(u,{messages:b,scopeLabel:"LLM講座 2026 Spring / 第2回",courses:x.courses,activeCourseSlug:"llm-2026s",activeLectureSlug:"lecture-02",inputValue:r,onInputChange:t,onSubmit:()=>t(""),editingMessageId:s,editDraft:i,onStartEditMessage:j=>{a(c[g]),o(j)},onEditDraftChange:a,onCancelEdit:()=>o(null),onSubmitEdit:()=>{p(j=>[...j,i]),h(c.length),o(null)},onSwitchVersion:(j,F)=>h(D=>F==="prev"?Math.max(0,D-1):Math.min(c.length-1,D+1))})})}const A={render:()=>e.jsx(dt,{})};Q.parameters={...Q.parameters,docs:{...Q.parameters?.docs,source:{originalSource:`{
  render: () => <WithMessagesStory />
}`,...Q.parameters?.docs?.source}}};E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  render: () => <InstructorQuestionCoachmarkStory />,
  parameters: {
    docs: {
      description: {
        story: '講師に質問できる最新のAI回答へ初回案内を表示する。×または✋を押すと案内は消える。'
      }
    }
  }
}`,...E.parameters?.docs?.source}}};T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  render: () => <CourseScopeStory />
}`,...T.parameters?.docs?.source}}};B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
  globals: {
    locale: 'en'
  },
  render: () => <ArabicScopeTitlesStory />,
  play: async ({
    canvas,
    canvasElement
  }) => {
    const scopeButton = canvas.getByRole('button', {
      name: 'Quri: مقدمة في النماذج اللغوية'
    });
    const scopeLabel = within(scopeButton).getByText('Quri: مقدمة في النماذج اللغوية');
    await expect(scopeLabel).toHaveAttribute('lang', 'ar');
    await expect(scopeLabel).toHaveAttribute('dir', 'rtl');
    await userEvent.click(scopeButton);
    const portal = within(canvasElement.ownerDocument.body);
    const popover = await portal.findByRole('dialog');
    const courseTitle = within(popover).getByText('Quri: مقدمة في النماذج اللغوية');
    const lectureTitle = within(popover).getByText('2026: أساسيات النماذج اللغوية');
    await expect(courseTitle).toHaveAttribute('lang', 'ar');
    await expect(courseTitle).toHaveAttribute('dir', 'rtl');
    await expect(lectureTitle).toHaveAttribute('lang', 'ar');
    await expect(lectureTitle).toHaveAttribute('dir', 'rtl');
  }
}`,...B.parameters?.docs?.source}}};M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  render: () => <NoScopeStory />
}`,...M.parameters?.docs?.source}}};I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
  render: () => <MixedLanguageStory />,
  play: async ({
    canvas
  }) => {
    const window = canvas.getByText('فقرة عربية').ownerDocument.defaultView!;
    for (const buttonName of ['Arabic UI', 'English UI']) {
      await userEvent.click(canvas.getByRole('button', {
        name: buttonName
      }));
      const currentParagraph = canvas.getByText('فقرة عربية');
      const arabicItem = currentParagraph.closest('li')!;
      const englishItem = canvas.getByText('English list item').closest('li')!;
      const link = canvas.getByRole('link', {
        name: 'رابط عربي'
      });
      const linkParagraph = link.closest('p')!;
      await expect(window.getComputedStyle(arabicItem).direction).toBe('rtl');
      await expect(window.getComputedStyle(englishItem).direction).toBe('ltr');
      await expect(window.getComputedStyle(currentParagraph).direction).toBe('rtl');
      await expect(Number.parseFloat(window.getComputedStyle(arabicItem).marginRight)).toBeGreaterThan(Number.parseFloat(window.getComputedStyle(arabicItem).marginLeft));
      await expect(window.getComputedStyle(linkParagraph).direction).toBe('rtl');
    }
  }
}`,...I.parameters?.docs?.source},description:{story:"UI の LTR / RTL を切り替え、混在言語のリンク・リスト・コード・数式・表の本文方向を確認する",...I.parameters?.docs?.description}}};k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  render: () => <EmptyStory />
}`,...k.parameters?.docs?.source}}};V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`{
  render: () => <LoadingStory />
}`,...V.parameters?.docs?.source}}};q.parameters={...q.parameters,docs:{...q.parameters?.docs,source:{originalSource:`{
  render: () => <WithErrorStory />
}`,...q.parameters?.docs?.source}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  render: () => <AnswerInterruptedStory />
}`,...w.parameters?.docs?.source},description:{story:"回答の途中でアプリが終了し、質問だけが保存された会話",...w.parameters?.docs?.description}}};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  render: () => <PlatformProvider value={{
    openHtmlArtifact: () => {}
  }}>
      <AnswerInterruptedStory traceSteps={[{
      type: 'tool_call',
      toolCallId: 'call-1',
      toolName: 'write_html_artifact',
      status: 'completed',
      output: {
        result: JSON.stringify({
          status: 'saved',
          artifact_id: 'material-1'
        })
      }
    }]} />
    </PlatformProvider>
}`,...f.parameters?.docs?.source},description:{story:"教材を作り終えたあと、回答の途中でアプリが終了した会話（デスクトップ版）",...f.parameters?.docs?.description}}};O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  render: () => <WithOperationErrorStory />,
  play: async () => {
    const body = within(document.body);
    const dialog = body.getByRole('dialog');
    await expect(dialog).toHaveTextContent('フィードバックを保存できませんでした。');
    await userEvent.click(within(dialog).getByRole('button', {
      name: '閉じる'
    }));
    await expect(body.queryByRole('dialog')).not.toBeInTheDocument();
  }
}`,...O.parameters?.docs?.source}}};C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  render: () => <InstructorQuestionWaitingStory />
}`,...C.parameters?.docs?.source},description:{story:"回答待ちの質問はタイムラインとサイドメニューの両方に出て、どちらからも詳細パネルを開ける",...C.parameters?.docs?.description}}};v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  render: () => <InstructorQuestionAnsweredStory />
}`,...v.parameters?.docs?.source},description:{story:"新着回答は未読ドット付きで出て、詳細パネルを開くと既読になる",...v.parameters?.docs?.description}}};L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  render: () => <MessageVersionsStory />
}`,...L.parameters?.docs?.source},description:{story:"編集は往復を書き換えず新バージョンを足すので、‹ n/m › で質問と AI 応答をまとめて切り替えられる",...L.parameters?.docs?.description}}};A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  render: () => <MessageEditingStory />
}`,...A.parameters?.docs?.source},description:{story:"鉛筆 → textarea → 送信で新バージョンが足され、‹ n/m › で元の版に戻れる",...A.parameters?.docs?.description}}};const Me=["WithMessages","InstructorQuestionCoachmark","CourseScope","ArabicScopeTitles","NoScope","MixedLanguage","Empty","Loading","WithError","AnswerInterrupted","AnswerInterruptedAfterMaterial","WithOperationError","InstructorQuestionWaiting","InstructorQuestionAnswered","MessageVersions","MessageEditing"];export{w as AnswerInterrupted,f as AnswerInterruptedAfterMaterial,B as ArabicScopeTitles,T as CourseScope,k as Empty,v as InstructorQuestionAnswered,E as InstructorQuestionCoachmark,C as InstructorQuestionWaiting,V as Loading,A as MessageEditing,L as MessageVersions,I as MixedLanguage,M as NoScope,q as WithError,Q as WithMessages,O as WithOperationError,Me as __namedExportsOrder,Be as default};
