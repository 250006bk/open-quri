import{r as i,c as He,j as t,e as Me}from"./iframe-xfno1bAX.js";import{B as We}from"./button-kK-ZwjIn.js";import{T as Ve,a as Fe,b as qe}from"./tooltip-BRi5C8nr.js";import{c as Y}from"./utils-XXeCU7TR.js";import{u as $e,a as Ge,c as J,P as Qe,b as ze}from"./index-C3Yb0qe7.js";import{R as Ue,I as Ke,c as le}from"./index-CFw6dCR2.js";import{P as U}from"./index-Bl9lNURT.js";import{I as Ze}from"./ImmersiveLayout-DUgYxoRe.js";import{a as ce,C as Je,P as Ye,H as Xe}from"./chat-BhZlmbMv.js";import{P as et,a as tt,b as nt}from"./popover-C5JVNq69.js";import"./instructorQuestionCoachmarkStore-BUhnSUVw.js";import"./api-context-yz-PfsPm.js";import"./platform-DTCI2wB0.js";import{u as O}from"./messages-B0j0kEfs.js";import{C as at}from"./ChatConversation-BFg0lWf1.js";import"./chat-markdown-CQt7ZgPa.js";import{C as ue}from"./chat-history-list-FHJEhCYD.js";import"./prompt-input-Ds469E1P.js";import"./react-error-boundary--mX8LAXE.js";import"./api-DpuF4Rz7.js";import{c as ot}from"./utils-DFkqoX9a.js";import{D as st}from"./download-Do2ALapw.js";import{P as rt}from"./plus-C0xl0nXY.js";import{A as it}from"./AnnotationsPanel-CM0V8Wyk.js";import{p as lt,c as ct}from"./middleware-3xuusGPK.js";import{E as ne}from"./external-link-Ct0I2xKq.js";import{F as ut}from"./folder-open-Ba9SiBbo.js";import"./preload-helper-PPVm8Dsz.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./index-GbP-nrNn.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./overlay-panel-ZX-QeakJ.js";import"./index-DVaWjvrg.js";import"./index-BhxH1TTT.js";import"./useMediaQuery-Czvbrkpm.js";import"./createLucideIcon-Ct492c1d.js";import"./loader-circle-DtwC3yXW.js";import"./x-BiS0nRQm.js";import"./chat-message-CPWskrS-.js";import"./InstructorQuestionPopover-CfPW2RuC.js";import"./label--F58oxvM.js";import"./index-QTrI3xGD.js";import"./textarea-CAQs1Gsi.js";import"./content-locale-C40Yjg_x.js";import"./circle-check-DqfcYVws.js";import"./info-Cff6Slm7.js";import"./citation-sources-W89NaPRi.js";import"./collapsible-B7G-Vhlj.js";import"./chevron-down-KclDewTk.js";import"./file-text-lSFYS_L8.js";import"./dialog-DzFMnVxH.js";import"./chat-suggestion-DJ0YcbDa.js";import"./InstructorQuestionDetailPanel-hMqk32eZ.js";import"./chevron-right-COMVHI1Q.js";import"./check-CYUNGfQE.js";import"./arrow-up-C6_crwWB.js";import"./chevron-left-CkD3LgU0.js";import"./thumbs-up-Br3K7vfl.js";import"./copy-DYv7OeWE.js";import"./editable-chat-list-DIPYWGmh.js";import"./dropdown-menu-HixCCJCH.js";import"./search-B35cVT7G.js";import"./index-hNU1DSyb.js";import"./circle-alert-wLQ8kWq0.js";import"./badge-Dc6QlFVH.js";import"./trash-2-yqQ0htiZ.js";var K="Tabs",[dt]=ze(K,[le]),de=le(),[pt,X]=dt(K),pe=i.forwardRef((e,n)=>{const{__scopeTabs:a,value:o,onValueChange:s,defaultValue:r,orientation:l="horizontal",dir:d,activationMode:c="automatic",...g}=e,p=He(d),[m,y]=$e({prop:o,onChange:s,defaultProp:r??"",caller:K});return t.jsx(pt,{scope:a,baseId:Ge(),value:m,onValueChange:y,orientation:l,dir:p,activationMode:c,children:t.jsx(U.div,{dir:p,"data-orientation":l,...g,ref:n})})});pe.displayName=K;var me="TabsList",ge=i.forwardRef((e,n)=>{const{__scopeTabs:a,loop:o=!0,...s}=e,r=X(me,a),l=de(a);return t.jsx(Ue,{asChild:!0,...l,orientation:r.orientation,dir:r.dir,loop:o,children:t.jsx(U.div,{role:"tablist","aria-orientation":r.orientation,...s,ref:n})})});ge.displayName=me;var he="TabsTrigger",be=i.forwardRef((e,n)=>{const{__scopeTabs:a,value:o,disabled:s=!1,...r}=e,l=X(he,a),d=de(a),c=fe(l.baseId,o),g=ve(l.baseId,o),p=o===l.value;return t.jsx(Ke,{asChild:!0,...d,focusable:!s,active:p,children:t.jsx(U.button,{type:"button",role:"tab","aria-selected":p,"aria-controls":g,"data-state":p?"active":"inactive","data-disabled":s?"":void 0,disabled:s,id:c,...r,ref:n,onMouseDown:J(e.onMouseDown,m=>{!s&&m.button===0&&m.ctrlKey===!1?l.onValueChange(o):m.preventDefault()}),onKeyDown:J(e.onKeyDown,m=>{[" ","Enter"].includes(m.key)&&l.onValueChange(o)}),onFocus:J(e.onFocus,()=>{const m=l.activationMode!=="manual";!p&&!s&&m&&l.onValueChange(o)})})})});be.displayName=he;var ye="TabsContent",xe=i.forwardRef((e,n)=>{const{__scopeTabs:a,value:o,forceMount:s,children:r,...l}=e,d=X(ye,a),c=fe(d.baseId,o),g=ve(d.baseId,o),p=o===d.value,m=i.useRef(p);return i.useEffect(()=>{const y=requestAnimationFrame(()=>m.current=!1);return()=>cancelAnimationFrame(y)},[]),t.jsx(Qe,{present:s||p,children:({present:y})=>t.jsx(U.div,{"data-state":p?"active":"inactive","data-orientation":d.orientation,role:"tabpanel","aria-labelledby":c,hidden:!y,id:g,tabIndex:0,...l,ref:n,style:{...e.style,animationDuration:m.current?"0s":void 0},children:y&&r})})});xe.displayName=ye;function fe(e,n){return`${e}-trigger-${n}`}function ve(e,n){return`${e}-content-${n}`}var mt=pe,gt=ge,ht=be,bt=xe;function yt({...e}){return t.jsx(mt,{"data-slot":"tabs",...e})}function xt({className:e,...n}){return t.jsx(gt,{"data-slot":"tabs-list",className:Y("inline-flex h-9 w-fit items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground",e),...n})}function ae({className:e,...n}){return t.jsx(ht,{"data-slot":"tabs-trigger",className:Y("inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-sm font-medium transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm",e),...n})}function oe({className:e,...n}){return t.jsx(bt,{"data-slot":"tabs-content",className:Y("mt-2 flex-1",e),...n})}function ft({currentPage:e,totalPages:n,className:a}){return t.jsx("span",{className:ot("text-xs tabular-nums text-secondary-foreground",a),children:t.jsxs("bdi",{dir:"ltr",children:[e," / ",n]})})}const se=()=>{},we=({allChats:e=[],onNewChat:n})=>e.length>0||n!=null;function Ce({onNewChat:e,allChats:n=[],onChatClick:a,onRenameChat:o}){const s=O(),[r,l]=i.useState(!1),d=i.useRef(!1);return we({allChats:n,onNewChat:e})?t.jsxs("span",{className:"inline-flex items-center rounded-full border border-border glass px-1",children:[n.length>0&&t.jsxs(et,{open:r,onOpenChange:c=>{!c&&d.current||l(c)},children:[t.jsx(tt,{className:"p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target","aria-label":s("material_chat_history"),children:t.jsx(Xe,{className:"size-4"})}),t.jsx(nt,{align:"start",className:"max-h-80 w-72 overflow-y-auto p-2",children:t.jsx(ue,{heading:s("material_chat_history"),chats:n,onChatClick:c=>{l(!1),a?.(c)},onRenameChat:o,onEditingChange:c=>{d.current=c}})})]}),e&&t.jsx("button",{onClick:e,className:"p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target","aria-label":s("material_chat_new"),children:t.jsx(rt,{className:"size-4"})})]}):null}function Se({label:e,onClose:n}){return t.jsx("button",{onClick:n,className:"inline-flex rounded-full border border-border glass p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target","aria-label":e,children:t.jsx(Ye,{className:"size-4 rtl:-scale-x-100"})})}function Be({onNewChat:e,onClose:n,chats:a=[],allChats:o=[],onChatClick:s,onRenameChat:r,hideHeader:l=!1,inputValue:d="",onInputChange:c=se,onSubmit:g=se,messages:p=[],placeholder:m,instructorQuestionDetail:y,...S}){const b=O(),f=m??b("material_chat_placeholder"),x=a.length>0?t.jsx(ue,{className:"w-full max-w-2xl px-2",heading:b("material_chat_recent_heading"),chats:a,onChatClick:s,onRenameChat:r}):void 0;return t.jsxs(Je,{className:"min-h-0 [@media(width>=1024px)]:[&_[data-slot=chat-message-bubble]]:text-sm [@media(width>=1024px)]:[&_[data-slot=chat-message-bubble]]:leading-normal",children:[!l&&t.jsxs(ce,{children:[t.jsx(Ce,{onNewChat:e,allChats:o,onChatClick:s,onRenameChat:r}),n&&t.jsx(Se,{label:b("material_chat_close"),onClose:n})]}),t.jsx("div",{className:"min-h-0 flex-1 [&_[data-slot=chat-screen-footer]]:pb-4",children:t.jsx(at,{...S,messages:p,inputValue:d,onInputChange:c,onSubmit:g,placeholder:f,emptyPrompt:b("material_chat_empty"),emptyStateFooter:x,instructorQuestionDetail:y&&{...y,forceOverlay:!0}})})]})}const vt=e=>e==="chat"||e==="annotations",re="rounded-full px-4";function wt({annotationsPanel:e,tab:n,onTabChange:a,onClose:o,...s}){const r=O();return t.jsxs(yt,{value:n,onValueChange:l=>{vt(l)&&a(l)},className:"flex h-full w-full flex-col",children:[t.jsxs("div",{className:"flex items-center gap-2 px-4 pt-3",children:[t.jsx("div",{className:"flex-1"}),t.jsxs(xt,{"aria-label":r("material_side_panel_tabs_aria"),className:"tap-target-y grid grid-cols-2 items-stretch rounded-full max-lg:h-auto",children:[t.jsx(ae,{value:"chat",className:re,children:r("material_side_panel_tab_chat")}),t.jsx(ae,{value:"annotations",className:re,children:r("material_side_panel_tab_annotations")})]}),t.jsx("div",{className:"flex flex-1 justify-end",children:t.jsx(Se,{label:r("nav_panel_close"),onClose:o})})]}),t.jsxs(oe,{value:"chat",forceMount:!0,hidden:n!=="chat",className:"mt-0 flex min-h-0 flex-col",children:[we(s)&&t.jsx(ce,{className:"justify-end",children:t.jsx(Ce,{onNewChat:s.onNewChat,allChats:s.allChats,onChatClick:s.onChatClick,onRenameChat:s.onRenameChat})}),t.jsx(Be,{...s,hideHeader:!0})]}),t.jsx(oe,{value:"annotations",forceMount:!0,hidden:n!=="annotations",className:"mt-0 flex min-h-0 flex-col",children:e})]})}function v({children:e,onClose:n,closePendingMessage:a,currentPage:o,totalPages:s,onDownload:r,headerActions:l,headerStandaloneActions:d,chatPanelOpen:c=!1,onToggleChatPanel:g,onNewChat:p,chats:m,allChats:y,onChatClick:S,onRenameChat:b,annotationsPanel:f,onAnnotationsTabOpen:x,...B}){const ke=O(),[Ne,Oe]=i.useState(c),[Ie,Ee]=i.useState("chat"),Z=()=>{g?g():Oe(L=>!L)},Le=l??(o!=null&&s!=null?t.jsxs(t.Fragment,{children:[t.jsx(ft,{currentPage:o,totalPages:s}),r&&t.jsx("button",{onClick:r,className:"p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target","aria-label":ke("material_download_aria"),children:t.jsx(st,{className:"size-4"})})]}):void 0),te={...B,onNewChat:p,chats:m,allChats:y,onChatClick:S,onRenameChat:b},De=f||x?t.jsx(wt,{...te,annotationsPanel:f,tab:Ie,onTabChange:L=>{Ee(L),L==="annotations"&&x?.()},onClose:Z}):t.jsx(Be,{...te,onClose:Z});return t.jsx(Ze,{onClose:n,closePendingMessage:a,headerActions:Le,headerStandaloneActions:d,sidePanel:De,sidePanelOpen:g?c:Ne,onToggleSidePanel:Z,children:e})}const Ct={getItem:e=>{try{return window.localStorage.getItem(e)}catch{return null}},setItem:(e,n)=>{try{window.localStorage.setItem(e,n)}catch{return}},removeItem:e=>{try{window.localStorage.removeItem(e)}catch{return}}};Me()(lt(e=>({sortOrder:"newest",setSortOrder:n=>e({sortOrder:n})}),{name:"quri-note-sort-order",storage:ct(()=>Ct),merge:(e,n)=>{const a=e?.sortOrder;return{...n,sortOrder:a==="page"?"page":n.sortOrder}}}));const{expect:u,userEvent:h,waitFor:St,within:w}=__STORYBOOK_MODULE_TEST__,Jn={title:"Screens/MaterialScreen",component:v,tags:["autodocs"],parameters:{layout:"fullscreen"}},I=[{id:"1",role:"user",content:"この教材の Attention 機構について質問があります"},{id:"2",role:"assistant",content:`はい、Attention機構についてお答えします。

Attentionは入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。

## ポイント

- **Query**: 何を探しているか
- **Key**: 何が提供できるか
- **Value**: 実際に渡す情報

何について詳しく知りたいですか？`}],ee={onFeedback:()=>{}};function C(){return t.jsx("div",{className:"flex h-full items-center justify-center text-muted-foreground",children:t.jsxs("div",{className:"text-center",children:[t.jsx("div",{className:"mb-2 text-4xl",children:"📄"}),t.jsx("p",{children:"PDF ビューア領域"}),t.jsx("p",{className:"mt-1 text-xs",children:"attention_mechanism.pdf"})]})})}function Re(){const[e,n]=i.useState(!0),[a,o]=i.useState(""),[s,r]=i.useState(3);return t.jsx(v,{title:"第3回: ニューラルネットワーク入門 / attention_mechanism.pdf",onClose:()=>{},currentPage:s,totalPages:12,onPrevPage:()=>r(l=>Math.max(1,l-1)),onNextPage:()=>r(l=>Math.min(12,l+1)),onDownload:()=>{},chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:I,inputValue:a,onInputChange:o,onSubmit:()=>o(""),...ee,suggestions:["この図を解説して","この数式の意味は？","要約して"],onNewChat:()=>{},chats:[{id:"1",title:"Transformerの仕組みについて"},{id:"2",title:"Attentionの計算方法"}],allChats:[{id:"1",title:"Transformerの仕組みについて"},{id:"2",title:"Attentionの計算方法"},{id:"3",title:"Self-Attentionの直感的理解"},{id:"4",title:"Multi-Head Attentionとは"}],children:t.jsx(C,{})})}const D={render:()=>t.jsx(Re,{})};function Bt(){const[e,n]=i.useState(!1),[a,o]=i.useState("");return t.jsx(v,{title:"第3回: ニューラルネットワーク入門 / attention_mechanism.pdf",onClose:()=>{},currentPage:1,totalPages:12,onPrevPage:()=>{},onNextPage:()=>{},chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:[],inputValue:a,onInputChange:o,onSubmit:()=>o(""),suggestions:["この図を解説して","この数式の意味は？"],children:t.jsx(C,{})})}const H={render:()=>t.jsx(Bt,{})};function Rt(){const[e,n]=i.useState(!0),[a,o]=i.useState("");return t.jsx(v,{title:"第2回: Transformer アーキテクチャ / lecture_slides.pdf",onClose:()=>{},currentPage:1,totalPages:42,onPrevPage:()=>{},onNextPage:()=>{},chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:[],inputValue:a,onInputChange:o,onSubmit:()=>o(""),suggestions:["この講義を要約して","重要なポイントは？","演習問題を出して"],onNewChat:()=>{},chats:[{id:"1",title:"Transformerの仕組みについて"},{id:"2",title:"Attentionの計算方法"}],allChats:[{id:"1",title:"Transformerの仕組みについて"},{id:"2",title:"Attentionの計算方法"},{id:"3",title:"Self-Attentionの直感的理解"},{id:"4",title:"Multi-Head Attentionとは"}],children:t.jsx(C,{})})}const M={render:()=>t.jsx(Rt,{})};function jt(){const[e,n]=i.useState(!0),[a,o]=i.useState("");return t.jsx(v,{title:"第3回: ニューラルネットワーク入門 / attention_mechanism.pdf",onClose:()=>{},currentPage:5,totalPages:12,chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:I.slice(0,1),isLoading:!0,inputValue:a,onInputChange:o,onSubmit:()=>o(""),children:t.jsx(C,{})})}const W={render:()=>t.jsx(jt,{})};function Pt(){const[e,n]=i.useState(!0),[a,o]=i.useState("");return t.jsx(v,{title:"第3回: ニューラルネットワーク入門 / attention_mechanism.pdf",onClose:()=>{},currentPage:3,totalPages:12,chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:I,error:"メッセージの送信に失敗しました。もう一度お試しください。",inputValue:a,onInputChange:o,onSubmit:()=>o(""),...ee,children:t.jsx(C,{})})}const V={render:()=>t.jsx(Pt,{})};function Tt(){const[e,n]=i.useState(!0),[a,o]=i.useState("");return t.jsx(v,{title:"Attention Is All You Need",onClose:()=>{},chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:[],inputValue:a,onInputChange:o,onSubmit:()=>o(""),children:t.jsx("div",{className:"flex h-full items-center justify-center text-muted-foreground",children:t.jsx("p",{children:"外部コンテンツ埋め込み領域"})})})}const F={render:()=>t.jsx(Tt,{})},z="https://colab.research.google.com/drive/1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU",je="https://drive.google.com/drive/my-drive";function Pe(){return t.jsx("div",{className:"flex h-full items-center justify-center text-muted-foreground",children:t.jsxs("div",{className:"text-center",children:[t.jsx("div",{className:"mb-2 text-4xl",children:"📓"}),t.jsx("p",{children:"ノートブックビューア領域"}),t.jsx("p",{className:"mt-1 text-xs",children:"第3回演習_Transformer実装.ipynb"})]})})}function ie({href:e,label:n,icon:a}){return t.jsxs(Ve,{children:[t.jsx(Fe,{asChild:!0,children:t.jsx("a",{href:e,target:"_blank",rel:"noopener noreferrer","aria-label":n,className:"p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target",children:a})}),t.jsx(qe,{children:n})]})}function Te({colabOpened:e}){const[n,a]=i.useState(!1),[o,s]=i.useState("");return t.jsx(v,{onClose:()=>{},headerActions:e?t.jsxs(t.Fragment,{children:[t.jsx(ie,{href:z,label:"Colab で開く",icon:t.jsx(ne,{className:"size-4"})}),t.jsx(ie,{href:je,label:"マイドライブを開く",icon:t.jsx(ut,{className:"size-4"})})]}):void 0,headerStandaloneActions:e?void 0:t.jsx(We,{variant:"outline",size:"sm",asChild:!0,children:t.jsxs("a",{href:z,target:"_blank",rel:"noopener noreferrer",children:[t.jsx(ne,{className:"size-4"}),"Colab で開く"]})}),chatPanelOpen:n,onToggleChatPanel:()=>a(!n),messages:[],inputValue:o,onInputChange:s,onSubmit:()=>s(""),children:t.jsx(Pe,{})})}const R={render:()=>t.jsx(Te,{colabOpened:!1}),play:async({canvas:e})=>{const n=e.getByRole("link",{name:"Colab で開く"});await u(n).toHaveAttribute("href",z),await u(n).toHaveAttribute("target","_blank")}},j={render:()=>t.jsx(Te,{colabOpened:!0}),play:async({canvas:e})=>{const n=e.getByRole("link",{name:"Colab で開く"});await u(n).toHaveAttribute("href",z);const a=e.getByRole("link",{name:"マイドライブを開く"});await u(a).toHaveAttribute("href",je),await u(a).toHaveAttribute("target","_blank"),await h.hover(a),await u(await w(document.body).findByRole("tooltip")).toHaveTextContent("マイドライブを開く")}},P={globals:{viewport:{value:"iphoneSE"}},render:()=>t.jsx(Re,{})};function Ae({saveFails:e=!1}){const[n,a]=i.useState(!0),[o,s]=i.useState(""),[r,l]=i.useState([{id:"1",title:"Transformerの仕組みについて"},{id:"2",title:"Attentionの計算方法"}]);return t.jsx(v,{onClose:()=>{},currentPage:1,totalPages:42,chatPanelOpen:n,onToggleChatPanel:()=>a(!n),messages:[{id:"rename-user",role:"user",content:"この教材の要点を教えて"}],inputValue:o,onInputChange:s,onSubmit:()=>s(""),onNewChat:()=>{},chats:r,allChats:r,onRenameChat:async(d,c)=>{if(e)throw new Error("rename failed");l(g=>g.map(p=>p.id===d.id?{...p,title:c}:p))},children:t.jsx(C,{})})}const _e=[{id:"1",role:"user",content:"この教材の Attention 機構について質問があります"},{id:"2",role:"assistant",content:"Attention は入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。",feedback:"good",citations:[{title:"attention_mechanism.pdf",excerpt:"Attention(Q, K, V) = softmax(QK^T / √d_k)V",materialId:"mat-1",documentType:"file",pageNumber:7}]},{id:"instructor-question-sent-iq-1",role:"instructor_question_status",content:"",instructorQuestionStatus:"sent",instructorQuestionId:"iq-1"}];function At(){const[e,n]=i.useState(!0),[a,o]=i.useState(""),[s,r]=i.useState("good"),[l,d]=i.useState(null);return t.jsx(v,{onClose:()=>{},currentPage:7,totalPages:12,chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:_e.map(c=>c.id==="2"?{...c,feedback:s}:c),inputValue:a,onInputChange:o,onSubmit:()=>o(""),onFeedback:(c,g)=>r(g),onCitationClick:()=>{},instructorQuestion:{canAskInstructor:!0,scopeLabel:"第3回: ニューラルネットワーク入門",openForMessageId:l,onOpenChange:(c,g)=>d(g?c:null),onSubmit:()=>d(null)},instructorQuestionDetail:{open:!1,onOpenChange:()=>{},detail:null,onOpen:()=>{}},children:t.jsx(C,{})})}const q={render:()=>t.jsx(Ae,{}),play:async({canvas:e})=>{await h.click(e.getByRole("button",{name:"チャット履歴"}));const n=w(document.body),o=n.getByRole("button",{name:"Transformerの仕組みについて"}).closest(".group")?.getBoundingClientRect().height;await u(o).toBeGreaterThan(0),await h.click(n.getAllByRole("button",{name:/その他の操作/})[0]),await h.click(n.getByRole("menuitem",{name:"名前を変更"}));const s=n.getByRole("textbox",{name:/の名前を変更$/});await u(s.closest(".group")?.getBoundingClientRect().height).toBe(o),await u(s).toHaveStyle({boxShadow:"none"}),await u(s).toHaveClass("selection:bg-muted-foreground/25","selection:text-foreground"),await h.clear(s),await h.type(s,"Attentionの復習{enter}");const r=n.getByRole("button",{name:"Attentionの復習"});await St(()=>u(r).toHaveFocus()),await u(r).toHaveStyle({outlineStyle:"none",textDecorationLine:"none"})}},$={render:()=>t.jsx(Ae,{saveFails:!0}),play:async({canvas:e})=>{const n=w(document.body);await h.click(e.getByRole("button",{name:"チャット履歴"})),await h.click(n.getAllByRole("button",{name:/その他の操作/})[0]),await h.click(n.getByRole("menuitem",{name:"名前を変更"}));const a=n.getByRole("textbox",{name:/の名前を変更$/});await h.clear(a),await h.type(a,"保存に失敗する名前{enter}");const o=await n.findByRole("dialog",{name:"操作を完了できませんでした"});await h.click(w(o).getByRole("button",{name:"閉じる"})),await u(n.getByRole("textbox",{name:/の名前を変更$/})).toHaveValue("保存に失敗する名前")}},G={render:()=>t.jsx(At,{}),play:async({canvas:e})=>{const n=e.getByRole("button",{name:"Bad"});await h.click(n),await u(n).toHaveAttribute("aria-pressed","true"),await h.click(e.getByRole("button",{name:"講師にも質問する"})),await u(w(document.body).getByText("講師に質問する")).toBeVisible()}};function _t(){const[e,n]=i.useState(!0),[a,o]=i.useState(!0),[s,r]=i.useState("");return t.jsx(v,{onClose:()=>{},currentPage:7,totalPages:12,chatPanelOpen:e,onToggleChatPanel:()=>n(!e),messages:_e,inputValue:s,onInputChange:r,onSubmit:()=>r(""),instructorQuestionDetail:{open:a,onOpenChange:o,onOpen:()=>o(!0),detail:{id:"iq-1",status:"answered",scopeLabel:"第3回: ニューラルネットワーク入門",question:"Attention の計算量が系列長の 2 乗になる理由が分かりません。",answer:"すべての要素同士の関連度を計算するため、系列長 n に対して n × n の組み合わせが必要になります。"}},children:t.jsx(C,{})})}const Q={render:()=>t.jsx(_t,{}),play:async()=>{const e=w(document.body),n=e.getByRole("dialog",{name:"講師への質問"});await u(w(n).getByText("講師からの回答")).toBeVisible(),await h.click(w(n).getByRole("button",{name:"閉じる"})),await u(e.queryByRole("dialog",{name:"講師への質問"})).not.toBeInTheDocument()}},kt=[{id:"note-attention",body:`Attention のスコアは Q と K の内積。
√d_k で割るのは、内積の分散を抑えるため。`,page:{documentId:"doc-ja",pageNumber:12},createdAt:"2026-11-26T09:00:00Z",saveStatus:"idle"},{id:"note-exam",body:"この章は試験に出そう。あとで読み返す。",page:{documentId:"doc-ja",pageNumber:3},createdAt:"2026-11-24T09:00:00Z",saveStatus:"idle"}],Nt=[{id:"note-lr",body:"学習率を 0.001 に下げたら収束した。",page:null,createdAt:"2026-11-26T09:00:00Z",saveStatus:"idle"}];function E({notebook:e=!1,messages:n=I,closePending:a=!1}){const o=O(),[s,r]=i.useState(!0),[l,d]=i.useState(""),[c,g]=i.useState(3),[p,m]=i.useState(e?Nt:kt),[y,S]=i.useState("newest");return t.jsx(v,{onClose:()=>{},closePendingMessage:a?o("material_close_saving_annotations"):void 0,currentPage:e?void 0:c,totalPages:e?void 0:12,chatPanelOpen:s,onToggleChatPanel:()=>r(!s),messages:n,inputValue:l,onInputChange:d,onSubmit:()=>d(""),...ee,onNewChat:()=>{},allChats:[{id:"1",title:"Transformerの仕組みについて"}],annotationsPanel:t.jsx(it,{viewer:e?{kind:"notebook"}:{kind:"pdf",documentId:"doc-ja",pageCount:12},notes:p,sortOrder:y,onSortOrderChange:S,onCreateNote:()=>{const b=crypto.randomUUID(),f={id:b,body:"",page:e?null:{documentId:"doc-ja",pageNumber:c},createdAt:new Date().toISOString(),saveStatus:"idle"};return m(x=>[f,...x]),b},onNoteChange:(b,f)=>m(x=>x.map(B=>B.id===b?{...B,body:f}:B)),onNoteBlur:b=>m(f=>f.filter(x=>x.id!==b||x.body.trim())),onNoteDelete:b=>m(f=>f.filter(x=>x.id!==b)),onPageJump:g}),children:e?t.jsx(Pe,{}):t.jsx(C,{})})}const T={render:()=>t.jsx(E,{}),play:async({canvas:e})=>{await h.click(e.getByRole("tab",{name:"メモ"})),await u(e.queryByRole("button",{name:"新規チャット"})).not.toBeInTheDocument()}},A={globals:{viewport:{value:"iphoneSE"}},render:()=>t.jsx(E,{}),play:async()=>{const e=w(document.body);await h.click(await e.findByRole("tab",{name:"メモ"})),await u(e.getByRole("button",{name:"付箋を作成"})).toBeVisible();const n=e.getByRole("tablist",{name:"パネルの切り替え"}),a=n.getBoundingClientRect(),o=e.getByRole("button",{name:"パネルを閉じる"}).getBoundingClientRect(),s=n.parentElement.getBoundingClientRect();await u(a.right).toBeLessThanOrEqual(o.left),await u(Math.abs(a.left+a.right-(s.left+s.right))).toBeLessThan(2);const[r,l]=w(n).getAllByRole("tab").map(d=>d.getBoundingClientRect().width);await u(Math.abs(r-l)).toBeLessThan(1)}},_={render:()=>t.jsx(E,{messages:Array.from({length:8},(e,n)=>I.map(a=>({...a,id:`${a.id}-${n}`}))).flat()}),play:async({canvas:e})=>{await h.click(e.getByRole("tab",{name:"チャット"}));const n=e.getByRole("tabpanel",{name:"チャット"}),a=w(n).getByRole("textbox");await u(a.getBoundingClientRect().bottom).toBeLessThanOrEqual(n.getBoundingClientRect().bottom)}},k={render:()=>t.jsx(E,{notebook:!0}),play:async({canvas:e})=>{await h.click(e.getByRole("tab",{name:"メモ"})),await u(e.getByRole("button",{name:"付箋を作成"})).toBeVisible(),await u(e.queryByRole("button",{name:/並び順/})).not.toBeInTheDocument()}},N={render:()=>t.jsx(E,{closePending:!0}),play:async({canvas:e})=>{await u(e.getByRole("button",{name:"閉じる"})).toBeDisabled(),await u(e.getByText("メモを保存しています…")).toBeVisible()}};D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  render: () => <WithChatPanelStory />
}`,...D.parameters?.docs?.source}}};H.parameters={...H.parameters,docs:{...H.parameters?.docs,source:{originalSource:`{
  render: () => <PanelClosedStory />
}`,...H.parameters?.docs?.source}}};M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  render: () => <EmptyChatStory />
}`,...M.parameters?.docs?.source}}};W.parameters={...W.parameters,docs:{...W.parameters?.docs,source:{originalSource:`{
  render: () => <LoadingStory />
}`,...W.parameters?.docs?.source}}};V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`{
  render: () => <WithErrorStory />
}`,...V.parameters?.docs?.source}}};F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  render: () => <NoPaginationStory />
}`,...F.parameters?.docs?.source}}};R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  render: () => <NotebookWithColabStory colabOpened={false} />,
  play: async ({
    canvas
  }) => {
    const colabLink = canvas.getByRole('link', {
      name: 'Colab で開く'
    });
    await expect(colabLink).toHaveAttribute('href', COLAB_URL);
    await expect(colabLink).toHaveAttribute('target', '_blank');
  }
}`,...R.parameters?.docs?.source},description:{story:"導線が「Colab で開く」1 つの間は、ペイン開閉のピルの左にラベル付きボタンで置いて何ができるか示す",...R.parameters?.docs?.description}}};j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  render: () => <NotebookWithColabStory colabOpened={true} />,
  play: async ({
    canvas
  }) => {
    const colabLink = canvas.getByRole('link', {
      name: 'Colab で開く'
    });
    await expect(colabLink).toHaveAttribute('href', COLAB_URL);
    const googleDriveLink = canvas.getByRole('link', {
      name: 'マイドライブを開く'
    });
    await expect(googleDriveLink).toHaveAttribute('href', GOOGLE_DRIVE_URL);
    await expect(googleDriveLink).toHaveAttribute('target', '_blank');
    await userEvent.hover(googleDriveLink);
    // tooltip は portal で描画されるため document.body から探す
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent('マイドライブを開く');
  }
}`,...j.parameters?.docs?.source},description:{story:"一度 Colab を開くと「マイドライブを開く」が加わり、ヘッダーが混まないようどちらもアイコン + tooltip にする",...j.parameters?.docs?.description}}};P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  // iOS 固有の dvh・safe-area・仮想キーボードは Chromium で再現しないため、実挙動は iOS Simulator で確かめる
  globals: {
    viewport: {
      value: 'iphoneSE'
    }
  },
  render: () => <WithChatPanelStory />
}`,...P.parameters?.docs?.source},description:{story:"モバイル幅（iPhone SE）ではチャットパネルが全高の overlay として教材に重なる",...P.parameters?.docs?.description}}};q.parameters={...q.parameters,docs:{...q.parameters?.docs,source:{originalSource:`{
  render: () => <RenameChatStory />,
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getByRole('button', {
      name: 'チャット履歴'
    }));
    const page = within(document.body);
    const initialRow = page.getByRole('button', {
      name: 'Transformerの仕組みについて'
    }).closest('.group');
    const initialRowHeight = initialRow?.getBoundingClientRect().height;
    await expect(initialRowHeight).toBeGreaterThan(0);
    await userEvent.click(page.getAllByRole('button', {
      name: /その他の操作/
    })[0]);
    await userEvent.click(page.getByRole('menuitem', {
      name: '名前を変更'
    }));
    const input = page.getByRole('textbox', {
      name: /の名前を変更$/
    });
    await expect(input.closest('.group')?.getBoundingClientRect().height).toBe(initialRowHeight);
    await expect(input).toHaveStyle({
      boxShadow: 'none'
    });
    await expect(input).toHaveClass('selection:bg-muted-foreground/25', 'selection:text-foreground');
    await userEvent.clear(input);
    await userEvent.type(input, 'Attentionの復習{enter}');
    const titleButton = page.getByRole('button', {
      name: 'Attentionの復習'
    });
    await waitFor(() => expect(titleButton).toHaveFocus());
    await expect(titleButton).toHaveStyle({
      outlineStyle: 'none',
      textDecorationLine: 'none'
    });
  }
}`,...q.parameters?.docs?.source}}};$.parameters={...$.parameters,docs:{...$.parameters?.docs,source:{originalSource:`{
  render: () => <RenameChatStory saveFails />,
  play: async ({
    canvas
  }) => {
    const page = within(document.body);
    await userEvent.click(canvas.getByRole('button', {
      name: 'チャット履歴'
    }));
    await userEvent.click(page.getAllByRole('button', {
      name: /その他の操作/
    })[0]);
    await userEvent.click(page.getByRole('menuitem', {
      name: '名前を変更'
    }));
    const input = page.getByRole('textbox', {
      name: /の名前を変更$/
    });
    await userEvent.clear(input);
    await userEvent.type(input, '保存に失敗する名前{enter}');
    const dialog = await page.findByRole('dialog', {
      name: '操作を完了できませんでした'
    });
    await userEvent.click(within(dialog).getByRole('button', {
      name: '閉じる'
    }));
    await expect(page.getByRole('textbox', {
      name: /の名前を変更$/
    })).toHaveValue('保存に失敗する名前');
  }
}`,...$.parameters?.docs?.source}}};G.parameters={...G.parameters,docs:{...G.parameters?.docs,source:{originalSource:`{
  render: () => <WithMessageActionsStory />,
  play: async ({
    canvas
  }) => {
    const badButton = canvas.getByRole('button', {
      name: 'Bad'
    });
    await userEvent.click(badButton);
    await expect(badButton).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(canvas.getByRole('button', {
      name: '講師にも質問する'
    }));
    await expect(within(document.body).getByText('講師に質問する')).toBeVisible();
  }
}`,...G.parameters?.docs?.source}}};Q.parameters={...Q.parameters,docs:{...Q.parameters?.docs,source:{originalSource:`{
  render: () => <InstructorQuestionDetailStory />,
  play: async () => {
    const body = within(document.body);
    const dialog = body.getByRole('dialog', {
      name: '講師への質問'
    });
    await expect(within(dialog).getByText('講師からの回答')).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', {
      name: '閉じる'
    }));
    await expect(body.queryByRole('dialog', {
      name: '講師への質問'
    })).not.toBeInTheDocument();
  }
}`,...Q.parameters?.docs?.source}}};T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  render: () => <WithAnnotationsStory />,
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getByRole('tab', {
      name: 'メモ'
    }));
    await expect(canvas.queryByRole('button', {
      name: '新規チャット'
    })).not.toBeInTheDocument();
  }
}`,...T.parameters?.docs?.source},description:{story:"サイドパネルの上端でチャットとメモを切り替える。切り替えても入力は残る。チャット履歴と新規チャットのボタンは、チャットの表示中だけ出る",...T.parameters?.docs?.description}}};A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  globals: {
    viewport: {
      value: 'iphoneSE'
    }
  },
  render: () => <WithAnnotationsStory />,
  play: async () => {
    // overlay は body 直下に portal されるため body から探す
    const body = within(document.body);
    await userEvent.click(await body.findByRole('tab', {
      name: 'メモ'
    }));
    await expect(body.getByRole('button', {
      name: '付箋を作成'
    })).toBeVisible();
    const tablist = body.getByRole('tablist', {
      name: 'パネルの切り替え'
    });
    const tabs = tablist.getBoundingClientRect();
    const close = body.getByRole('button', {
      name: 'パネルを閉じる'
    }).getBoundingClientRect();
    const row = tablist.parentElement!.getBoundingClientRect();
    await expect(tabs.right).toBeLessThanOrEqual(close.left);
    await expect(Math.abs(tabs.left + tabs.right - (row.left + row.right))).toBeLessThan(2);
    const [chatTab, annotationsTab] = within(tablist).getAllByRole('tab').map(tab => tab.getBoundingClientRect().width);
    await expect(Math.abs(chatTab - annotationsTab)).toBeLessThan(1);
  }
}`,...A.parameters?.docs?.source},description:{story:"モバイル幅（1024px 未満）では、チャットと同じく、教材に重なるオーバーレイの中でメモに切り替える。2 つのタブは同じ幅にそろえる",...A.parameters?.docs?.description}}};_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  render: () => <WithAnnotationsStory messages={Array.from({
    length: 8
  }, (_, i) => mockMessages.map(m => ({
    ...m,
    id: \`\${m.id}-\${i}\`
  }))).flat()} />,
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getByRole('tab', {
      name: 'チャット'
    }));
    const panel = canvas.getByRole('tabpanel', {
      name: 'チャット'
    });
    const input = within(panel).getByRole('textbox');
    await expect(input.getBoundingClientRect().bottom).toBeLessThanOrEqual(panel.getBoundingClientRect().bottom);
  }
}`,..._.parameters?.docs?.source},description:{story:"会話が長くても、「チャット」タブの入力欄がパネルの下端からはみ出さない",..._.parameters?.docs?.description}}};k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  render: () => <WithAnnotationsStory notebook />,
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getByRole('tab', {
      name: 'メモ'
    }));
    await expect(canvas.getByRole('button', {
      name: '付箋を作成'
    })).toBeVisible();
    await expect(canvas.queryByRole('button', {
      name: /並び順/
    })).not.toBeInTheDocument();
  }
}`,...k.parameters?.docs?.source},description:{story:"Notebook の教材にはページがないため並び順のプルダウンを表示せず、タブのすぐ下に「付箋を作成」ボタンを置く",...k.parameters?.docs?.description}}};N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
  render: () => <WithAnnotationsStory closePending />,
  play: async ({
    canvas
  }) => {
    await expect(canvas.getByRole('button', {
      name: '閉じる'
    })).toBeDisabled();
    await expect(canvas.getByText('メモを保存しています…')).toBeVisible();
  }
}`,...N.parameters?.docs?.source},description:{story:"教材を閉じる前に付箋を保存している間、閉じるボタンの隣に保存中であることを表示する",...N.parameters?.docs?.description}}};const Yn=["WithChatPanel","PanelClosed","EmptyChat","Loading","WithError","NoPagination","NotebookWithColabAction","NotebookWithGoogleDriveLink","Mobile","RenameChat","RenameChatSaveFailure","WithMessageActions","WithInstructorQuestionDetail","WithAnnotations","WithAnnotationsMobile","WithAnnotationsLongChat","WithAnnotationsNotebook","ClosingWhileSavingAnnotations"];export{N as ClosingWhileSavingAnnotations,M as EmptyChat,W as Loading,P as Mobile,F as NoPagination,R as NotebookWithColabAction,j as NotebookWithGoogleDriveLink,H as PanelClosed,q as RenameChat,$ as RenameChatSaveFailure,T as WithAnnotations,_ as WithAnnotationsLongChat,A as WithAnnotationsMobile,k as WithAnnotationsNotebook,D as WithChatPanel,V as WithError,Q as WithInstructorQuestionDetail,G as WithMessageActions,Yn as __namedExportsOrder,Jn as default};
