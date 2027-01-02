import{j as e}from"./iframe-xfno1bAX.js";import{B as r}from"./badge-Dc6QlFVH.js";import{c as m}from"./createLucideIcon-Ct492c1d.js";import{C as p}from"./clock-Bd4XqMiv.js";import{T as u}from"./triangle-alert-CZscFkCK.js";import"./preload-helper-PPVm8Dsz.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./utils-DFkqoX9a.js";const g=[["path",{d:"M21.801 10A10 10 0 1 1 17 3.335",key:"yps3ct"}],["path",{d:"m9 11 3 3L22 4",key:"1pflzl"}]],d=m("circle-check-big",g),A={title:"UI/Badge",component:r,tags:["autodocs"],argTypes:{variant:{control:"select",options:["default","secondary","destructive","outline"]}}},a={args:{children:"公開中"}},s={args:{variant:"secondary",children:"下書き"}},t={args:{variant:"destructive",children:"期限切れ"}},n={args:{variant:"outline",children:"任意"}},c={render:l=>e.jsxs(r,{...l,children:[e.jsx(d,{})," 完了"]})},o={render:()=>e.jsxs("div",{className:"flex flex-wrap items-center gap-3",children:[e.jsx(r,{variant:"default",children:"公開中"}),e.jsx(r,{variant:"secondary",children:"下書き"}),e.jsx(r,{variant:"destructive",children:"期限切れ"}),e.jsx(r,{variant:"outline",children:"任意"})]})},i={render:()=>e.jsxs("div",{className:"flex flex-wrap items-center gap-3",children:[e.jsxs(r,{variant:"default",children:[e.jsx(d,{})," 受講済み"]}),e.jsxs(r,{variant:"secondary",children:[e.jsx(p,{})," 進行中"]}),e.jsxs(r,{variant:"destructive",children:[e.jsx(u,{})," 未提出"]})]})};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    children: '公開中'
  }
}`,...a.parameters?.docs?.source}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'secondary',
    children: '下書き'
  }
}`,...s.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'destructive',
    children: '期限切れ'
  }
}`,...t.parameters?.docs?.source}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'outline',
    children: '任意'
  }
}`,...n.parameters?.docs?.source}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  render: args => <Badge {...args}>
      <CheckCircle /> 完了
    </Badge>
}`,...c.parameters?.docs?.source}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <div className="flex flex-wrap items-center gap-3">
      <Badge variant="default">公開中</Badge>
      <Badge variant="secondary">下書き</Badge>
      <Badge variant="destructive">期限切れ</Badge>
      <Badge variant="outline">任意</Badge>
    </div>
}`,...o.parameters?.docs?.source}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  render: () => <div className="flex flex-wrap items-center gap-3">
      <Badge variant="default">
        <CheckCircle /> 受講済み
      </Badge>
      <Badge variant="secondary">
        <Clock /> 進行中
      </Badge>
      <Badge variant="destructive">
        <AlertTriangle /> 未提出
      </Badge>
    </div>
}`,...i.parameters?.docs?.source}}};const N=["Default","Secondary","Destructive","Outline","WithIcon","AllVariants","LectureStatus"];export{o as AllVariants,a as Default,t as Destructive,i as LectureStatus,n as Outline,s as Secondary,c as WithIcon,N as __namedExportsOrder,A as default};
