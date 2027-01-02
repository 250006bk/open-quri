import{j as e}from"./iframe-xfno1bAX.js";import{C as c}from"./citation-sources-W89NaPRi.js";import{C as i}from"./chat-message-CPWskrS-.js";import"./preload-helper-PPVm8Dsz.js";import"./collapsible-B7G-Vhlj.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./messages-B0j0kEfs.js";import"./chevron-down-KclDewTk.js";import"./createLucideIcon-Ct492c1d.js";import"./external-link-Ct0I2xKq.js";import"./file-text-lSFYS_L8.js";const v={title:"Components/ui/CitationSources",component:c,tags:["autodocs"],parameters:{layout:"padded"},decorators:[d=>e.jsx("div",{className:"mx-auto max-w-2xl",children:e.jsx(d,{})})]},p=[{title:"ニューラルネットワークの基礎",excerpt:"ニューラルネットワークは、生物の神経系を模した計算モデルです。",materialId:"550e8400-e29b-41d4-a716-446655440002",documentType:"file",pageNumber:5},{title:"深層学習入門 / スライド資料",excerpt:"多層パーセプトロンにおける誤差逆伝播法の原理を解説します。",materialId:"660e8400-e29b-41d4-a716-446655440003",documentType:"file",pageNumber:12},{title:"機械学習の数理",excerpt:"勾配降下法は、損失関数の最小化を目指す最適化手法であり…",materialId:"770e8400-e29b-41d4-a716-446655440004",documentType:"file"}],m=[{title:"第5回講義: Transformer",excerpt:"Attention機構は入力系列の各位置間の関連度を動的に計算する",materialId:"550e8400-e29b-41d4-a716-446655440004",documentType:"file",pageNumber:8},{title:"Attention Is All You Need - arXiv",excerpt:"We propose a new simple network architecture, the Transformer",materialId:"550e8400-e29b-41d4-a716-446655440014",documentType:"link",externalUrl:"https://arxiv.org/abs/1706.03762"},{title:"Transformer 解説 - Notion ノート",excerpt:"Self-Attention の直感的な解説と実装例",materialId:"550e8400-e29b-41d4-a716-446655440024",documentType:"link",externalUrl:"https://www.notion.so/transformer-notes"}],r={args:{sources:p}},t={args:{sources:m}},o={args:{sources:[{title:"Attention Is All You Need - arXiv",excerpt:"We propose a new simple network architecture, the Transformer",materialId:"550e8400-e29b-41d4-a716-446655440014",documentType:"link",externalUrl:"https://arxiv.org/abs/1706.03762"},{title:"Backpropagation - Notion ノート",excerpt:"誤差逆伝播法の直感的な解説",materialId:"550e8400-e29b-41d4-a716-446655440011",documentType:"link",externalUrl:"https://www.notion.so/backpropagation-notes"}]}},s={args:{sources:[p[0]]}},a={args:{sources:[]}},n={render:()=>e.jsxs("div",{className:"space-y-4",children:[e.jsx(i,{role:"user",children:"Attention 機構について教えて"}),e.jsxs(i,{role:"assistant",children:[e.jsx("p",{children:"Attention 機構は Transformer モデルの中核をなすメカニズムです。 入力系列の任意の位置間の関係を直接モデル化できます。"}),e.jsx(c,{sources:m})]})]})};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  args: {
    sources: fileOnlySources
  }
}`,...r.parameters?.docs?.source},description:{story:"FileDocument（PDF・Notebook）の引用元カードは、クリックで ContentPreviewDialog を開く",...r.parameters?.docs?.description}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    sources: mixedSources
  }
}`,...t.parameters?.docs?.source},description:{story:"FileDocument はクリックでプレビューし、LinkDocument は別タブで開く",...t.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    sources: [{
      title: 'Attention Is All You Need - arXiv',
      excerpt: 'We propose a new simple network architecture, the Transformer',
      materialId: '550e8400-e29b-41d4-a716-446655440014',
      documentType: 'link' as const,
      externalUrl: 'https://arxiv.org/abs/1706.03762'
    }, {
      title: 'Backpropagation - Notion ノート',
      excerpt: '誤差逆伝播法の直感的な解説',
      materialId: '550e8400-e29b-41d4-a716-446655440011',
      documentType: 'link' as const,
      externalUrl: 'https://www.notion.so/backpropagation-notes'
    }]
  }
}`,...o.parameters?.docs?.source},description:{story:"LinkDocument のみの引用元（すべて別タブで開く）",...o.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    sources: [fileOnlySources[0]]
  }
}`,...s.parameters?.docs?.source},description:{story:"引用元が1件の場合。トリガーのラベルは「1件の引用元」",...s.parameters?.docs?.description}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    sources: []
  }
}`,...a.parameters?.docs?.source},description:{story:"引用元が空の場合は何も表示しない",...a.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  render: () => <div className="space-y-4">
      <ChatMessage role="user">Attention 機構について教えて</ChatMessage>
      <ChatMessage role="assistant">
        <p>
          Attention 機構は Transformer モデルの中核をなすメカニズムです。
          入力系列の任意の位置間の関係を直接モデル化できます。
        </p>
        <CitationSources sources={mixedSources} />
      </ChatMessage>
    </div>
}`,...n.parameters?.docs?.source},description:{story:"アシスタントメッセージの中に、FileDocument と LinkDocument が混在する引用元を出す",...n.parameters?.docs?.description}}};const M=["FileDocumentSources","MixedDocumentTypes","LinkDocumentSources","SingleSource","NoSources","InChatMessageWithMixedTypes"];export{r as FileDocumentSources,n as InChatMessageWithMixedTypes,o as LinkDocumentSources,t as MixedDocumentTypes,a as NoSources,s as SingleSource,M as __namedExportsOrder,v as default};
