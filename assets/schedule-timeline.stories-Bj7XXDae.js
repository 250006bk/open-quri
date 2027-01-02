import{j as g}from"./iframe-xfno1bAX.js";import{S as f}from"./schedule-timeline-i-vfTwjN.js";import"./preload-helper-PPVm8Dsz.js";import"./date-Qd_wuqcN.js";import"./messages-B0j0kEfs.js";import"./content-locale-C40Yjg_x.js";import"./circle-CPgk0zfB.js";import"./createLucideIcon-Ct492c1d.js";import"./clock-Bd4XqMiv.js";const x={title:"Components/schedule/ScheduleTimeline",component:f,tags:["autodocs"],parameters:{layout:"padded"},decorators:[a=>g.jsx("div",{className:"mx-auto max-w-2xl",children:g.jsx(a,{})})]};function e(a,c,L=10,y=0){const t=new Date(a);return t.setDate(t.getDate()+c),t.setHours(L,y,0,0),t.toISOString()}const r=new Date("2026-04-15T12:00:00+09:00"),s=(a,c,L,y,t)=>({slug:a,courseSlug:L,title:c,courseTitle:y,scheduledAt:t}),n={args:{today:r,entries:[s("l-01","第1回 LLMの基礎","llm","LLM講座 2026 Spring",e(r,-7)),s("l-01","第1回 CNNの復習","dl","深層学習 応用講座",e(r,-7,13)),s("l-02","第2回 Transformer","llm","LLM講座 2026 Spring",e(r,7)),s("l-02","第2回 GANと生成モデル","dl","深層学習 応用講座",e(r,7,13))]}},o={args:{today:r,entries:[s("l-01","第1回 LLMの基礎","llm","LLM講座 2026 Spring",e(r,-7)),s("l-02","第2回 Transformer","llm","LLM講座 2026 Spring",e(r,0)),s("l-01","第1回 CNNの復習","dl","深層学習 応用講座",e(r,0,13)),s("l-03","第3回 ファインチューニング","llm","LLM講座 2026 Spring",e(r,7))]}},l={args:{today:r,entries:[s("l-01","第1回 LLMの基礎","llm","LLM講座 2026 Spring",e(r,-14)),s("l-02","第2回 Transformer","llm","LLM講座 2026 Spring",e(r,-7))]}},i={args:{today:r,entries:[s("l-01","第1回 LLMの基礎","llm","LLM講座 2026 Spring",e(r,7)),s("l-02","第2回 Transformer","llm","LLM講座 2026 Spring",e(r,14))]}},d={args:{today:r,entries:[s("l-02","第2回 Transformer","llm","LLM講座 2026 Spring",e(r,7,10)),s("l-01","第1回 CNNの復習","dl","深層学習 応用講座",e(r,7,13)),s("l-01","第1回 機械学習とは","ml","機械学習入門",e(r,7,15))]}},m={args:{today:r,entries:[s("l-01","第1回 LLMの基礎","llm","LLM講座 2026 Spring",e(r,3))]}},p={args:{today:r,entries:[s("l-01","第1回 LLMの基礎","llm","LLM講座 2026 Spring",e(r,0,14))]}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    today: TODAY,
    entries: [entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -7)), entry('l-01', '第1回 CNNの復習', 'dl', '深層学習 応用講座', dayOffset(TODAY, -7, 13)), entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 7)), entry('l-02', '第2回 GANと生成モデル', 'dl', '深層学習 応用講座', dayOffset(TODAY, 7, 13))]
  }
}`,...n.parameters?.docs?.source},description:{story:"過去と未来の講義が1件ずつ（今日はその間）",...n.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    today: TODAY,
    entries: [entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -7)), entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 0)), entry('l-01', '第1回 CNNの復習', 'dl', '深層学習 応用講座', dayOffset(TODAY, 0, 13)), entry('l-03', '第3回 ファインチューニング', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 7))]
  }
}`,...o.parameters?.docs?.source},description:{story:"今日が講義日と重なる",...o.parameters?.docs?.description}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    today: TODAY,
    entries: [entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -14)), entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, -7))]
  }
}`,...l.parameters?.docs?.source},description:{story:"全て過去（今日が末尾に表示される）",...l.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    today: TODAY,
    entries: [entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 7)), entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 14))]
  }
}`,...i.parameters?.docs?.source},description:{story:"全て未来（今日が先頭に表示される）",...i.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    today: TODAY,
    entries: [entry('l-02', '第2回 Transformer', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 7, 10)), entry('l-01', '第1回 CNNの復習', 'dl', '深層学習 応用講座', dayOffset(TODAY, 7, 13)), entry('l-01', '第1回 機械学習とは', 'ml', '機械学習入門', dayOffset(TODAY, 7, 15))]
  }
}`,...d.parameters?.docs?.source},description:{story:"同じ日に複数コースの講義",...d.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    today: TODAY,
    entries: [entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 3))]
  }
}`,...m.parameters?.docs?.source},description:{story:"講義1件のみ（未来）",...m.parameters?.docs?.description}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    today: TODAY,
    entries: [entry('l-01', '第1回 LLMの基礎', 'llm', 'LLM講座 2026 Spring', dayOffset(TODAY, 0, 14))]
  }
}`,...p.parameters?.docs?.source},description:{story:"講義1件のみ（今日）",...p.parameters?.docs?.description}}};const C=["PastAndFuture","TodayHasLecture","AllPast","AllFuture","SameDayMultipleCourses","SingleFuture","SingleToday"];export{i as AllFuture,l as AllPast,n as PastAndFuture,d as SameDayMultipleCourses,m as SingleFuture,p as SingleToday,o as TodayHasLecture,C as __namedExportsOrder,x as default};
