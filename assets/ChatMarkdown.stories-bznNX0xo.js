import{j as t,r as k}from"./iframe-xfno1bAX.js";import{C as m}from"./chat-markdown-CQt7ZgPa.js";import"./preload-helper-PPVm8Dsz.js";import"./react-error-boundary--mX8LAXE.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./messages-B0j0kEfs.js";import"./createLucideIcon-Ct492c1d.js";import"./check-CYUNGfQE.js";import"./copy-DYv7OeWE.js";const{expect:c,userEvent:C}=__STORYBOOK_MODULE_TEST__,A={title:"Components/ui/ChatMarkdown",component:m,tags:["autodocs"],parameters:{layout:"padded"}},h=[{title:"空行のない箇条書き",markdown:`- عنصر عربي
- English item`},{title:"段落を含む箇条書き",markdown:`- عنصر عربي

- English item`},{title:"英語から始まる箇条書き",markdown:`- English item

- عنصر عربي`},{title:"空行のない番号付きリスト",markdown:`1. عنصر عربي
2. English item`},{title:"段落を含む番号付きリスト",markdown:`1. عنصر عربي

2. English item`},{title:"言語の異なる入れ子リスト",markdown:`- عنصر عربي
  - English nested item
- English item
  - عنصر متداخل`},{title:"同じ項目の異なる言語の段落",markdown:`- English paragraph

  فقرة عربية لاحقة`,itemDirections:["ltr"],paragraphDirections:["ltr","rtl"]},{title:"アラビア語の見出しだけの項目",markdown:`-
  ### عنوان عربي`,itemDirections:["rtl"],headingDirections:["rtl"]},{title:"英語の次にアラビア語の見出しだけを置く項目",markdown:`- English item
- ## عنوان عربي`,itemDirections:["ltr","rtl"],headingDirections:["rtl"]}];function T(){const[r,a]=k.useState("ltr");return t.jsxs("div",{dir:r,className:"mx-auto max-w-2xl space-y-6",children:[t.jsxs("div",{className:"flex gap-2",children:[t.jsx("button",{type:"button",onClick:()=>a("ltr"),children:"LTR"}),t.jsx("button",{type:"button",onClick:()=>a("rtl"),children:"RTL"})]}),h.map(({title:e,markdown:d})=>t.jsxs("section",{"aria-label":e,children:[t.jsx("h2",{children:e}),t.jsx("div",{className:"chat-markdown",children:t.jsx(m,{children:d})})]},e))]})}const o={render:()=>t.jsx(T,{}),play:async({canvas:r,canvasElement:a})=>{const e=a.ownerDocument.defaultView;for(const d of["LTR","RTL"]){await C.click(r.getByRole("button",{name:d}));for(const{title:g,itemDirections:x,paragraphDirections:w,headingDirections:u}of h){const D=r.getByRole("region",{name:g});for(const[f,i]of[...D.querySelectorAll("li")].entries()){const y=[...i.childNodes].filter(n=>!(n instanceof e.HTMLElement&&n.matches("ul, ol"))).map(n=>n.textContent).join("").trim(),s=x?.[f]??(y.startsWith("English")?"ltr":"rtl");await c(e.getComputedStyle(i).direction).toBe(s),await c(e.getComputedStyle(i,"::marker").direction).toBe(s);const E=i.querySelectorAll(":scope > p");for(const[n,l]of[...E].entries()){const p=w?.[n]??s;await c(e.getComputedStyle(l).direction).toBe(p)}const S=i.querySelectorAll(":scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6");for(const[n,l]of[...S].entries()){const p=u?.[n]??s;await c(e.getComputedStyle(l).direction).toBe(p)}}}}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <MixedDirectionListsStory />,
  play: async ({
    canvas,
    canvasElement
  }) => {
    const window = canvasElement.ownerDocument.defaultView!;
    for (const direction of ['LTR', 'RTL']) {
      await userEvent.click(canvas.getByRole('button', {
        name: direction
      }));
      for (const {
        title,
        itemDirections,
        paragraphDirections,
        headingDirections
      } of listCases) {
        const section = canvas.getByRole('region', {
          name: title
        });
        for (const [itemIndex, item] of [...section.querySelectorAll('li')].entries()) {
          const ownText = [...item.childNodes].filter(child => !(child instanceof window.HTMLElement && child.matches('ul, ol'))).map(child => child.textContent).join('').trim();
          const expectedDirection = itemDirections?.[itemIndex] ?? (ownText.startsWith('English') ? 'ltr' : 'rtl');
          await expect(window.getComputedStyle(item).direction).toBe(expectedDirection);
          await expect(window.getComputedStyle(item, '::marker').direction).toBe(expectedDirection);
          const paragraphs = item.querySelectorAll(':scope > p');
          for (const [paragraphIndex, paragraph] of [...paragraphs].entries()) {
            const paragraphDirection = paragraphDirections?.[paragraphIndex] ?? expectedDirection;
            await expect(window.getComputedStyle(paragraph).direction).toBe(paragraphDirection);
          }
          const headings = item.querySelectorAll(':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6');
          for (const [headingIndex, heading] of [...headings].entries()) {
            const headingDirection = headingDirections?.[headingIndex] ?? expectedDirection;
            await expect(window.getComputedStyle(heading).direction).toBe(headingDirection);
          }
        }
      }
    }
  }
}`,...o.parameters?.docs?.source},description:{story:"UI 言語や最初の項目に左右されず、各項目の本文とマーカーを同じ方向で読む。",...o.parameters?.docs?.description}}};const N=["MixedDirectionLists"];export{o as MixedDirectionLists,N as __namedExportsOrder,A as default};
