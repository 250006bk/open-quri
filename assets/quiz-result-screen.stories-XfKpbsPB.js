import{j as l}from"./iframe-xfno1bAX.js";import{Q as u}from"./quiz-result-screen-K0ODRu6q.js";import"./preload-helper-PPVm8Dsz.js";import"./button-B2rGFe_P.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./utils-XXeCU7TR.js";import"./messages-B0j0kEfs.js";import"./quizStore-aitb1H4P.js";import"./content-locale-C40Yjg_x.js";import"./check-CYUNGfQE.js";import"./createLucideIcon-Ct492c1d.js";function o(t,i={}){return{total_questions:10,score:7,total_elapsed_ms:35e3,topic_scores:t,answers:i.withSampleAnswer?[{question_id:"q-1",question_text:"問題1のテキスト",topics:t.slice(0,1).map(c=>({slug:c.topic_slug,names:c.names})),is_skipped:!1,is_correct:!0,answer:"yes",correct_answer:"yes",explanation:"解説1",elapsed_ms:3500}]:[]}}const y={title:"Screens/QuizResultScreen",component:u,parameters:{layout:"fullscreen",docs:{description:{component:"トピック名の locale 解決（viewer locale → 他 locale → 非表示）を toolbar の Locale 切替で確かめる"}}},args:{onRetry:()=>alert("もう一度チェックする"),onBack:()=>alert("講義に戻る")},decorators:[t=>l.jsx("div",{className:"h-screen bg-background",children:l.jsx(t,{})})]},e={args:{result:o([{topic_slug:"transformer-architecture",names:[{locale:"ja",name:"Transformerアーキテクチャ"},{locale:"en",name:"Transformer Architecture"}],correct_count:3,total_count:4},{topic_slug:"large-language-models",names:[{locale:"ja",name:"大規模言語モデル"},{locale:"en",name:"Large Language Models"}],correct_count:2,total_count:3}],{withSampleAnswer:!0})}},r={args:{result:o([{topic_slug:"model-evaluation",names:[{locale:"ja",name:"モデル評価"}],correct_count:2,total_count:2},{topic_slug:"ai-safety",names:[{locale:"en",name:"AI Safety"}],correct_count:1,total_count:2}],{withSampleAnswer:!0})}},n={args:{result:o([{topic_slug:"transformer-architecture",names:[{locale:"ja",name:"Transformerアーキテクチャ"},{locale:"en",name:"Transformer Architecture"}],correct_count:3,total_count:4},{topic_slug:"orphan-topic",names:[],correct_count:0,total_count:1}],{withSampleAnswer:!0})}},s=o([],{withSampleAnswer:!0});s.answers[0]={...s.answers[0],question_text:"https://example.com مدخل إلى التعلم الآلي",locale:"ar",topics:[],explanation:"يمكن للمحول معالجة الرموز بالتوازي."};const a={globals:{locale:"en"},args:{result:s}};e.parameters={...e.parameters,docs:{...e.parameters?.docs,source:{originalSource:`{
  args: {
    result: buildQuizResult([{
      topic_slug: 'transformer-architecture',
      names: [{
        locale: 'ja',
        name: 'Transformerアーキテクチャ'
      }, {
        locale: 'en',
        name: 'Transformer Architecture'
      }],
      correct_count: 3,
      total_count: 4
    }, {
      topic_slug: 'large-language-models',
      names: [{
        locale: 'ja',
        name: '大規模言語モデル'
      }, {
        locale: 'en',
        name: 'Large Language Models'
      }],
      correct_count: 2,
      total_count: 3
    }], {
      withSampleAnswer: true
    })
  }
}`,...e.parameters?.docs?.source},description:{story:"ja・en 両方の名前を持つトピックは、toolbar の Locale 切替で表示名が追従する",...e.parameters?.docs?.description}}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  args: {
    result: buildQuizResult([{
      topic_slug: 'model-evaluation',
      names: [{
        locale: 'ja',
        name: 'モデル評価'
      }],
      correct_count: 2,
      total_count: 2
    }, {
      topic_slug: 'ai-safety',
      names: [{
        locale: 'en',
        name: 'AI Safety'
      }],
      correct_count: 1,
      total_count: 2
    }], {
      withSampleAnswer: true
    })
  }
}`,...r.parameters?.docs?.source},description:{story:"片方の locale しか無いトピックは他 locale の名前にフォールバックし、slug は出さない",...r.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    result: buildQuizResult([{
      topic_slug: 'transformer-architecture',
      names: [{
        locale: 'ja',
        name: 'Transformerアーキテクチャ'
      }, {
        locale: 'en',
        name: 'Transformer Architecture'
      }],
      correct_count: 3,
      total_count: 4
    }, {
      topic_slug: 'orphan-topic',
      names: [],
      correct_count: 0,
      total_count: 1
    }], {
      withSampleAnswer: true
    })
  }
}`,...n.parameters?.docs?.source},description:{story:"どの locale の名前も無いトピックは slug を出さず、スコア行ごと描画しない",...n.parameters?.docs?.description}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  globals: {
    locale: 'en'
  },
  args: {
    result: arabicQuestionResult
  }
}`,...a.parameters?.docs?.source},description:{story:"解答レビューでは問題文と解説に選択されたアラビア語が適用される。",...a.parameters?.docs?.description}}};const R=["BilingualTopics","TopicNameFallback","MissingTopicNameHidden","ArabicQuestionReview"];export{a as ArabicQuestionReview,e as BilingualTopics,n as MissingTopicNameHidden,r as TopicNameFallback,R as __namedExportsOrder,y as default};
