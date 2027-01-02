import{j as r}from"./iframe-xfno1bAX.js";import{B as c}from"./button-kK-ZwjIn.js";import{E as l}from"./ErrorDiagnostic-B1qInUTn.js";import{u as m}from"./messages-B0j0kEfs.js";import{C as p}from"./circle-alert-wLQ8kWq0.js";import{R as d}from"./rotate-ccw-DQB4TFNP.js";import"./preload-helper-PPVm8Dsz.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./utils-DFkqoX9a.js";import"./createLucideIcon-Ct492c1d.js";function u({errorDetail:i,onRetry:n}){const a=m();return r.jsx("div",{className:"flex min-h-dvh items-center justify-center px-4",children:r.jsxs("div",{className:"flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-card p-6 text-center",children:[r.jsx(p,{className:"size-8 text-destructive"}),r.jsxs("div",{className:"space-y-1",children:[r.jsx("p",{className:"text-xl font-semibold",children:a("auth_ensure_user_failed_title")}),r.jsx("p",{className:"text-sm leading-relaxed text-secondary-foreground",children:a("auth_ensure_user_failed_description")})]}),r.jsx(l,{errorDetail:i}),r.jsxs(c,{className:"w-full",onClick:n,children:[r.jsx(d,{className:"size-4"}),a("errors_retry_button")]})]})})}const C={title:"Screen/EnsureUserErrorScreen",component:u,parameters:{layout:"fullscreen"},args:{onRetry:()=>alert("再試行")},tags:["autodocs"]},e={args:{errorDetail:"TypeError: Failed to fetch"}},s={args:{errorDetail:"api 500: Internal Server Error"}},t={args:{errorDetail:"auth consent_required: Consent required"}},o={args:{errorDetail:null}};e.parameters={...e.parameters,docs:{...e.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: 'TypeError: Failed to fetch'
  }
}`,...e.parameters?.docs?.source},description:{story:"ネットワーク / CORS による失敗 (fetch 自体が throw)。API に到達できていないケース",...e.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: 'api 500: Internal Server Error'
  }
}`,...s.parameters?.docs?.source},description:{story:"API には到達したが HTTP エラー応答が返ったケース",...s.parameters?.docs?.description}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: 'auth consent_required: Consent required'
  }
}`,...t.parameters?.docs?.source},description:{story:"Auth0 のトークン取得に失敗したケース (consent 未付与 / Cookie ブロック等)",...t.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    errorDetail: null
  }
}`,...o.parameters?.docs?.source},description:{story:"診断コードが取得できなかった場合 (診断ブロックは非表示)",...o.parameters?.docs?.description}}};const v=["NetworkError","ApiError","AuthError","WithoutDetail"];export{s as ApiError,t as AuthError,e as NetworkError,o as WithoutDetail,v as __namedExportsOrder,C as default};
