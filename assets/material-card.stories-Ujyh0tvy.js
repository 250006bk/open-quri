import{j as r}from"./iframe-xfno1bAX.js";import{m as p,M as U}from"./material-card-story-data-ooDR2wOx.js";import"./preload-helper-PPVm8Dsz.js";import"./tooltip-BRi5C8nr.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./messages-B0j0kEfs.js";import"./circle-alert-wLQ8kWq0.js";import"./createLucideIcon-Ct492c1d.js";import"./external-link-Ct0I2xKq.js";import"./file-text-lSFYS_L8.js";const{expect:e,fn:R,userEvent:o,waitFor:S,within:D}=__STORYBOOK_MODULE_TEST__,Q={title:"Components/material/MaterialCard",component:U,tags:["autodocs"],decorators:[a=>r.jsx("div",{className:"w-[320px] p-4",children:r.jsx(a,{})})],args:{title:"第1回 講義スライド",documentType:"file",fileType:"pdf",thumbnailUrl:null}},u={args:{thumbnailUrl:p}},g={},y={args:{title:"演習ノートブック",fileType:"ipynb",thumbnailUrl:p}},h={args:{title:"授業の補足資料",fileType:"txt"}},w={args:{title:"演習の集計表",fileType:"xlsx"}},T={args:{title:"レポートのひな形",fileType:"docx"}},n={args:{thumbnailUrl:p,description:"PDF",detail:r.jsx("time",{dateTime:"2026-12-06T14:30:00+09:00",children:"最終更新: 2026/12/06 14:30"})}},B={args:{title:"参考文献一覧",documentType:"link",fileType:null,thumbnailUrl:p}},C=R(),v=R(),t={args:{thumbnailUrl:p,onClick:C,actions:r.jsx("button",{type:"button","aria-label":"ダウンロード",onClick:v,children:"保存"})},play:async({canvas:a})=>{await o.click(a.getByRole("button",{name:"ダウンロード"})),await e(v).toHaveBeenCalledTimes(1),await e(C).not.toHaveBeenCalled()}},i={args:{...t.args,title:"第1回 機械学習の基礎から応用までの講義スライドと演習の補足資料"},decorators:[a=>r.jsx("div",{className:"pt-24",children:r.jsx(a,{})})],play:async({canvas:a,canvasElement:b,args:x})=>{const d=a.getByText(x.title),m=D(b.ownerDocument.body);await o.hover(d),await e(await m.findByRole("tooltip")).toHaveTextContent(x.title);const f=b.ownerDocument.querySelector('[data-slot="tooltip-content"]'),k=d.closest("[data-card-body]").getBoundingClientRect(),E=f.getBoundingClientRect();await e(Math.abs((E.left+E.right-k.left-k.right)/2)).toBeLessThan(1),await e(f.getBoundingClientRect().bottom).toBeLessThan(d.getBoundingClientRect().top),await o.unhover(d),await S(()=>e(m.queryByRole("tooltip")).not.toBeInTheDocument()),await o.click(a.getByRole("button",{name:"ダウンロード"})),await e(v).toHaveBeenCalledTimes(1),await e(C).not.toHaveBeenCalled(),await o.tab({shift:!0}),await e(await m.findByRole("tooltip")).toHaveTextContent(x.title),await o.keyboard("{Escape}"),await S(()=>e(m.queryByRole("tooltip")).not.toBeInTheDocument()),await o.keyboard("{Enter}"),await e(C).toHaveBeenCalledTimes(1),await e(v).toHaveBeenCalledTimes(1)}},s={args:{...t.args,title:"Introduction to Machine Learning: Foundations, Practical Applications and Supplementary Exercises"}},c={args:{...t.args,title:"MachineLearningFoundationsAndPracticalApplicationsSupplementaryExercises2026.pdf"}},l={args:{...t.args,title:"教材"}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    thumbnailUrl: mockPdfCoverUrl
  }
}`,...u.parameters?.docs?.source}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:"{}",...g.parameters?.docs?.source}}};y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    title: '演習ノートブック',
    fileType: 'ipynb',
    thumbnailUrl: mockPdfCoverUrl
  }
}`,...y.parameters?.docs?.source}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    title: '授業の補足資料',
    fileType: 'txt'
  }
}`,...h.parameters?.docs?.source}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  args: {
    title: '演習の集計表',
    fileType: 'xlsx'
  }
}`,...w.parameters?.docs?.source}}};T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'レポートのひな形',
    fileType: 'docx'
  }
}`,...T.parameters?.docs?.source}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    thumbnailUrl: mockPdfCoverUrl,
    description: 'PDF',
    detail: <time dateTime="2026-12-06T14:30:00+09:00">最終更新: 2026/12/06 14:30</time>
  }
}`,...n.parameters?.docs?.source},description:{story:"説明の下に補足情報（最終更新日時など）を 2 行目として出す。",...n.parameters?.docs?.description}}};B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
  args: {
    title: '参考文献一覧',
    documentType: 'link',
    fileType: null,
    thumbnailUrl: mockPdfCoverUrl
  }
}`,...B.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    thumbnailUrl: mockPdfCoverUrl,
    onClick: onCardClick,
    actions: <button type="button" aria-label="ダウンロード" onClick={onDownload}>
        保存
      </button>
  },
  play: async ({
    canvas
  }) => {
    await userEvent.click(canvas.getByRole('button', {
      name: 'ダウンロード'
    }));
    await expect(onDownload).toHaveBeenCalledTimes(1);
    await expect(onCardClick).not.toHaveBeenCalled();
  }
}`,...t.parameters?.docs?.source},description:{story:"操作ボタンのクリックをカード本体へ伝播すると、意図しない画面遷移が起きる。",...t.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    ...WithAction.args,
    title: '第1回 機械学習の基礎から応用までの講義スライドと演習の補足資料'
  },
  decorators: [
  // Vitest では layout: 'centered' が効かずカードが上端に寄り Tooltip が下に反転するため、上に余白を取る
  Story => <div className="pt-24">
        <Story />
      </div>],
  play: async ({
    canvas,
    canvasElement,
    args
  }) => {
    const title = canvas.getByText(args.title);
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.hover(title);
    await expect(await page.findByRole('tooltip')).toHaveTextContent(args.title);
    const tooltip = canvasElement.ownerDocument.querySelector('[data-slot="tooltip-content"]')!;
    const cardBounds = title.closest('[data-card-body]')!.getBoundingClientRect();
    const tooltipBounds = tooltip.getBoundingClientRect();
    await expect(Math.abs((tooltipBounds.left + tooltipBounds.right - cardBounds.left - cardBounds.right) / 2)).toBeLessThan(1);
    await expect(tooltip.getBoundingClientRect().bottom).toBeLessThan(title.getBoundingClientRect().top);
    await userEvent.unhover(title);
    await waitFor(() => expect(page.queryByRole('tooltip')).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole('button', {
      name: 'ダウンロード'
    }));
    await expect(onDownload).toHaveBeenCalledTimes(1);
    await expect(onCardClick).not.toHaveBeenCalled();
    await userEvent.tab({
      shift: true
    });
    await expect(await page.findByRole('tooltip')).toHaveTextContent(args.title);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('tooltip')).not.toBeInTheDocument());
    await userEvent.keyboard('{Enter}');
    await expect(onCardClick).toHaveBeenCalledTimes(1);
    await expect(onDownload).toHaveBeenCalledTimes(1);
  }
}`,...i.parameters?.docs?.source},description:{story:"長い教材名を1行で表示し、ホバーやキーボードで全文を確認する。",...i.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    ...WithAction.args,
    title: 'Introduction to Machine Learning: Foundations, Practical Applications and Supplementary Exercises'
  }
}`,...s.parameters?.docs?.source},description:{story:"英語の長い題名も、単語の区切りを含めて全文を確認できる。",...s.parameters?.docs?.description}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    ...WithAction.args,
    title: 'MachineLearningFoundationsAndPracticalApplicationsSupplementaryExercises2026.pdf'
  }
}`,...c.parameters?.docs?.source},description:{story:"空白のない長い教材名も、全文表示ではカード幅に縛られず読める。",...c.parameters?.docs?.description}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    ...WithAction.args,
    title: '教材'
  }
}`,...l.parameters?.docs?.source},description:{story:"幅に収まる短い題名は、そのまま表示する。",...l.parameters?.docs?.description}}};const X=["PdfWithCover","PdfWithoutCover","Notebook","TextFile","ExcelFile","WordFile","WithDetail","ExternalLinkMaterial","WithAction","LongJapaneseTitle","LongEnglishTitle","LongUnbrokenTitle","ShortTitle"];export{w as ExcelFile,B as ExternalLinkMaterial,s as LongEnglishTitle,i as LongJapaneseTitle,c as LongUnbrokenTitle,y as Notebook,u as PdfWithCover,g as PdfWithoutCover,l as ShortTitle,h as TextFile,t as WithAction,n as WithDetail,T as WordFile,X as __namedExportsOrder,Q as default};
