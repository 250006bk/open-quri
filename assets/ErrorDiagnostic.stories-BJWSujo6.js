import{j as t}from"./iframe-xfno1bAX.js";import{E as i}from"./ErrorDiagnostic-B1qInUTn.js";import"./preload-helper-PPVm8Dsz.js";import"./button-kK-ZwjIn.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./utils-DFkqoX9a.js";import"./messages-B0j0kEfs.js";const D={title:"Components/ErrorDiagnostic",component:i,parameters:{layout:"centered"},decorators:[a=>t.jsx("div",{className:"w-full max-w-sm",children:t.jsx(a,{})})],tags:["autodocs"]},r={args:{errorDetail:"TypeError: Failed to fetch"}},e={args:{errorDetail:"api 500: Internal Server Error"}},o={args:{errorDetail:"auth consent_required: Consent required"}},s={args:{errorDetail:null}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: 'TypeError: Failed to fetch'
  }
}`,...r.parameters?.docs?.source},description:{story:"ネットワーク / CORS の例外 (API 未到達)",...r.parameters?.docs?.description}}};e.parameters={...e.parameters,docs:{...e.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: 'api 500: Internal Server Error'
  }
}`,...e.parameters?.docs?.source},description:{story:"API に到達し HTTP エラー応答が返ったケース",...e.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: 'auth consent_required: Consent required'
  }
}`,...o.parameters?.docs?.source},description:{story:"ログインのトークン取得 / 認証コールバック失敗",...o.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: null
  }
}`,...s.parameters?.docs?.source},description:{story:"診断コードが無い場合は何も描画しない",...s.parameters?.docs?.description}}};const y=["NetworkError","ApiError","AuthError","Empty"];export{e as ApiError,o as AuthError,s as Empty,r as NetworkError,y as __namedExportsOrder,D as default};
