import{j as e}from"./iframe-xfno1bAX.js";import{I as r}from"./input-B_pC-Ius.js";import{L as a}from"./label--F58oxvM.js";import{T as p}from"./textarea-CAQs1Gsi.js";import{M as h}from"./mail-D29k6B1i.js";import{S as x}from"./search-B35cVT7G.js";import"./preload-helper-PPVm8Dsz.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./index-QTrI3xGD.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-Gt7yKLt6.js";import"./createLucideIcon-Ct492c1d.js";const W={title:"UI/Input",component:r,tags:["autodocs"],parameters:{layout:"centered"},decorators:[u=>e.jsx("div",{className:"w-80",children:e.jsx(u,{})})]},s={args:{placeholder:"メールアドレス"}},l={render:()=>e.jsxs("div",{className:"grid gap-2",children:[e.jsx(a,{htmlFor:"email",children:"メールアドレス"}),e.jsx(r,{id:"email",type:"email",placeholder:"you@example.com"})]})},i={args:{placeholder:"編集不可",disabled:!0}},o={render:()=>e.jsxs("div",{className:"relative",children:[e.jsx(x,{className:"text-secondary-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2"}),e.jsx(r,{className:"pl-9",placeholder:"検索..."})]})},d={render:()=>e.jsxs("div",{className:"grid gap-2",children:[e.jsx(a,{htmlFor:"file",children:"ファイル"}),e.jsx(r,{id:"file",type:"file"})]})},t={render:()=>e.jsxs("div",{className:"grid gap-2",children:[e.jsx(a,{htmlFor:"email-invalid",children:"メールアドレス"}),e.jsx(r,{id:"email-invalid",type:"email","aria-invalid":"true",defaultValue:"invalid"}),e.jsx("p",{className:"text-destructive text-sm",children:"有効なメールアドレスを入力してください"})]})},m={render:()=>e.jsxs("div",{className:"grid gap-2",children:[e.jsx(a,{htmlFor:"message",children:"メッセージ"}),e.jsx(p,{id:"message",placeholder:"ここに入力..."})]})},c={render:()=>e.jsx(p,{placeholder:"編集不可",disabled:!0})},n={render:()=>e.jsxs("div",{className:"grid gap-4",children:[e.jsxs("div",{className:"grid gap-2",children:[e.jsx(a,{htmlFor:"form-name",children:"名前"}),e.jsx(r,{id:"form-name",placeholder:"松尾 太郎"})]}),e.jsxs("div",{className:"grid gap-2",children:[e.jsx(a,{htmlFor:"form-email",children:"メールアドレス"}),e.jsxs("div",{className:"relative",children:[e.jsx(h,{className:"text-secondary-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2"}),e.jsx(r,{id:"form-email",type:"email",className:"pl-9",placeholder:"you@example.com"})]})]}),e.jsxs("div",{className:"grid gap-2",children:[e.jsx(a,{htmlFor:"form-bio",children:"自己紹介"}),e.jsx(p,{id:"form-bio",placeholder:"自己紹介を入力..."})]})]})};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    placeholder: 'メールアドレス'
  }
}`,...s.parameters?.docs?.source}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  render: () => <div className="grid gap-2">
      <Label htmlFor="email">メールアドレス</Label>
      <Input id="email" type="email" placeholder="you@example.com" />
    </div>
}`,...l.parameters?.docs?.source}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    placeholder: '編集不可',
    disabled: true
  }
}`,...i.parameters?.docs?.source}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <div className="relative">
      <Search className="text-secondary-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
      <Input className="pl-9" placeholder="検索..." />
    </div>
}`,...o.parameters?.docs?.source}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  render: () => <div className="grid gap-2">
      <Label htmlFor="file">ファイル</Label>
      <Input id="file" type="file" />
    </div>
}`,...d.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  render: () => <div className="grid gap-2">
      <Label htmlFor="email-invalid">メールアドレス</Label>
      <Input id="email-invalid" type="email" aria-invalid="true" defaultValue="invalid" />
      <p className="text-destructive text-sm">有効なメールアドレスを入力してください</p>
    </div>
}`,...t.parameters?.docs?.source}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  render: () => <div className="grid gap-2">
      <Label htmlFor="message">メッセージ</Label>
      <Textarea id="message" placeholder="ここに入力..." />
    </div>
}`,...m.parameters?.docs?.source}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  render: () => <Textarea placeholder="編集不可" disabled />
}`,...c.parameters?.docs?.source}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  render: () => <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="form-name">名前</Label>
        <Input id="form-name" placeholder="松尾 太郎" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="form-email">メールアドレス</Label>
        <div className="relative">
          <Mail className="text-secondary-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <Input id="form-email" type="email" className="pl-9" placeholder="you@example.com" />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="form-bio">自己紹介</Label>
        <Textarea id="form-bio" placeholder="自己紹介を入力..." />
      </div>
    </div>
}`,...n.parameters?.docs?.source}}};const M=["Default","WithLabel","Disabled","WithIcon","File","Invalid","TextareaDefault","TextareaDisabled","FormExample"];export{s as Default,i as Disabled,d as File,n as FormExample,t as Invalid,m as TextareaDefault,c as TextareaDisabled,o as WithIcon,l as WithLabel,M as __namedExportsOrder,W as default};
