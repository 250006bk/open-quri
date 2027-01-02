import{r as A,j as e}from"./iframe-xfno1bAX.js";import{P as B,a as M,b as P,c as D}from"./prompt-input-Ds469E1P.js";import{a as F,C as R}from"./chat-suggestion-DJ0YcbDa.js";import{c as I}from"./utils-DFkqoX9a.js";import{u as C}from"./messages-B0j0kEfs.js";import{g as K}from"./content-locale-C40Yjg_x.js";import{S as Y}from"./schedule-timeline-i-vfTwjN.js";import{A as W}from"./arrow-up-C6_crwWB.js";import{C as q}from"./chevron-right-COMVHI1Q.js";import{A as z}from"./AppLayout-BQwegN1p.js";import"./index-CO7XxMCQ.js";import"./api-context-yz-PfsPm.js";import{S as H}from"./SidebarContent-C-WXkUTi.js";import"./themeStore-BTeKzB76.js";import{m as U}from"./mock-sidebar-data-BfMJ11dv.js";import"./preload-helper-PPVm8Dsz.js";import"./button-kK-ZwjIn.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./popover-C5JVNq69.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-BhxH1TTT.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./createLucideIcon-Ct492c1d.js";import"./search-B35cVT7G.js";import"./file-text-lSFYS_L8.js";import"./check-CYUNGfQE.js";import"./x-BiS0nRQm.js";import"./date-Qd_wuqcN.js";import"./circle-CPgk0zfB.js";import"./clock-Bd4XqMiv.js";import"./overlay-panel-ZX-QeakJ.js";import"./index-DVaWjvrg.js";import"./useMediaQuery-Czvbrkpm.js";import"./book-open-DZfTBILJ.js";import"./index-BG5L4eqG.js";import"./dropdown-menu-HixCCJCH.js";import"./index-CFw6dCR2.js";import"./editable-chat-list-DIPYWGmh.js";import"./dialog-DzFMnVxH.js";import"./plus-C0xl0nXY.js";import"./circle-user-CdpbyDgc.js";import"./chevron-down-KclDewTk.js";import"./settings-Czk2aYtb.js";import"./sun-BslFfCaT.js";import"./log-out-CpU43DS9.js";import"./circle-check-DqfcYVws.js";import"./middleware-3xuusGPK.js";function j({courses:r,onCourseClick:o}){const l=C();return e.jsx("div",{className:"divide-y divide-border rounded-xl border border-border bg-card/80 backdrop-blur-sm",children:r.map(s=>e.jsxs("button",{onClick:()=>o?.(s.courseSlug),className:"flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors hover:bg-muted/80 first:rounded-t-xl last:rounded-b-xl",children:[e.jsx("span",{className:"text-sm font-medium text-foreground",...K(s.courseTitleLocale),children:s.courseTitle}),e.jsx("span",{className:"text-xs text-muted-foreground",children:l("home_courses_lecture_total",{count:s.totalLectures})})]},s.courseSlug))})}function Q({greeting:r,placeholder:o,inputValue:l,onInputChange:s,promptSuggestions:S=[],courseSchedules:f=[],today:_,onSubmit:L,onPromptSuggestionClick:k,onLectureClick:O,onCourseClick:T}){const[d,w]=A.useState(!1),h=f.filter(t=>!t.closed),b=f.filter(t=>t.closed),c=C(),E=o??c("home_prompt_placeholder"),p=[];for(const t of h)t.pastLecture?.scheduledAt&&p.push({slug:t.pastLecture.slug,courseSlug:t.courseSlug,title:t.pastLecture.title,courseTitle:t.courseTitle,courseTitleLocale:t.courseTitleLocale,titleLocale:t.pastLecture.titleLocale,scheduledAt:t.pastLecture.scheduledAt}),t.nextLecture?.scheduledAt&&p.push({slug:t.nextLecture.slug,courseSlug:t.courseSlug,title:t.nextLecture.title,courseTitle:t.courseTitle,courseTitleLocale:t.courseTitleLocale,titleLocale:t.nextLecture.titleLocale,scheduledAt:t.nextLecture.scheduledAt});return e.jsxs("div",{className:"relative flex h-full flex-col overflow-y-auto px-6",children:[e.jsx("div",{className:"shrink-0 basis-[12vh] lg:basis-[30vh]"}),e.jsxs("div",{className:"relative z-10 mx-auto w-full max-w-2xl space-y-8",children:[e.jsx("div",{className:"space-y-3 text-center",children:e.jsx("h1",{className:"text-2xl font-medium tracking-tight text-foreground",children:r})}),e.jsxs("div",{className:"space-y-4",children:[S.length>0&&e.jsx(F,{className:"justify-center",children:S.map(t=>e.jsx(R,{onClick:()=>k?.(t),children:t},t))}),e.jsxs(B,{onSubmit:t=>{t.preventDefault();const y=t.currentTarget.querySelector("textarea");y?.value&&L&&L(y.value)},children:[e.jsx(M,{placeholder:E,value:l,onChange:t=>s?.(t.currentTarget.value)}),e.jsx(P,{children:e.jsxs(D,{children:[e.jsx(W,{className:"size-4"}),e.jsx("span",{className:"sr-only",children:c("common_send")})]})})]})]}),h.length>0&&e.jsxs(e.Fragment,{children:[e.jsxs("div",{children:[e.jsx("p",{className:"mb-2 text-xs font-medium text-muted-foreground",children:c("home_courses_heading")}),e.jsx(j,{courses:h,onCourseClick:T})]}),p.length>0&&e.jsxs("div",{children:[e.jsx("p",{className:"mb-2 text-xs font-medium text-muted-foreground",children:c("home_schedule_heading")}),e.jsx(Y,{entries:p,today:_,onLectureClick:O})]})]}),b.length>0&&e.jsxs("div",{children:[e.jsxs("button",{onClick:()=>w(!d),"aria-expanded":d,className:"mb-2 flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",children:[e.jsx(q,{className:I("size-3 transition-transform",d&&"rotate-90")}),c("home_closed_courses_heading")]}),d&&e.jsx(j,{courses:b,onCourseClick:T})]})]}),e.jsx("div",{className:"shrink-0 basis-8"})]})}const{expect:v,userEvent:V}=__STORYBOOK_MODULE_TEST__,Ve={title:"Screens/HomeScreen",component:Q,tags:["autodocs"],parameters:{layout:"fullscreen"},decorators:[r=>{const[o,l]=A.useState(!0);return e.jsx(z,{sidebarOpen:o,onToggleSidebar:()=>l(!o),sidebar:e.jsx(H,{...U}),children:e.jsx(r,{})})}]},g=new Date("2026-04-18T12:00:00+09:00"),x=["今日のおすすめ学習は？","Transformerの概要を教えて","前回の続きから"],N=[{courseSlug:"llm-2026s",courseTitle:"LLM講座 2026 Spring",totalLectures:5,pastLecture:{slug:"lecture-02",title:"第2回 Transformer アーキテクチャ",scheduledAt:"2026-04-15T10:00:00+09:00"},nextLecture:{slug:"lecture-03",title:"第3回 ファインチューニングと RLHF",scheduledAt:"2026-04-22T10:00:00+09:00"}},{courseSlug:"dl-2026s",courseTitle:"深層学習 応用講座 2026 Spring",totalLectures:2,pastLecture:{slug:"lecture-01",title:"第1回 CNN の復習",scheduledAt:"2026-04-15T13:00:00+09:00"},nextLecture:{slug:"lecture-02",title:"第2回 GAN と生成モデル",scheduledAt:"2026-04-22T13:00:00+09:00"}},{courseSlug:"ml-intro",courseTitle:"機械学習入門 2026",totalLectures:1}],n={args:{greeting:"何について学びますか？",promptSuggestions:x,courseSchedules:N,today:g}},a={args:{greeting:"何について学びますか？",promptSuggestions:x,today:g,courseSchedules:[{courseSlug:"llm-2026s",courseTitle:"LLM講座 2026 Spring",totalLectures:5,nextLecture:{slug:"lecture-01",title:"第1回 大規模言語モデルの基礎",scheduledAt:"2026-04-08T10:00:00+09:00"}}]}},i={args:{greeting:"何について学びますか？",courseSchedules:[]}},u={args:{greeting:"何について学びますか？",promptSuggestions:x,today:g,courseSchedules:[...N,{courseSlug:"nlp-2025f",courseTitle:"自然言語処理 2025 Fall",totalLectures:8,closed:!0}]},play:async({canvas:r})=>{await v(r.queryByRole("button",{name:/自然言語処理 2025 Fall/})).toBeNull(),await V.click(r.getByRole("button",{name:/提供終了したコース/})),await v(r.getByRole("button",{name:/自然言語処理 2025 Fall/})).toBeVisible()}},m={globals:{locale:"en"},args:{greeting:"What would you like to learn?",today:g,courseSchedules:[{courseSlug:"llm-2026s",courseTitle:"Quri: مقدمة في النماذج اللغوية",courseTitleLocale:"ar",totalLectures:1,nextLecture:{slug:"lecture-01",title:"https://example.com — هندسة بنية المحول",titleLocale:"ar",scheduledAt:"2026-04-22T10:00:00+09:00"}},{courseSlug:"ml-intro",courseTitle:"Intro to Machine Learning 2026",courseTitleLocale:"en",totalLectures:1}]}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    greeting: '何について学びますか？',
    promptSuggestions: mockPromptSuggestions,
    courseSchedules: mockCourseSchedules,
    today: MOCK_TODAY
  }
}`,...n.parameters?.docs?.source},description:{story:"講義スケジュールあり（複数コース）",...n.parameters?.docs?.description}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    greeting: '何について学びますか？',
    promptSuggestions: mockPromptSuggestions,
    today: MOCK_TODAY,
    courseSchedules: [{
      courseSlug: 'llm-2026s',
      courseTitle: 'LLM講座 2026 Spring',
      totalLectures: 5,
      nextLecture: {
        slug: 'lecture-01',
        title: '第1回 大規模言語モデルの基礎',
        scheduledAt: '2026-04-08T10:00:00+09:00'
      }
    }]
  }
}`,...a.parameters?.docs?.source},description:{story:"次回講義のみ（まだ講義が開始されていないコース）",...a.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    greeting: '何について学びますか？',
    courseSchedules: []
  }
}`,...i.parameters?.docs?.source},description:{story:"コースなし（新規ユーザー等）",...i.parameters?.docs?.description}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    greeting: '何について学びますか？',
    promptSuggestions: mockPromptSuggestions,
    today: MOCK_TODAY,
    courseSchedules: [...mockCourseSchedules, {
      courseSlug: 'nlp-2025f',
      courseTitle: '自然言語処理 2025 Fall',
      totalLectures: 8,
      closed: true
    }]
  },
  play: async ({
    canvas
  }) => {
    await expect(canvas.queryByRole('button', {
      name: /自然言語処理 2025 Fall/
    })).toBeNull();
    await userEvent.click(canvas.getByRole('button', {
      name: /提供終了したコース/
    }));
    await expect(canvas.getByRole('button', {
      name: /自然言語処理 2025 Fall/
    })).toBeVisible();
  }
}`,...u.parameters?.docs?.source},description:{story:"提供終了したコースあり。通常の一覧には出ず、折りたたみ領域から開ける（既定は閉）",...u.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  globals: {
    locale: 'en'
  },
  args: {
    greeting: 'What would you like to learn?',
    today: MOCK_TODAY,
    courseSchedules: [{
      courseSlug: 'llm-2026s',
      courseTitle: 'Quri: مقدمة في النماذج اللغوية',
      courseTitleLocale: 'ar',
      totalLectures: 1,
      nextLecture: {
        slug: 'lecture-01',
        title: 'https://example.com — هندسة بنية المحول',
        titleLocale: 'ar',
        scheduledAt: '2026-04-22T10:00:00+09:00'
      }
    }, {
      courseSlug: 'ml-intro',
      courseTitle: 'Intro to Machine Learning 2026',
      courseTitleLocale: 'en',
      totalLectures: 1
    }]
  }
}`,...m.parameters?.docs?.source},description:{story:"UI が英語でも、コースと講義の本文は選択された翻訳の言語で表示される。",...m.parameters?.docs?.description}}};const Ge=["Default","NextOnly","NoCourses","WithClosedCourse","ArabicContentAndEnglishFallback"];export{m as ArabicContentAndEnglishFallback,n as Default,a as NextOnly,i as NoCourses,u as WithClosedCourse,Ge as __namedExportsOrder,Ve as default};
