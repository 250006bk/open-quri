import{j as E}from"./iframe-xfno1bAX.js";import{A as O}from"./AnnotationsPanel-CM0V8Wyk.js";import"./preload-helper-PPVm8Dsz.js";import"./button-kK-ZwjIn.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./bundle-mjs-Bbg69IUi.js";import"./utils-DFkqoX9a.js";import"./dialog-DzFMnVxH.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./x-BiS0nRQm.js";import"./createLucideIcon-Ct492c1d.js";import"./messages-B0j0kEfs.js";import"./circle-alert-wLQ8kWq0.js";import"./badge-Dc6QlFVH.js";import"./dropdown-menu-HixCCJCH.js";import"./index-CFw6dCR2.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./chevron-right-COMVHI1Q.js";import"./check-CYUNGfQE.js";import"./chevron-down-KclDewTk.js";import"./plus-C0xl0nXY.js";import"./loader-circle-DtwC3yXW.js";import"./trash-2-yqQ0htiZ.js";const{expect:a,fn:l,userEvent:v,within:c}=__STORYBOOK_MODULE_TEST__,R={kind:"pdf",documentId:"doc-ja",pageCount:12};function e(t,o,n,r,s="idle"){return{id:t,body:o,page:n==null?null:{documentId:"doc-ja",pageNumber:n},createdAt:r,saveStatus:s}}const S=[e("n-attention",`Attention のスコアは Q と K の内積。
√d_k で割るのは、次元が大きいと内積の分散が大きくなりすぎるため。`,12,"2026-11-26T09:00:00Z"),e("n-position","位置エンコーディングは埋め込みに足し算される（連結ではない）。",8,"2026-11-25T09:00:00Z"),e("n-exam","この章は試験に出そう。あとで読み返す。",3,"2026-11-24T09:00:00Z")],ce={title:"Components/annotations/AnnotationsPanel",component:O,tags:["autodocs"],parameters:{layout:"fullscreen",docs:{description:{component:"教材閲覧ページのサイドパネルの「メモ」タブ。どの付箋も本文をクリックするとそのまま書ける。新しい付箋は一番上の「付箋を作成」で追加する"}}},decorators:[t=>E.jsx("div",{className:"flex h-dvh justify-end bg-background",children:E.jsx("div",{className:"flex w-full flex-col border-border lg:w-90 lg:border-s",children:E.jsx(t,{})})})],args:{viewer:R,notes:S,sortOrder:"newest",onSortOrderChange:l(),onCreateNote:l(()=>"n-created"),onNoteChange:l(),onNoteBlur:l(),onNoteDelete:l(),onPageJump:l()}},d={},p={args:{sortOrder:"page",notes:[...S,{id:"n-en",body:"English version: the scaling factor keeps the softmax from saturating.",page:{documentId:"doc-en",pageNumber:5},createdAt:"2026-11-23T09:00:00Z",saveStatus:"idle"},e("n-nopage","ページを決めずに書いた付箋。",null,"2026-11-22T09:00:00Z")]}},m={args:{notes:[]}},g={args:{notes:[],loading:!0}},u={args:{notes:[],loadFailed:!0}},b={args:{notes:[e("f-limit-reached","上限に達した教材で書いた新しい付箋",2,"2026-11-28T09:00:00Z","limit_reached"),e("f-cannot-create","非公開になった教材で書いた新しい付箋",10,"2026-11-27T09:00:00Z","cannot_create"),e("f-unreachable","電波が切れている間に書いた内容",9,"2026-11-26T09:00:00Z","unreachable"),e("f-deleted","別のタブで消した付箋に書き足した内容",7,"2026-11-25T09:00:00Z","deleted"),e("f-forbidden","どのコースにも所属しなくなった後に書いた内容",5,"2026-11-24T09:00:00Z","forbidden"),e("f-invalid","サーバーが受け付けなかった内容",4,"2026-11-23T09:00:00Z","invalid")]}},y={args:{notes:[e("n-long","講義の書き起こしを貼り付けた長い付箋。".repeat(527),6,"2026-11-26T09:00:00Z")]},play:async({canvasElement:t})=>{const o=c(t).getByText(/10000字を超えているため保存できません/);o.scrollIntoView({block:"center"}),await a(o).toBeVisible()}},B={args:{notes:[e("n-plain",`# 見出しにはならない
**太字** にもならない
- 箇条書き
<b>文字</b>
https://example.com`,2,"2026-11-26T09:00:00Z")]}},x={args:{notes:[e("n-p30","差し替え前の 30 ページ目に書いた付箋。",30,"2026-11-26T09:00:00Z"),...S]},play:async({canvasElement:t})=>{const o=c(t).getByText("p.30（今の教材にはこのページがありません）"),n=o.closest("li"),[r,s,i,Z]=[o,c(n).getByRole("textbox",{name:"付箋"}),c(n).getByRole("button",{name:"付箋を削除"}),n].map(C=>C.getBoundingClientRect());await a(r.top).toBeGreaterThanOrEqual(s.bottom),await a(i.top).toBeGreaterThanOrEqual(s.bottom),await a(r.right).toBeLessThanOrEqual(i.left),await a(i.right).toBeLessThanOrEqual(Z.right)}},h={play:async({args:t,canvasElement:o})=>{const r=c(o).getByRole("button",{name:"p.12 へ移動"}),s=r.closest("li")?.firstElementChild,i=getComputedStyle(s).borderColor;await v.click(r),await a(t.onPageJump).toHaveBeenCalledWith(12),await a(getComputedStyle(s).borderColor).toBe(i),await v.click(c(s).getByRole("textbox",{name:"付箋"})),await a(getComputedStyle(s).borderColor).not.toBe(i)}},T={args:{viewer:{kind:"notebook"},notes:[e("nb-2","学習率を 0.001 に下げたら収束した。",null,"2026-11-26T09:00:00Z"),e("nb-1","前処理 → 学習 → 評価の順。あとで写経する。",null,"2026-11-25T09:00:00Z")]},play:async({canvasElement:t})=>{const o=c(t),n=o.getAllByRole("textbox",{name:"付箋"})[0].getBoundingClientRect(),r=o.getAllByRole("button",{name:"付箋を削除"})[0].getBoundingClientRect();await a(r.top).toBeGreaterThanOrEqual(n.bottom),await a(r.left).toBeGreaterThan(n.left+n.width/2)}},w={args:{notes:[e("n-rtl",`يحسب الانتباه التشابه بين الاستعلام والمفتاح.

クエリとキーの類似度を計算する。`,4,"2026-11-26T09:00:00Z")]}},f={play:async({canvasElement:t})=>{const o=c(t);await v.click(o.getAllByRole("button",{name:"付箋を削除"})[0]);const n=c(t.ownerDocument.body);await a(await n.findByRole("dialog",{name:"この付箋を削除しますか？"})).toBeVisible()}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:"{}",...d.parameters?.docs?.source},description:{story:"PDF の教材のメモの一覧（既定の新着順）。「p.12」などのページ表示を押すと、ビューアがそのページへ移動する",...d.parameters?.docs?.description}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    sortOrder: 'page',
    notes: [...SAMPLE_NOTES, {
      id: 'n-en',
      body: 'English version: the scaling factor keeps the softmax from saturating.',
      page: {
        documentId: 'doc-en',
        pageNumber: 5
      },
      createdAt: '2026-11-23T09:00:00Z',
      saveStatus: 'idle'
    }, sampleNote('n-nopage', 'ページを決めずに書いた付箋。', null, '2026-11-22T09:00:00Z')]
  }
}`,...p.parameters?.docs?.source},description:{story:"ページ順では、ページ番号の順に並ぶ。ページのない付箋と、別の言語のドキュメントで書いた付箋は末尾になる",...p.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    notes: []
  }
}`,...m.parameters?.docs?.source},description:{story:"まだメモがない教材。「付箋を作成」ボタンの下に、付箋の書き方の案内を表示する",...m.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    notes: [],
    loading: true
  }
}`,...g.parameters?.docs?.source},description:{story:"教材を開いた直後で、メモを読み込んでいる間。メモがないと誤解されないよう、メモがないときの案内は表示しない",...g.parameters?.docs?.description}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    notes: [],
    loadFailed: true
  }
}`,...u.parameters?.docs?.source},description:{story:"メモを読み込めなかったとき。メモが消えたと誤解されないよう、メモがないときの案内は表示しない（付箋の作成はできる）",...u.parameters?.docs?.description}}};b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    notes: [sampleNote('f-limit-reached', '上限に達した教材で書いた新しい付箋', 2, '2026-11-28T09:00:00Z', 'limit_reached'), sampleNote('f-cannot-create', '非公開になった教材で書いた新しい付箋', 10, '2026-11-27T09:00:00Z', 'cannot_create'), sampleNote('f-unreachable', '電波が切れている間に書いた内容', 9, '2026-11-26T09:00:00Z', 'unreachable'), sampleNote('f-deleted', '別のタブで消した付箋に書き足した内容', 7, '2026-11-25T09:00:00Z', 'deleted'), sampleNote('f-forbidden', 'どのコースにも所属しなくなった後に書いた内容', 5, '2026-11-24T09:00:00Z', 'forbidden'), sampleNote('f-invalid', 'サーバーが受け付けなかった内容', 4, '2026-11-23T09:00:00Z', 'invalid')]
  }
}`,...b.parameters?.docs?.source},description:{story:"保存できなかったときの理由。通信エラーとサーバー障害では自動で送り直す。それ以外（件数の上限に達した教材での作成を含む）では、理由を表示して入力を残す（コピーできる）",...b.parameters?.docs?.description}}};y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    notes: [sampleNote('n-long', '講義の書き起こしを貼り付けた長い付箋。'.repeat(527), 6, '2026-11-26T09:00:00Z')]
  },
  play: async ({
    canvasElement
  }) => {
    const message = within(canvasElement).getByText(/10000字を超えているため保存できません/);
    message.scrollIntoView({
      block: 'center'
    });
    await expect(message).toBeVisible();
  }
}`,...y.parameters?.docs?.source},description:{story:"本文は 10000 字まで。超えると超過した字数を表示し、超えている間は保存しない（本文は切り捨てない）",...y.parameters?.docs?.description}}};B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
  args: {
    notes: [sampleNote('n-plain', '# 見出しにはならない\\n**太字** にもならない\\n- 箇条書き\\n<b>文字</b>\\nhttps://example.com', 2, '2026-11-26T09:00:00Z')]
  }
}`,...B.parameters?.docs?.source},description:{story:"本文は装飾のないプレーンテキスト。記号、HTML のような文字列、URL、改行を、書いたとおりに表示する",...B.parameters?.docs?.description}}};x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  args: {
    notes: [sampleNote('n-p30', '差し替え前の 30 ページ目に書いた付箋。', 30, '2026-11-26T09:00:00Z'), ...SAMPLE_NOTES]
  },
  play: async ({
    canvasElement
  }) => {
    const label = within(canvasElement).getByText('p.30（今の教材にはこのページがありません）');
    const card = label.closest('li') as HTMLElement;
    const [labelBox, bodyBox, deleteBox, cardBox] = [label, within(card).getByRole('textbox', {
      name: '付箋'
    }), within(card).getByRole('button', {
      name: '付箋を削除'
    }), card].map(element => element.getBoundingClientRect());
    // ページ表示が長くて折り返しても、削除ボタンと重ならず、カードからもはみ出さない
    await expect(labelBox.top).toBeGreaterThanOrEqual(bodyBox.bottom);
    await expect(deleteBox.top).toBeGreaterThanOrEqual(bodyBox.bottom);
    await expect(labelBox.right).toBeLessThanOrEqual(deleteBox.left);
    await expect(deleteBox.right).toBeLessThanOrEqual(cardBox.right);
  }
}`,...x.parameters?.docs?.source},description:{story:"記録したページが今の PDF にない（差し替えでページが減ったなど）付箋。最終ページの番号に置き換えず、記録した番号を押せない状態で表示する",...x.parameters?.docs?.description}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  play: async ({
    args,
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    const chip = canvas.getByRole('button', {
      name: 'p.12 へ移動'
    });
    const card = chip.closest('li')?.firstElementChild as HTMLElement;
    const idleBorder = getComputedStyle(card).borderColor;
    await userEvent.click(chip);
    await expect(args.onPageJump).toHaveBeenCalledWith(12);
    await expect(getComputedStyle(card).borderColor).toBe(idleBorder);
    await userEvent.click(within(card).getByRole('textbox', {
      name: '付箋'
    }));
    await expect(getComputedStyle(card).borderColor).not.toBe(idleBorder);
  }
}`,...h.parameters?.docs?.source},description:{story:"ページ表示を押すと、そのページ番号で onPageJump を呼ぶ。カードの枠を強調するのは本文の欄にフォーカスがあるときだけで、ページ表示や削除ボタンを押しても強調しない",...h.parameters?.docs?.description}}};T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: {
    viewer: {
      kind: 'notebook'
    },
    notes: [sampleNote('nb-2', '学習率を 0.001 に下げたら収束した。', null, '2026-11-26T09:00:00Z'), sampleNote('nb-1', '前処理 → 学習 → 評価の順。あとで写経する。', null, '2026-11-25T09:00:00Z')]
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    const bodyBox = canvas.getAllByRole('textbox', {
      name: '付箋'
    })[0].getBoundingClientRect();
    const deleteBox = canvas.getAllByRole('button', {
      name: '付箋を削除'
    })[0].getBoundingClientRect();
    await expect(deleteBox.top).toBeGreaterThanOrEqual(bodyBox.bottom);
    await expect(deleteBox.left).toBeGreaterThan(bodyBox.left + bodyBox.width / 2);
  }
}`,...T.parameters?.docs?.source},description:{story:"Notebook の教材。ページがないため、ページ表示も並び順のプルダウンも表示しない（新着順で並ぶ）",...T.parameters?.docs?.description}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  args: {
    notes: [sampleNote('n-rtl', 'يحسب الانتباه التشابه بين الاستعلام والمفتاح.\\n\\nクエリとキーの類似度を計算する。', 4, '2026-11-26T09:00:00Z')]
  }
}`,...w.parameters?.docs?.source},description:{story:"本文は行ごとに、書いた言語の方向で表示する（アラビア語の段落は右から左、日本語の段落は左から右）",...w.parameters?.docs?.description}}};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getAllByRole('button', {
      name: '付箋を削除'
    })[0]);
    // Dialog は body 直下に portal されるため body から探す
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByRole('dialog', {
      name: 'この付箋を削除しますか？'
    })).toBeVisible();
  }
}`,...f.parameters?.docs?.source},description:{story:"付箋を削除する前に確認を表示する。「削除」を選んだときだけ付箋が消え、「キャンセル」なら残る",...f.parameters?.docs?.description}}};const ie=["Default","PageOrder","Empty","Loading","LoadFailed","SaveFailures","TooLong","PlainText","OutOfRangePage","PageJump","Notebook","MixedDirection","DeleteConfirm"];export{d as Default,f as DeleteConfirm,m as Empty,u as LoadFailed,g as Loading,w as MixedDirection,T as Notebook,x as OutOfRangePage,h as PageJump,p as PageOrder,B as PlainText,b as SaveFailures,y as TooLong,ie as __namedExportsOrder,ce as default};
