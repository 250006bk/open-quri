import{j as e}from"./iframe-xfno1bAX.js";import{B as r}from"./button-kK-ZwjIn.js";import{P as x}from"./plus-C0xl0nXY.js";import{L as B}from"./loader-circle-DtwC3yXW.js";import{M as S}from"./mail-D29k6B1i.js";import"./preload-helper-PPVm8Dsz.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./utils-DFkqoX9a.js";import"./createLucideIcon-Ct492c1d.js";const N={title:"UI/Button",component:r,tags:["autodocs"],argTypes:{variant:{control:"select",options:["default","destructive","outline","secondary","ghost","link"]},size:{control:"select",options:["default","sm","lg","icon","icon-sm","icon-lg"]}}},s={args:{children:"Button"}},n={args:{variant:"destructive",children:"Delete"}},t={args:{variant:"outline",children:"Outline"}},o={args:{variant:"secondary",children:"Secondary"}},i={args:{variant:"ghost",children:"Ghost"}},c={args:{variant:"link",children:"Link"}},l={args:{size:"sm",children:"Small"}},d={args:{size:"lg",children:"Large"}},u={args:{variant:"outline",size:"icon"},render:a=>e.jsx(r,{...a,children:e.jsx(x,{})})},m={render:a=>e.jsxs(r,{...a,children:[e.jsx(S,{})," Login with Email"]})},p={args:{disabled:!0},render:a=>e.jsxs(r,{...a,children:[e.jsx(B,{className:"animate-spin"})," Please wait"]})},g={args:{disabled:!0,children:"Disabled"}},h={render:()=>e.jsxs("div",{className:"flex flex-wrap items-center gap-4",children:[e.jsx(r,{variant:"default",children:"Default"}),e.jsx(r,{variant:"secondary",children:"Secondary"}),e.jsx(r,{variant:"destructive",children:"Destructive"}),e.jsx(r,{variant:"outline",children:"Outline"}),e.jsx(r,{variant:"ghost",children:"Ghost"}),e.jsx(r,{variant:"link",children:"Link"})]})},v={render:()=>e.jsxs("div",{className:"flex flex-wrap items-center gap-4",children:[e.jsx(r,{size:"sm",children:"Small"}),e.jsx(r,{size:"default",children:"Default"}),e.jsx(r,{size:"lg",children:"Large"}),e.jsx(r,{size:"icon",variant:"outline",children:e.jsx(x,{})})]})};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    children: 'Button'
  }
}`,...s.parameters?.docs?.source}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'destructive',
    children: 'Delete'
  }
}`,...n.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'outline',
    children: 'Outline'
  }
}`,...t.parameters?.docs?.source}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'secondary',
    children: 'Secondary'
  }
}`,...o.parameters?.docs?.source}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'ghost',
    children: 'Ghost'
  }
}`,...i.parameters?.docs?.source}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'link',
    children: 'Link'
  }
}`,...c.parameters?.docs?.source}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    size: 'sm',
    children: 'Small'
  }
}`,...l.parameters?.docs?.source}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    size: 'lg',
    children: 'Large'
  }
}`,...d.parameters?.docs?.source}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'outline',
    size: 'icon'
  },
  render: args => <Button {...args}>
      <Plus />
    </Button>
}`,...u.parameters?.docs?.source}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  render: args => <Button {...args}>
      <Mail /> Login with Email
    </Button>
}`,...m.parameters?.docs?.source}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true
  },
  render: args => <Button {...args}>
      <Loader2 className="animate-spin" /> Please wait
    </Button>
}`,...p.parameters?.docs?.source}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
    children: 'Disabled'
  }
}`,...g.parameters?.docs?.source}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  render: () => <div className="flex flex-wrap items-center gap-4">
      <Button variant="default">Default</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="destructive">Destructive</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="link">Link</Button>
    </div>
}`,...h.parameters?.docs?.source}}};v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  render: () => <div className="flex flex-wrap items-center gap-4">
      <Button size="sm">Small</Button>
      <Button size="default">Default</Button>
      <Button size="lg">Large</Button>
      <Button size="icon" variant="outline">
        <Plus />
      </Button>
    </div>
}`,...v.parameters?.docs?.source}}};const P=["Default","Destructive","Outline","Secondary","Ghost","Link","Small","Large","Icon","WithIcon","Loading","Disabled","AllVariants","AllSizes"];export{v as AllSizes,h as AllVariants,s as Default,n as Destructive,g as Disabled,i as Ghost,u as Icon,d as Large,c as Link,p as Loading,t as Outline,o as Secondary,l as Small,m as WithIcon,P as __namedExportsOrder,N as default};
