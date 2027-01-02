import{j as S}from"./iframe-xfno1bAX.js";import{m as k,l as T}from"./material-card-story-data-ooDR2wOx.js";import{L as W}from"./lecture-material-section-aITwbg_b.js";import"./preload-helper-PPVm8Dsz.js";import"./tooltip-BRi5C8nr.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BLoR3Rni.js";import"./index-BZWXbr8A.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./messages-B0j0kEfs.js";import"./circle-alert-wLQ8kWq0.js";import"./createLucideIcon-Ct492c1d.js";import"./external-link-Ct0I2xKq.js";import"./file-text-lSFYS_L8.js";import"./button-B2rGFe_P.js";import"./index-BP1BFjtu.js";import"./utils-XXeCU7TR.js";import"./dialog-DzFMnVxH.js";import"./index-DVaWjvrg.js";import"./index-BhxH1TTT.js";import"./x-BiS0nRQm.js";import"./material-list-card-C2Htbocw.js";import"./date-Qd_wuqcN.js";import"./check-CYUNGfQE.js";import"./loader-circle-DtwC3yXW.js";import"./download-Do2ALapw.js";const{expect:n}=__STORYBOOK_MODULE_TEST__,ue={title:"Components/screen/lecture/LectureMaterialSection",component:W,tags:["autodocs"],decorators:[a=>S.jsx("div",{className:"mx-auto w-full max-w-2xl p-6",children:S.jsx(a,{})})]},e={id:"mat-1",title:"講義スライド",documentType:"file",fileType:"pdf",thumbnailUrl:k,description:"PDF · 42ページ",externalUrl:null,isIndexingSkipped:!1,downloadable:!0},D={...e,id:"mat-3",title:"演習ノートブック",fileType:"ipynb",description:"Jupyter · 12セル"},f={...e,id:"mat-5",title:"事前読解テキスト",description:"PDF · 8ページ"},E={...e,id:"mat-6",title:"補足資料",description:"PDF · 3ページ"},v={...e,id:"mat-7",title:"配布不可の講義ノート",description:"PDF · 15ページ",downloadable:!1},r={id:"mat-2",title:"Attention Is All You Need",documentType:"link",fileType:null,thumbnailUrl:null,description:"外部リンク · 論文",externalUrl:"https://arxiv.org/abs/1706.03762",isIndexingSkipped:!1,downloadable:!1},B={...r,id:"mat-8",title:"学内共有フォルダ",description:"外部リンク",externalUrl:null},A=[e,f,D,E,v,r],l={args:{materials:[e,r,B]}},d={args:{materials:A,onDownloadMaterials:()=>{},onDownloadAllMaterials:()=>{}}},c={args:{materials:[e,v,r],onDownloadMaterials:()=>{}}},p={args:{materials:A,onDownloadMaterials:()=>{},downloadStates:{"mat-1":"started","mat-5":"downloading","mat-3":"queued","mat-6":"queued"}}},m={args:{materials:A,onDownloadMaterials:()=>{},downloadStates:{"mat-1":"started","mat-3":"error","mat-6":"error"},downloadErrorReasons:{"mat-3":"network","mat-6":"unavailable"}}},u={args:{materials:[{...e,id:"mat-1",documentId:"doc-en",title:"Lecture slides",description:"PDF"},{...r,id:"mat-2",description:"外部リンク"}],materialCardLayout:!0}},g={args:{materials:[e,r],showQuizUnavailableCard:!0}},I=[e,{...e,fileType:"ipynb"},{...r,isIndexingSkipped:!0}].map((a,o)=>({...a,id:`long-${o}`,title:T[o]})),w={args:{materials:I,materialCardLayout:!0,onDownloadMaterials:()=>{}}},y={args:{materials:[e,{...e,id:"skipped-pdf",isIndexingSkipped:!0},{...r,isIndexingSkipped:!0}],materialCardLayout:!0,onDownloadMaterials:()=>{}}},C=[{...e,displayedRevisedAt:"2026-12-06T14:30:00+09:00"},f,{...D,isIndexingSkipped:!0,displayedRevisedAt:"2026-11-20T09:05:00+09:00"},{...r,displayedRevisedAt:"2026-10-01T18:00:00+09:00"},v],h={args:{materials:C,onDownloadMaterials:()=>{},onDownloadAllMaterials:()=>{}}},t={args:{materials:C,materialCardLayout:!0,onDownloadMaterials:()=>{},onDownloadAllMaterials:()=>{}},globals:{viewport:{value:"tablet"}},decorators:[a=>S.jsx("div",{className:"w-[600px]",children:S.jsx(a,{})})],play:async({canvasElement:a})=>{const o=Array.from(a.querySelectorAll("[data-card-body] > :last-child")).map(s=>s.getBoundingClientRect().top),b=o.slice(0,3),x=Math.max(...b)-Math.min(...b);await n(b).toHaveLength(3),await n(Math.abs(o[3]-o[0])).toBeGreaterThan(1);const R=Array.from(a.querySelectorAll("time")).map(s=>s.getBoundingClientRect().height/parseFloat(getComputedStyle(s).lineHeight));await n(Math.max(...R)).toBeGreaterThan(1.5),await n(x).toBeLessThan(1);for(const s of Array.from(a.querySelectorAll("time"))){let i=s.parentElement;for(;i&&(await n(i.scrollWidth).toBeLessThanOrEqual(i.clientWidth+1),!i.hasAttribute("data-card-body"));)i=i.parentElement}}},M={...t,globals:{...t.globals,locale:"en"}},L={...t,globals:{...t.globals,locale:"hi"}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    materials: [slide, paperLink, unopenableLink]
  }
}`,...l.parameters?.docs?.source},description:{story:"ダウンロード導線を持たない講義では、カードを押すと教材閲覧ページへ移動するだけになる",...l.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    onDownloadAllMaterials: () => {}
  }
}`,...d.parameters?.docs?.source},description:{story:"ダウンロードできる教材が 2 件以上あると、カード右端の個別ボタンに加えて一括ダウンロードが出る",...d.parameters?.docs?.description}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    materials: [slide, restricted, paperLink],
    onDownloadMaterials: () => {}
  }
}`,...c.parameters?.docs?.source},description:{story:"ダウンロード対象が 1 件なら、一括ボタンは個別ボタンと変わらないので出さない",...c.parameters?.docs?.description}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    downloadStates: {
      'mat-1': 'started',
      'mat-5': 'downloading',
      'mat-3': 'queued',
      'mat-6': 'queued'
    }
  }
}`,...p.parameters?.docs?.source},description:{story:"順次ダウンロード中は、処理中がスピナー、順番待ちが薄いアイコン、保存を起動できた資料がチェックになる",...p.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    materials: downloadableSet,
    onDownloadMaterials: () => {},
    downloadStates: {
      'mat-1': 'started',
      'mat-3': 'error',
      'mat-6': 'error'
    },
    downloadErrorReasons: {
      'mat-3': 'network',
      'mat-6': 'unavailable'
    }
  }
}`,...m.parameters?.docs?.source},description:{story:"失敗したボタンは警告色になってホバーで理由を出し、押し直しで再試行できる",...m.parameters?.docs?.description}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    materials: [{
      ...slide,
      id: 'mat-1',
      documentId: 'doc-en',
      title: 'Lecture slides',
      description: 'PDF'
    }, {
      ...paperLink,
      id: 'mat-2',
      description: '外部リンク'
    }],
    materialCardLayout: true
  }
}`,...u.parameters?.docs?.source},description:{story:"設定言語の版が無く英語版が選ばれた教材も 1 件だけ並び、選ばれた版のタイトルを出す",...u.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    materials: [slide, paperLink],
    showQuizUnavailableCard: true
  }
}`,...g.parameters?.docs?.source},description:{story:"理解度チェックが準備中の講義では、教材と同じグリッドの末尾に案内カードが並ぶ",...g.parameters?.docs?.description}}};w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  args: {
    materials: longTitleMaterials,
    materialCardLayout: true,
    onDownloadMaterials: () => {}
  }
}`,...w.parameters?.docs?.source},description:{story:"新レイアウトでは日英混在や非常に長い教材名も、カード内で省略されてはみ出さない",...w.parameters?.docs?.description}}};y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    materials: [slide, {
      ...slide,
      id: 'skipped-pdf',
      isIndexingSkipped: true
    }, {
      ...paperLink,
      isIndexingSkipped: true
    }],
    materialCardLayout: true,
    onDownloadMaterials: () => {}
  }
}`,...y.parameters?.docs?.source},description:{story:"警告はメタ情報行の先頭に置き、右上のダウンロード領域を保つ。",...y.parameters?.docs?.description}}};h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    materials: revisedAtMaterials,
    onDownloadMaterials: () => {},
    onDownloadAllMaterials: () => {}
  }
}`,...h.parameters?.docs?.source},description:{story:"旧レイアウトでは、日時を表示する教材だけ説明の下に最終更新の行が増える。日時はブラウザのタイムゾーンで表示される",...h.parameters?.docs?.description}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    materials: revisedAtMaterials,
    materialCardLayout: true,
    onDownloadMaterials: () => {},
    onDownloadAllMaterials: () => {}
  },
  // 3 列（sm 以上）のまま、日時が折り返すカードが出る幅で描画する。メタ情報行の行数がカードごとに違っても表紙が揃うことを確かめる
  globals: {
    viewport: {
      value: 'tablet'
    }
  },
  decorators: [Story => <div className="w-[600px]">
        <Story />
      </div>],
  play: async ({
    canvasElement
  }) => {
    // 表紙は各カード本体の最後の子要素
    const tops = Array.from(canvasElement.querySelectorAll('[data-card-body] > :last-child')).map(cover => cover.getBoundingClientRect().top);
    const firstRow = tops.slice(0, 3);
    const spread = Math.max(...firstRow) - Math.min(...firstRow);
    // 1 列になると比較が意味を失うため、1 行目の 3 枚が横に並んでいること（日時あり・なし・ありの混在）を前提にする
    await expect(firstRow).toHaveLength(3);
    await expect(Math.abs(tops[3] - tops[0])).toBeGreaterThan(1);
    // 折り返しの行数に左右されないことを確かめるため、日時が 2 行以上に折り返すカードがあることを前提にする
    const dateLineCounts = Array.from(canvasElement.querySelectorAll('time')).map(time => time.getBoundingClientRect().height / parseFloat(getComputedStyle(time).lineHeight));
    await expect(Math.max(...dateLineCounts)).toBeGreaterThan(1.5);
    // 日時の有無や折り返しの行数にかかわらず、同じ行のカードの表紙の上端が揃う
    await expect(spread).toBeLessThan(1);
    // 日時がカードの外へ横にはみ出さない（overflow-hidden で末尾が切れない）
    for (const time of Array.from(canvasElement.querySelectorAll('time'))) {
      // 日時から、カード本体（data-card-body）までの祖先を順にたどる
      let el = time.parentElement;
      while (el) {
        // +1 は小数幅の丸め誤差
        await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
        if (el.hasAttribute('data-card-body')) break;
        el = el.parentElement;
      }
    }
  }
}`,...t.parameters?.docs?.source},description:{story:"新レイアウトでは、日時を表示する教材だけメタ情報行に日時の行が増える。日時が折り返しても、同じ行のカードは表紙の位置が揃う。日時はブラウザのタイムゾーンで表示される",...t.parameters?.docs?.description}}};M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  ...MaterialCardLayoutWithRevisedAt,
  globals: {
    ...MaterialCardLayoutWithRevisedAt.globals,
    locale: 'en'
  }
}`,...M.parameters?.docs?.source},description:{story:"en の日時（Updated Nov 20, 2026, 9:05 AM）は ja より長い。幅が足りないとき、日付と時刻の間で折り返し、カードの中で末尾が切れない。",...M.parameters?.docs?.description}}};L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  ...MaterialCardLayoutWithRevisedAt,
  globals: {
    ...MaterialCardLayoutWithRevisedAt.globals,
    locale: 'hi'
  }
}`,...L.parameters?.docs?.source},description:{story:"hi の日時は ja・en と文字幅も書式も違う。折り返してもカードの中で末尾が切れない。",...L.parameters?.docs?.description}}};const ge=["Default","WithBulkDownload","SingleDownloadable","DownloadInProgress","DownloadFailed","SelectedLanguageVersion","WithQuizUnavailableCard","MaterialCardLayoutLongTitles","MaterialCardLayoutWithNotices","WithRevisedAt","MaterialCardLayoutWithRevisedAt","MaterialCardLayoutWithRevisedAtEn","MaterialCardLayoutWithRevisedAtHi"];export{l as Default,m as DownloadFailed,p as DownloadInProgress,w as MaterialCardLayoutLongTitles,y as MaterialCardLayoutWithNotices,t as MaterialCardLayoutWithRevisedAt,M as MaterialCardLayoutWithRevisedAtEn,L as MaterialCardLayoutWithRevisedAtHi,u as SelectedLanguageVersion,c as SingleDownloadable,d as WithBulkDownload,g as WithQuizUnavailableCard,h as WithRevisedAt,ge as __namedExportsOrder,ue as default};
