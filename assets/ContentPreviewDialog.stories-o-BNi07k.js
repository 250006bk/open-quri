import{j as t,r as u}from"./iframe-xfno1bAX.js";import{B as x}from"./button-kK-ZwjIn.js";import{C as m}from"./content-preview-dialog-CfkAQse6.js";import"./preload-helper-PPVm8Dsz.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./utils-DFkqoX9a.js";import"./dialog-DzFMnVxH.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./x-BiS0nRQm.js";import"./createLucideIcon-Ct492c1d.js";const{expect:y,userEvent:E,within:g}=__STORYBOOK_MODULE_TEST__;function i({buttonLabel:e="引用元を確認",...s}){const[l,p]=u.useState(!1);return t.jsxs(t.Fragment,{children:[t.jsx(x,{variant:"outline",onClick:()=>p(!0),children:e}),t.jsx(m,{...s,open:l,onOpenChange:p})]})}const I={title:"Components/chat/ContentPreviewDialog",component:m,tags:["autodocs"],parameters:{layout:"centered"}},a="第1回_DL2026S_人工知能の概要とディープラーニングの意義_DL不可",c=t.jsx("div",{className:"flex h-[60vh] items-center justify-center text-sm text-muted-foreground",children:"PDF教材プレビュー"});function d({text:e}){return t.jsx("blockquote",{className:"max-h-32 w-full overflow-y-auto border-l-2 border-muted-foreground/30 pl-3 text-sm text-foreground",children:e})}const r={render:()=>t.jsx(i,{title:a,preview:c,actions:t.jsx(d,{text:"人工知能の概要と、社会での活用事例を説明します。"})})},o={render:()=>t.jsx(i,{title:a,preview:c,actions:t.jsx(d,{text:"人工知能の概要と社会での活用事例を説明します。".repeat(20)})})},n={render:()=>t.jsx(i,{title:a,preview:c}),play:async({canvas:e})=>{await E.click(e.getByRole("button",{name:"引用元を確認"}));const s=g(document.body);await y(await s.findByText("PDF教材プレビュー")).toBeVisible()}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  render: () => <DialogStory title={TITLE} preview={preview} actions={<ExcerptBlock text="人工知能の概要と、社会での活用事例を説明します。" />} />
}`,...r.parameters?.docs?.source},description:{story:"引用元クリック時に、教材プレビューと短い引用箇所を確認できる",...r.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <DialogStory title={TITLE} preview={preview} actions={<ExcerptBlock text={'人工知能の概要と社会での活用事例を説明します。'.repeat(20)} />} />
}`,...o.parameters?.docs?.source},description:{story:"引用箇所が長い場合も、ダイアログ内でスクロールして確認できる",...o.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  render: () => <DialogStory title={TITLE} preview={preview} />,
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getByRole('button', {
      name: '引用元を確認'
    }));
    // ダイアログは portal で描画されるため document.body から探す
    const body = within(document.body);
    await expect(await body.findByText('PDF教材プレビュー')).toBeVisible();
  }
}`,...n.parameters?.docs?.source},description:{story:"抜粋の無い引用元では actions を渡さないので、フッターごと描画されない",...n.parameters?.docs?.description}}};const R=["WithShortExcerpt","WithLongExcerpt","WithoutExcerpt"];export{o as WithLongExcerpt,r as WithShortExcerpt,n as WithoutExcerpt,R as __namedExportsOrder,I as default};
