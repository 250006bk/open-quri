import{j as e,r as q,u as ie,m as ce}from"./iframe-xfno1bAX.js";import{B as m}from"./button-B2rGFe_P.js";import{D as M,a as F,b as I,c as O,f as G,d as H}from"./dialog-DzFMnVxH.js";import{I as U}from"./ImmersiveLayout-DUgYxoRe.js";import{u as h,a as j}from"./messages-B0j0kEfs.js";import{g as $}from"./content-locale-C40Yjg_x.js";import{I as le}from"./info-Cff6Slm7.js";import{B as ue}from"./quizStore-aitb1H4P.js";import{c as K}from"./utils-XXeCU7TR.js";import{R as de}from"./index-QTrI3xGD.js";import{C as me}from"./clock-Bd4XqMiv.js";import{Q as pe}from"./quiz-result-screen-K0ODRu6q.js";import{a as _e,Q as xe}from"./quiz-error-screen-BYsR2Sk-.js";import{B as fe}from"./button-kK-ZwjIn.js";import{C as ge}from"./circle-alert-wLQ8kWq0.js";import{R as he}from"./rotate-ccw-DQB4TFNP.js";import"./preload-helper-PPVm8Dsz.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./utils-DFkqoX9a.js";import"./x-BiS0nRQm.js";import"./createLucideIcon-Ct492c1d.js";import"./overlay-panel-ZX-QeakJ.js";import"./useMediaQuery-Czvbrkpm.js";import"./loader-circle-DtwC3yXW.js";import"./check-CYUNGfQE.js";function ye({className:n,...s}){return e.jsx("textarea",{"data-slot":"textarea",className:K("border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 flex field-sizing-content min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",n),...s})}function je({className:n,...s}){return e.jsx(de,{"data-slot":"label",className:K("flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",n),...s})}function W({questionNumber:n,questionType:s,questionText:t,contentLocale:a,topicName:l,options:i=[],selectedAnswers:r,textAnswer:p="",onAnswerChange:u,onTextChange:x,onConfirm:g,confirmDisabled:f,onSkip:_}){const d=h(),Q=o=>{u(r.includes(o)?[]:[o])},D=o=>{r.includes(o)?u(r.filter(c=>c!==o)):u([...r,o])};return e.jsxs("div",{className:"min-h-[280px] w-full rounded-xl border bg-card p-6 shadow-sm",children:[e.jsxs("div",{className:"mb-2 flex items-center justify-between",children:[e.jsx("span",{className:"text-sm font-medium text-secondary-foreground",children:d("quiz_answer_question_label",{number:n})}),l&&e.jsx(ue,{variant:"secondary",className:"text-xs",children:l})]}),e.jsx("p",{...$(a),className:"mb-4 text-base leading-relaxed",children:t}),s==="text"&&e.jsxs("div",{children:[e.jsx(je,{htmlFor:"text-answer",className:"sr-only",children:d("quiz_answer_input_label")}),e.jsx(ye,{id:"text-answer",dir:"auto",lang:"",value:p,onChange:o=>x?.(o.target.value),placeholder:d("quiz_answer_text_placeholder"),className:"min-h-[120px] resize-none",rows:5})]}),s==="yes_no"&&e.jsx("div",{className:"space-y-2",children:[{value:"yes",label:d("quiz_answer_yes")},{value:"no",label:d("quiz_answer_no")}].map(({value:o,label:c})=>e.jsx("button",{type:"button",className:`w-full cursor-pointer rounded-lg border p-4 text-start text-sm transition-colors ${r.includes(o)?"border-primary bg-primary/5 font-medium text-primary":"hover:bg-accent"}`,onClick:()=>Q(o),children:c},o))}),s==="single_choice"&&e.jsx("div",{className:"space-y-2",children:i.map((o,c)=>e.jsx("button",{type:"button",className:`w-full cursor-pointer rounded-lg border p-4 text-start text-sm transition-colors ${r.includes(o)?"border-primary bg-primary/5 font-medium text-primary":"hover:bg-accent"}`,onClick:()=>Q(o),children:o},c))}),s==="multiple_choice"&&e.jsxs("div",{className:"space-y-2",children:[i.map((o,c)=>e.jsxs("label",{className:`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${r.includes(o)?"border-primary bg-primary/5":"hover:bg-accent"}`,onClick:()=>D(o),children:[e.jsx("div",{className:`flex size-5 shrink-0 items-center justify-center rounded-md border-2 ${r.includes(o)?"border-primary bg-primary":"border-muted-foreground/30"}`,children:r.includes(o)&&e.jsx("svg",{className:"size-3 text-primary-foreground",viewBox:"0 0 12 12",fill:"none",children:e.jsx("path",{d:"M2 6L5 9L10 3",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round"})})}),e.jsx("span",{className:"text-sm",children:o})]},c)),e.jsx("p",{className:"text-xs text-muted-foreground",children:d("quiz_answer_multi_select_note")})]}),(_||g)&&e.jsxs("div",{className:"mt-4 flex gap-2",children:[_&&e.jsx(m,{variant:"outline",className:"flex-1",onClick:_,children:d("quiz_answer_skip_button")}),g&&e.jsx(m,{className:"flex-1",onClick:g,disabled:f,children:d("quiz_answer_confirm_button")})]})]})}function qe(n){const s=Math.floor(n/1e3),t=Math.floor(s/60),a=s%60;return`${String(t).padStart(2,"0")}:${String(a).padStart(2,"0")}`}function Y({startedAt:n}){const s=h(),[t,a]=q.useState(0);return q.useEffect(()=>{const l=setInterval(()=>{a(Date.now()-n)},1e3);return()=>clearInterval(l)},[n]),e.jsxs("div",{className:"flex items-center gap-1.5 text-sm text-secondary-foreground",children:[e.jsx(me,{className:"size-4"}),e.jsx("span",{children:s("quiz_timer_elapsed",{time:qe(t)})})]})}function J({total:n,answeredIndices:s,currentIndex:t,onNavigate:a}){const l=h();return e.jsx("div",{className:"flex items-center gap-1.5",children:Array.from({length:n},(i,r)=>{const p=s.has(r),u=r===t,x=a?"button":"span";return e.jsx(x,{onClick:a?()=>a(r):void 0,className:`size-3 rounded-full transition-colors ${u?"ring-2 ring-primary ring-offset-2":""} ${p?"bg-primary":"bg-secondary"}`,"aria-label":p?l("quiz_progress_question_answered_aria",{number:r+1}):l("quiz_progress_question_unanswered_aria",{number:r+1})},r)})})}function be({questionCount:n,lectureTitle:s,lectureTitleLocale:t,onStart:a,onBack:l}){const i=h();return e.jsx("div",{className:"flex h-full items-center justify-center p-4",children:e.jsxs("div",{className:"flex w-full max-w-md flex-col gap-4 rounded-xl border bg-card p-8 shadow-sm",children:[e.jsxs("div",{className:"text-center",children:[e.jsx("h1",{className:"text-2xl font-bold",children:i("quiz_start_heading")}),e.jsx("p",{...$(t),className:"mt-1 text-sm text-muted-foreground",children:s})]}),e.jsxs("div",{className:"flex items-center gap-2 rounded-lg bg-muted p-3 text-sm",children:[e.jsx(le,{className:"size-4 shrink-0","aria-hidden":"true"}),i("quiz_start_callout")]}),e.jsxs("div",{className:"space-y-3",children:[e.jsx("p",{className:"text-sm",children:i("quiz_start_description")}),e.jsxs("ul",{className:"list-inside list-disc space-y-1.5 text-sm",children:[e.jsx("li",{children:i("quiz_start_total_questions",{count:n})}),e.jsx("li",{children:i("quiz_start_records_on_answer")}),e.jsx("li",{children:i("quiz_start_no_back")}),e.jsx("li",{children:i("quiz_start_skippable")})]})]}),e.jsxs("div",{className:"flex gap-3",children:[e.jsx(m,{variant:"outline",className:"flex-1",onClick:l,children:i("quiz_start_back_button")}),e.jsx(m,{className:"flex-1",onClick:a,children:i("quiz_start_begin_button")})]})]})})}const B="quiz-current",P="quiz-total";function Ne(n,s,t,a){const l=n.indexOf(B),i=n.indexOf(P);if(l<0||i<0)return a;const r=l<i,p=Math.min(l,i),u=Math.max(l,i),x=r?B:P,g=r?P:B,f=r?s:t,_=r?t:s;return e.jsxs(e.Fragment,{children:[n.slice(0,p),e.jsxs("bdi",{dir:"ltr",children:[f,n.slice(p+x.length,u),_]}),n.slice(u+g.length)]})}function we({questions:n,currentIndex:s,questionStartTime:t,answeredQuestionIds:a,onRecordAnswer:l,onSkipQuestion:i,onNextQuestion:r,onStartQuestion:p,onComplete:u}){const x=h(),g=ie(y=>y.locale),[f,_]=q.useState([]),[d,Q]=q.useState(0),[D]=q.useState(()=>Date.now()),o=t??D,c=n[s],Z=s===n.length-1,ee=x("quiz_answer_progress",{current:B,total:P}),ne=x("quiz_answer_progress",{current:s+1,total:n.length}),se=()=>{_([]),Q(y=>y+1),p()},te=q.useMemo(()=>new Set(a.map(y=>n.findIndex(ae=>ae.id===y)).filter(y=>y>=0)),[a,n]),V=()=>{Z?u():(r(),se())},re=()=>{!c||f.length===0||(l(c.id,f[0]),V())},oe=()=>{c&&(i(c.id),V())};return c?e.jsx("div",{className:"h-full overflow-y-auto p-4",children:e.jsxs("div",{className:"mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center",children:[e.jsx(W,{questionNumber:s+1,questionType:c.question_type,questionText:c.question_text,contentLocale:c.locale,topicName:c.topics[0]!=null?ce(c.topics[0].names,g,c.topics[0].slug)??void 0:void 0,selectedAnswers:f,onAnswerChange:_,onConfirm:re,confirmDisabled:f.length===0,onSkip:oe}),e.jsxs("div",{className:"mt-4 flex items-center justify-between px-2",children:[e.jsx(Y,{startedAt:o},d),e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("span",{className:"text-sm text-muted-foreground",children:Ne(ee,s+1,n.length,ne)}),e.jsx(J,{total:n.length,answeredIndices:te,currentIndex:s})]})]})]})}):null}function ke({message:n,children:s}){const t=h();return e.jsx("div",{className:"flex min-h-[40vh] items-center justify-center px-4",children:e.jsxs("div",{className:"flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-card p-6 text-center",children:[e.jsx(ge,{className:"size-8 text-destructive"}),e.jsxs("div",{className:"space-y-1",children:[e.jsx("p",{className:"text-xl font-semibold",children:t("errors_app_title")}),e.jsx("p",{className:"text-sm leading-relaxed text-secondary-foreground",children:n})]}),s]})})}function Ce(n){return typeof n=="object"&&n!==null&&"detail"in n&&typeof n.detail=="string"}function Te(n){return n.startsWith("Course not found")?j("errors_course_not_found_description"):n.startsWith("Lecture not found")?j("errors_lecture_not_found_description"):n.startsWith("Material not found")?j("errors_material_not_found_description"):n.startsWith("Project not found")?j("errors_project_not_found_description"):j("errors_server_description")}function Se(n){return n instanceof TypeError?j("errors_network_description"):Ce(n)?Te(n.detail):j("errors_unexpected_description")}function ve({error:n,resetErrorBoundary:s}){const t=h();return e.jsx(ke,{message:Se(n),children:e.jsxs(fe,{className:"w-full",onClick:s,children:[e.jsx(he,{className:"size-4"}),t("errors_retry_button")]})})}function ze({view:n}){const s=h();switch(n.kind){case"loading":return e.jsx("div",{className:"flex h-full items-center justify-center text-sm text-muted-foreground",children:s("common_loading")});case"insufficientQuestions":return e.jsx(xe,{onBack:n.onBack});case"notFound":return e.jsx(_e,{onBack:n.onBack});case"unexpectedError":return e.jsx(ve,{error:new Error(n.message),resetErrorBoundary:n.onRetry});case"start":return e.jsx(be,{questionCount:n.questionCount,lectureTitle:n.lectureTitle,lectureTitleLocale:n.lectureTitleLocale,onStart:n.onStart,onBack:n.onBack});case"answering":return e.jsx(we,{questions:n.questions,currentIndex:n.currentIndex,questionStartTime:n.questionStartTime,answeredQuestionIds:n.answeredQuestionIds,onRecordAnswer:n.onRecordAnswer,onSkipQuestion:n.onSkipQuestion,onNextQuestion:n.onNextQuestion,onStartQuestion:n.onStartQuestion,onComplete:n.onComplete});case"submitting":return e.jsx("div",{className:"flex h-full items-center justify-center",children:e.jsx("p",{className:"text-sm text-muted-foreground",children:s("quiz_submit_grading")})});case"submitError":return null;case"result":return e.jsx(pe,{result:n.result,onRetry:n.onRetry,onBack:n.onBack})}}function X({onClose:n,view:s}){const t=h();return e.jsxs(U,{onClose:n,children:[e.jsx("div",{className:"h-full",children:e.jsx(ze,{view:s})}),s.kind==="answering"&&e.jsx(M,{open:s.abortDialogOpen,onOpenChange:s.onAbortCancel,children:e.jsxs(F,{showCloseButton:!1,children:[e.jsxs(I,{children:[e.jsx(O,{children:t("quiz_abort_dialog_title")}),e.jsx(G,{children:t("quiz_abort_dialog_description")})]}),e.jsxs(H,{children:[e.jsx(m,{variant:"outline",onClick:s.onAbortCancel,children:t("quiz_abort_continue")}),e.jsx(m,{variant:"destructive",onClick:s.onAbortConfirm,children:t("quiz_abort_confirm")})]})]})}),s.kind==="submitError"&&e.jsx(M,{open:!0,children:e.jsxs(F,{showCloseButton:!1,onPointerDownOutside:a=>a.preventDefault(),onEscapeKeyDown:a=>a.preventDefault(),children:[e.jsxs(I,{children:[e.jsx(O,{children:s.errorType==="not_found"?t("quiz_submit_error_not_found_title"):t("quiz_submit_error_dialog_title")}),e.jsx(G,{children:s.message})]}),e.jsxs(H,{children:[s.errorType==="network"&&e.jsxs(e.Fragment,{children:[e.jsx(m,{variant:"outline",onClick:s.onClose,children:t("quiz_submit_error_dismiss_button")}),e.jsx(m,{onClick:s.onRetry,children:t("quiz_submit_error_resend_button")})]}),s.errorType==="not_found"&&e.jsx(m,{onClick:s.onNavigate,children:t("quiz_submit_error_back_to_lectures_button")}),(s.errorType==="validation"||s.errorType==="disabled")&&e.jsx(m,{onClick:s.onClose,children:t("quiz_submit_error_back_to_lecture_button")})]})]})})]})}const pn={title:"Screens/QuizScreen",component:X,parameters:{layout:"fullscreen"}},Re=Date.now();function E({questionNumber:n,questionType:s,questionText:t,contentLocale:a,topicName:l,options:i,total:r,answeredCount:p}){const[u,x]=q.useState([]),g=n-1,f=new Set(Array.from({length:p},(_,d)=>d));return e.jsx(U,{onClose:()=>alert("中断確認"),children:e.jsx("div",{className:"h-full",onClick:_=>_.stopPropagation(),children:e.jsx("div",{className:"h-full overflow-y-auto p-4",children:e.jsxs("div",{className:"mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center",children:[e.jsx(W,{questionNumber:n,questionType:s,questionText:t,contentLocale:a,topicName:l,options:i,selectedAnswers:u,onAnswerChange:x,onConfirm:()=>alert("回答"),confirmDisabled:u.length===0,onSkip:()=>alert("スキップ")}),e.jsxs("div",{className:"mt-4 flex items-center justify-between px-2",children:[e.jsx(Y,{startedAt:Re}),e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsxs("span",{className:"text-sm text-muted-foreground",children:[n," / ",r,"問"]}),e.jsx(J,{total:r,answeredIndices:f,currentIndex:g})]})]})]})})})})}const b={args:{onClose:()=>alert("閉じる"),view:{kind:"start",lectureTitle:"第2回 Transformer アーキテクチャ",questionCount:10,onStart:()=>alert("開始"),onBack:()=>alert("戻る")}}},N={args:{onClose:()=>alert("閉じる"),view:{kind:"start",lectureTitle:"第12回 大規模言語モデルにおけるファインチューニングとRLHFの最新動向",questionCount:15,onStart:()=>alert("開始"),onBack:()=>alert("戻る")}}},w={render:()=>e.jsx(E,{questionNumber:3,questionType:"yes_no",questionText:"Transformerアーキテクチャは、RNNと異なり並列計算が可能である。",topicName:"Transformerアーキテクチャ",total:10,answeredCount:2})},k={render:()=>e.jsx(E,{questionNumber:5,questionType:"multiple_choice",questionText:"Transformerモデルの特徴として正しいものをすべて選べ。",topicName:"Transformerアーキテクチャ",options:["Self-Attention機構を持つ","並列計算が可能","逐次的にしか計算できない","Positional Encodingを使用する"],total:10,answeredCount:4})},C={render:()=>e.jsx(E,{questionNumber:7,questionType:"yes_no",questionText:"RLHF（Reinforcement Learning from Human Feedback）は、人間の評価者が生成されたテキストの品質を比較評価し、その評価データを用いて報酬モデルを学習させ、さらにその報酬モデルを使ってPPO（Proximal Policy Optimization）アルゴリズムにより言語モデルのパラメータを最適化する手法であり、InstructGPTやChatGPTの開発において中核的な役割を果たした。",topicName:"学習手法",total:10,answeredCount:6})},T={render:()=>e.jsx(X,{onClose:()=>alert("閉じる"),view:{kind:"result",result:{session_id:"session-1",score:7,total_questions:10,total_elapsed_ms:38500,answers:[{question_id:"q-1",question_text:"Transformerアーキテクチャは、RNNと異なり並列計算が可能である。",question_type:"yes_no",is_skipped:!1,is_correct:!0,answer:"yes",correct_answer:"yes",explanation:"Transformer は Self-Attention によりシーケンス全体を一度に処理でき、RNN のような逐次計算が不要なため、GPU での並列計算が効率的に行えます。",elapsed_ms:3500,topics:[{slug:"transformer-architecture",names:[{locale:"ja",name:"Transformerアーキテクチャ"}]}]},{question_id:"q-2",question_text:"GPTシリーズはEncoder-only Transformerを採用している。",question_type:"yes_no",is_skipped:!1,is_correct:!1,answer:"yes",correct_answer:"no",explanation:null,elapsed_ms:4200,topics:[{slug:"large-language-models",names:[{locale:"ja",name:"大規模言語モデル"}]}]},{question_id:"q-3",question_text:"Self-Attentionでは、入力シーケンス内の各トークンが他のすべてのトークンと関連性を計算する。",question_type:"yes_no",is_skipped:!1,is_correct:!0,answer:"yes",correct_answer:"yes",explanation:"Self-Attention は Query / Key / Value を用いてシーケンス内の全トークンペアの関連度を計算するため、長距離依存も直接捉えられます。",elapsed_ms:2800,topics:[{slug:"transformer-architecture",names:[{locale:"ja",name:"Transformerアーキテクチャ"}]}]},{question_id:"q-4",question_text:"BERTは左から右へ一方向にトークンを処理するモデルである。",question_type:"yes_no",is_skipped:!0,is_correct:!1,correct_answer:"no",explanation:"BERT は Masked Language Model により左右両方向の文脈を同時に学習する双方向 Encoder であり、一方向の自己回帰モデルとは異なります。",elapsed_ms:2e3,topics:[{slug:"large-language-models",names:[{locale:"ja",name:"大規模言語モデル"}]}]},{question_id:"q-5",question_text:"ファインチューニングでは、事前学習済みモデルの重みを初期値として使用する。",question_type:"yes_no",is_skipped:!1,is_correct:!0,answer:"yes",correct_answer:"yes",explanation:"事前学習で得た汎用的な表現を出発点とし、下流タスクのデータで重みを微調整することで少量データでも高い精度が得られます。",elapsed_ms:3200,topics:[{slug:"training-techniques",names:[{locale:"ja",name:"学習手法"}]}]},{question_id:"q-6",question_text:"RLHFは、LLMの出力を人間の好みに合わせるために用いられる。",question_type:"yes_no",is_skipped:!1,is_correct:!0,answer:"yes",correct_answer:"yes",explanation:null,elapsed_ms:4100,topics:[{slug:"training-techniques",names:[{locale:"ja",name:"学習手法"}]}]},{question_id:"q-7",question_text:"RAGは、外部知識ベースを参照せずに回答を生成する手法である。",question_type:"yes_no",is_skipped:!1,is_correct:!0,answer:"no",correct_answer:"no",explanation:"RAG (Retrieval-Augmented Generation) は外部知識ベースから関連文書を検索し、その内容を context として LLM に渡してから回答を生成します。",elapsed_ms:5200,topics:[{slug:"large-language-models",names:[{locale:"ja",name:"大規模言語モデル"}]}]},{question_id:"q-8",question_text:"Positional Encodingは、トークンの位置情報をモデルに与える。",question_type:"yes_no",is_skipped:!1,is_correct:!0,answer:"yes",correct_answer:"yes",explanation:null,elapsed_ms:2500,topics:[{slug:"transformer-architecture",names:[{locale:"ja",name:"Transformerアーキテクチャ"}]}]},{question_id:"q-9",question_text:"LoRAはモデル全体のパラメータを更新するファインチューニング手法である。",question_type:"yes_no",is_skipped:!1,is_correct:!1,answer:"yes",correct_answer:"no",explanation:"LoRA は低ランク行列を追加学習することで元モデルの重みは凍結したまま少量パラメータのみを更新する PEFT 手法です。",elapsed_ms:7500,topics:[{slug:"training-techniques",names:[{locale:"ja",name:"学習手法"}]}]},{question_id:"q-10",question_text:"ハルシネーションとは、LLMが事実と異なる情報を生成する現象である。",question_type:"yes_no",is_skipped:!1,is_correct:!0,answer:"yes",correct_answer:"yes",explanation:null,elapsed_ms:3500,topics:[{slug:"large-language-models",names:[{locale:"ja",name:"大規模言語モデル"}]}]}],topic_scores:[{topic_slug:"transformer-architecture",names:[{locale:"ja",name:"Transformerアーキテクチャ"}],correct_count:3,total_count:3},{topic_slug:"large-language-models",names:[{locale:"ja",name:"大規模言語モデル"}],correct_count:2,total_count:4},{topic_slug:"training-techniques",names:[{locale:"ja",name:"学習手法"}],correct_count:2,total_count:3}]},onRetry:()=>alert("もう一度受ける"),onBack:()=>alert("講義に戻る")}})},S={args:{onClose:()=>alert("閉じる"),view:{kind:"insufficientQuestions",onBack:()=>alert("講義に戻る")}}},v={args:{onClose:()=>alert("講義一覧へ"),view:{kind:"notFound",onBack:()=>alert("講義一覧へ戻る")}}},z={render:()=>e.jsxs(U,{onClose:()=>{},children:[e.jsx("div",{className:"h-full",onClick:n=>n.stopPropagation(),children:e.jsx(E,{questionNumber:3,questionType:"yes_no",questionText:"Transformerアーキテクチャは、RNNと異なり並列計算が可能である。",topicName:"Transformerアーキテクチャ",total:10,answeredCount:2})}),e.jsx(M,{open:!0,onOpenChange:()=>{},children:e.jsxs(F,{showCloseButton:!1,children:[e.jsxs(I,{children:[e.jsx(O,{children:"中断しますか？"}),e.jsx(G,{children:"回答データは保存されません"})]}),e.jsxs(H,{children:[e.jsx(m,{variant:"outline",onClick:()=>alert("続ける"),children:"続ける"}),e.jsx(m,{variant:"destructive",onClick:()=>alert("中断"),children:"中断"})]})]})})]})},R={args:{onClose:()=>alert("閉じる"),view:{kind:"loading"}}},L={args:{onClose:()=>alert("閉じる"),view:{kind:"unexpectedError",message:"Internal Server Error",onRetry:()=>alert("再試行")}}},A={globals:{locale:"en"},render:()=>e.jsx(E,{questionNumber:1,questionType:"yes_no",questionText:"https://example.com مدخل إلى التعلم الآلي",contentLocale:"ar",topicName:"Machine Learning",total:10,answeredCount:0})};b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'start',
      lectureTitle: '第2回 Transformer アーキテクチャ',
      questionCount: 10,
      onStart: () => alert('開始'),
      onBack: () => alert('戻る')
    } satisfies QuizView
  }
}`,...b.parameters?.docs?.source},description:{story:"開始画面",...b.parameters?.docs?.description}}};N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'start',
      lectureTitle: '第12回 大規模言語モデルにおけるファインチューニングとRLHFの最新動向',
      questionCount: 15,
      onStart: () => alert('開始'),
      onBack: () => alert('戻る')
    } satisfies QuizView
  }
}`,...N.parameters?.docs?.source},description:{story:"開始画面（長い講義名）",...N.parameters?.docs?.description}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  render: () => <InteractiveAnswerScreen questionNumber={3} questionType="yes_no" questionText="Transformerアーキテクチャは、RNNと異なり並列計算が可能である。" topicName="Transformerアーキテクチャ" total={10} answeredCount={2} />
}`,...w.parameters?.docs?.source},description:{story:"回答画面（Yes/No 問題）",...w.parameters?.docs?.description}}};k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  render: () => <InteractiveAnswerScreen questionNumber={5} questionType="multiple_choice" questionText="Transformerモデルの特徴として正しいものをすべて選べ。" topicName="Transformerアーキテクチャ" options={['Self-Attention機構を持つ', '並列計算が可能', '逐次的にしか計算できない', 'Positional Encodingを使用する']} total={10} answeredCount={4} />
}`,...k.parameters?.docs?.source},description:{story:"回答画面（複数選択問題）",...k.parameters?.docs?.description}}};C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  render: () => <InteractiveAnswerScreen questionNumber={7} questionType="yes_no" questionText="RLHF（Reinforcement Learning from Human Feedback）は、人間の評価者が生成されたテキストの品質を比較評価し、その評価データを用いて報酬モデルを学習させ、さらにその報酬モデルを使ってPPO（Proximal Policy Optimization）アルゴリズムにより言語モデルのパラメータを最適化する手法であり、InstructGPTやChatGPTの開発において中核的な役割を果たした。" topicName="学習手法" total={10} answeredCount={6} />
}`,...C.parameters?.docs?.source},description:{story:"回答画面（長い問題文）",...C.parameters?.docs?.description}}};T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  render: () => <QuizScreen onClose={() => alert('閉じる')} view={{
    kind: 'result',
    result: {
      session_id: 'session-1',
      score: 7,
      total_questions: 10,
      total_elapsed_ms: 38500,
      answers: [{
        question_id: 'q-1',
        question_text: 'Transformerアーキテクチャは、RNNと異なり並列計算が可能である。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: true,
        answer: 'yes',
        correct_answer: 'yes',
        explanation: 'Transformer は Self-Attention によりシーケンス全体を一度に処理でき、RNN のような逐次計算が不要なため、GPU での並列計算が効率的に行えます。',
        elapsed_ms: 3500,
        topics: [{
          slug: 'transformer-architecture',
          names: [{
            locale: 'ja',
            name: 'Transformerアーキテクチャ'
          }]
        }]
      }, {
        question_id: 'q-2',
        question_text: 'GPTシリーズはEncoder-only Transformerを採用している。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: false,
        answer: 'yes',
        correct_answer: 'no',
        explanation: null,
        elapsed_ms: 4200,
        topics: [{
          slug: 'large-language-models',
          names: [{
            locale: 'ja',
            name: '大規模言語モデル'
          }]
        }]
      }, {
        question_id: 'q-3',
        question_text: 'Self-Attentionでは、入力シーケンス内の各トークンが他のすべてのトークンと関連性を計算する。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: true,
        answer: 'yes',
        correct_answer: 'yes',
        explanation: 'Self-Attention は Query / Key / Value を用いてシーケンス内の全トークンペアの関連度を計算するため、長距離依存も直接捉えられます。',
        elapsed_ms: 2800,
        topics: [{
          slug: 'transformer-architecture',
          names: [{
            locale: 'ja',
            name: 'Transformerアーキテクチャ'
          }]
        }]
      }, {
        question_id: 'q-4',
        question_text: 'BERTは左から右へ一方向にトークンを処理するモデルである。',
        question_type: 'yes_no',
        is_skipped: true,
        is_correct: false,
        correct_answer: 'no',
        explanation: 'BERT は Masked Language Model により左右両方向の文脈を同時に学習する双方向 Encoder であり、一方向の自己回帰モデルとは異なります。',
        elapsed_ms: 2000,
        topics: [{
          slug: 'large-language-models',
          names: [{
            locale: 'ja',
            name: '大規模言語モデル'
          }]
        }]
      }, {
        question_id: 'q-5',
        question_text: 'ファインチューニングでは、事前学習済みモデルの重みを初期値として使用する。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: true,
        answer: 'yes',
        correct_answer: 'yes',
        explanation: '事前学習で得た汎用的な表現を出発点とし、下流タスクのデータで重みを微調整することで少量データでも高い精度が得られます。',
        elapsed_ms: 3200,
        topics: [{
          slug: 'training-techniques',
          names: [{
            locale: 'ja',
            name: '学習手法'
          }]
        }]
      }, {
        question_id: 'q-6',
        question_text: 'RLHFは、LLMの出力を人間の好みに合わせるために用いられる。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: true,
        answer: 'yes',
        correct_answer: 'yes',
        explanation: null,
        elapsed_ms: 4100,
        topics: [{
          slug: 'training-techniques',
          names: [{
            locale: 'ja',
            name: '学習手法'
          }]
        }]
      }, {
        question_id: 'q-7',
        question_text: 'RAGは、外部知識ベースを参照せずに回答を生成する手法である。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: true,
        answer: 'no',
        correct_answer: 'no',
        explanation: 'RAG (Retrieval-Augmented Generation) は外部知識ベースから関連文書を検索し、その内容を context として LLM に渡してから回答を生成します。',
        elapsed_ms: 5200,
        topics: [{
          slug: 'large-language-models',
          names: [{
            locale: 'ja',
            name: '大規模言語モデル'
          }]
        }]
      }, {
        question_id: 'q-8',
        question_text: 'Positional Encodingは、トークンの位置情報をモデルに与える。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: true,
        answer: 'yes',
        correct_answer: 'yes',
        explanation: null,
        elapsed_ms: 2500,
        topics: [{
          slug: 'transformer-architecture',
          names: [{
            locale: 'ja',
            name: 'Transformerアーキテクチャ'
          }]
        }]
      }, {
        question_id: 'q-9',
        question_text: 'LoRAはモデル全体のパラメータを更新するファインチューニング手法である。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: false,
        answer: 'yes',
        correct_answer: 'no',
        explanation: 'LoRA は低ランク行列を追加学習することで元モデルの重みは凍結したまま少量パラメータのみを更新する PEFT 手法です。',
        elapsed_ms: 7500,
        topics: [{
          slug: 'training-techniques',
          names: [{
            locale: 'ja',
            name: '学習手法'
          }]
        }]
      }, {
        question_id: 'q-10',
        question_text: 'ハルシネーションとは、LLMが事実と異なる情報を生成する現象である。',
        question_type: 'yes_no',
        is_skipped: false,
        is_correct: true,
        answer: 'yes',
        correct_answer: 'yes',
        explanation: null,
        elapsed_ms: 3500,
        topics: [{
          slug: 'large-language-models',
          names: [{
            locale: 'ja',
            name: '大規模言語モデル'
          }]
        }]
      }],
      topic_scores: [{
        topic_slug: 'transformer-architecture',
        names: [{
          locale: 'ja',
          name: 'Transformerアーキテクチャ'
        }],
        correct_count: 3,
        total_count: 3
      }, {
        topic_slug: 'large-language-models',
        names: [{
          locale: 'ja',
          name: '大規模言語モデル'
        }],
        correct_count: 2,
        total_count: 4
      }, {
        topic_slug: 'training-techniques',
        names: [{
          locale: 'ja',
          name: '学習手法'
        }],
        correct_count: 2,
        total_count: 3
      }]
    },
    onRetry: () => alert('もう一度受ける'),
    onBack: () => alert('講義に戻る')
  }} />
}`,...T.parameters?.docs?.source},description:{story:"結果画面",...T.parameters?.docs?.description}}};S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'insufficientQuestions',
      onBack: () => alert('講義に戻る')
    } satisfies QuizView
  }
}`,...S.parameters?.docs?.source},description:{story:"エラー: 問題数不足 (422)",...S.parameters?.docs?.description}}};v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => alert('講義一覧へ'),
    view: {
      kind: 'notFound',
      onBack: () => alert('講義一覧へ戻る')
    } satisfies QuizView
  }
}`,...v.parameters?.docs?.source},description:{story:"エラー: 講義が見つからない (404)",...v.parameters?.docs?.description}}};z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`{
  render: () => {
    return <ImmersiveLayout onClose={() => {}}>
        <div className="h-full" onClick={e => e.stopPropagation()}>
          <InteractiveAnswerScreen questionNumber={3} questionType="yes_no" questionText="Transformerアーキテクチャは、RNNと異なり並列計算が可能である。" topicName="Transformerアーキテクチャ" total={10} answeredCount={2} />
        </div>
        <Dialog open={true} onOpenChange={() => {}}>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>中断しますか？</DialogTitle>
              <DialogDescription>回答データは保存されません</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => alert('続ける')}>
                続ける
              </Button>
              <Button variant="destructive" onClick={() => alert('中断')}>
                中断
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </ImmersiveLayout>;
  }
}`,...z.parameters?.docs?.source},description:{story:"中断確認ダイアログ（回答中に×ボタンを押した場合）",...z.parameters?.docs?.description}}};R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'loading'
    } satisfies QuizView
  }
}`,...R.parameters?.docs?.source},description:{story:"読み込み中",...R.parameters?.docs?.description}}};L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  args: {
    onClose: () => alert('閉じる'),
    view: {
      kind: 'unexpectedError',
      message: 'Internal Server Error',
      onRetry: () => alert('再試行')
    } satisfies QuizView
  }
}`,...L.parameters?.docs?.source},description:{story:"予期しないエラー",...L.parameters?.docs?.description}}};A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  globals: {
    locale: 'en'
  },
  render: () => <InteractiveAnswerScreen questionNumber={1} questionType="yes_no" questionText="https://example.com مدخل إلى التعلم الآلي" contentLocale="ar" topicName="Machine Learning" total={10} answeredCount={0} />
}`,...A.parameters?.docs?.source},description:{story:"問題文は URL から始まるアラビア語で、周囲のクイズ UI は英語で表示される。",...A.parameters?.docs?.description}}};const _n=["StartScreen","StartScreenLongTitle","AnsweringYesNo","AnsweringMultipleChoice","AnsweringLongQuestion","ResultScreen","ErrorInsufficientQuestions","ErrorLectureNotFound","AbortConfirmation","Loading","UnexpectedError","ArabicUrlLeadingQuestion"];export{z as AbortConfirmation,C as AnsweringLongQuestion,k as AnsweringMultipleChoice,w as AnsweringYesNo,A as ArabicUrlLeadingQuestion,S as ErrorInsufficientQuestions,v as ErrorLectureNotFound,R as Loading,T as ResultScreen,b as StartScreen,N as StartScreenLongTitle,L as UnexpectedError,_n as __namedExportsOrder,pn as default};
