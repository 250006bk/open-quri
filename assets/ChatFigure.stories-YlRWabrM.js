import{j as S}from"./iframe-xfno1bAX.js";import{C as w}from"./chat-figure-D3PAcKJV.js";import"./preload-helper-PPVm8Dsz.js";import"./messages-B0j0kEfs.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./button-kK-ZwjIn.js";import"./index-Gt7yKLt6.js";import"./index-BP1BFjtu.js";import"./dialog-DzFMnVxH.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./x-BiS0nRQm.js";import"./createLucideIcon-Ct492c1d.js";import"./material-document-0HfTMMqY.js";import"./download-Do2ALapw.js";const e={steps:{kind:"steps",title:"k-means の反復手順",caption:"k-means は、割り当てと中心の更新を、変わらなくなるまでくり返す。",items:[{detail:"クラスタ中心を k 個、仮に置く。",label:"初期化"},{detail:"各データ点を、最も近いクラスタ中心のクラスタに割り当てる。",label:"割り当て"},{detail:"各クラスタに割り当てられたデータ点の平均を計算し、その平均を新しい中心にする。",label:"中心の更新"},{detail:"割り当てや中心が変わらなくなるまで、割り当てと中心の更新をくり返す。",label:"収束の確認"}]},function_plot:{kind:"function_plot",title:"トレンドと季節性の模式図",caption:"観測値は、右上がりのトレンドに周期的な季節性が重なった形になる。",x:{label:"時間",min:0,max:8},y:{label:"値"},series:[{label:"トレンド",expr:"x/2",emphasis:!0},{label:"季節性",expr:"2*sin(2*pi*x)",emphasis:!0},{label:"観測値の例",expr:"x/2+2*sin(2*pi*x)"}]},vectors:{kind:"vectors",title:"元の軸と主成分軸の模式図",caption:"主成分分析は、データが最も広がる向きを第1主成分軸として、新しい軸を取り直す。",vectors:[{from:[0,0],to:[1,0],label:"元の軸 x₁",emphasis:!1},{from:[0,0],to:[0,1],label:"元の軸 x₂",emphasis:!1},{from:[0,0],to:[1,1],label:"第1主成分軸 PC1",emphasis:!0},{from:[0,0],to:[-1,1],label:"第2主成分軸 PC2",emphasis:!0}],points:[{at:[.5,.5],label:"データ"},{at:[1,1],label:"データ"}]},bars:{kind:"bars",title:"70億パラメータの重みメモリ（GB）",caption:"FP32 から INT8 へ精度を下げると、重みのメモリは 4 分の 1 になる。",y:{label:"メモリ（GB）"},items:[{label:"FP32",value:28,emphasis:!0},{label:"FP16",value:14},{label:"INT8",value:7}]},bars_long_labels:{kind:"bars",title:"層ごとの注意の広がり",caption:"深い層ほど、注意を向ける範囲が広い。",y:{label:"平均の距離（トークン）"},items:[{label:"Transformerエンコーダー1",value:12},{label:"Transformerエンコーダー2",value:15},{label:"Transformerエンコーダー3",value:19},{label:"Transformerエンコーダー4",value:22},{label:"Transformerエンコーダー5",value:26},{label:"Transformerエンコーダー6",value:31},{label:"Transformerエンコーダー7",value:35},{label:"Transformerエンコーダー8",value:38},{label:"Transformerエンコーダー9",value:44},{label:"Transformerエンコーダー10",value:47},{label:"Transformerエンコーダー11",value:52},{label:"Transformerエンコーダー12",value:58}]},bars_close_values:{kind:"bars",title:"月ごとの問い合わせ件数",caption:"どの月も 1000 件前後で、大きな変化はない。",y:{label:"件数"},items:[{label:"1月",value:1e3},{label:"2月",value:1e3},{label:"3月",value:1e3},{label:"4月",value:1e3},{label:"5月",value:1e3},{label:"6月",value:1e3},{label:"7月",value:1e3},{label:"8月",value:1e3},{label:"9月",value:1e3},{label:"10月",value:1e3},{label:"11月",value:1e3},{label:"12月",value:1e3}]},grid:{kind:"grid",title:"Attention重みの模式図",caption:"「眠る」は「猫が」に最も強く注意を向けている。",panels:[{row_labels:["猫が","マットで","眠る"],col_labels:["猫が","マットで","眠る"],cells:[["0.60","0.10","0.30"],["0.15","0.55","0.30"],["0.50","0.20","0.30"]],highlight:[[2,0],[0,2]]}]},grid_before_after:{kind:"grid",title:"groupby と平均による表の変化",caption:"groupby で部署ごとにまとめると、行は部署ごとに 1 行になり、値は平均になる。",panels:[{title:"元の表",row_labels:["A・1月","A・2月","B・1月"],col_labels:["部署","月","売上","人数"],cells:[["A","1月","100","10"],["A","2月","140","12"],["B","1月","80","8"]]},{title:"部署ごとの平均",row_labels:["A","B"],col_labels:["部署","売上の平均","人数の平均"],cells:[["A","120","11"],["B","80","8"]],highlight:[[0,1],[0,2]]}]},grid_wide:{kind:"grid",title:"12 か月の売上",caption:"月ごとの売上を 2 年分並べた表。",panels:[{row_labels:["昨年","今年"],col_labels:["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"],cells:[["1000","1001","1002","1003","1004","1005","1006","1007","1008","1009","1010","1011"],["2000","2001","2002","2003","2004","2005","2006","2007","2008","2009","2010","2011"]]}]},neural_network:{kind:"neural_network",title:"畳み込み層と全結合層の接続の違い（縮小した模式図）",caption:"畳み込み層は近くの入力だけに同じ重みでつなぐため、全結合層より線と重みが少ない。",panels:[{title:"畳み込み層：局所接続＋重み共有",layer_labels:["入力の位置","出力の位置"],connect:"local",kernel:3,shared:!0,neurons:[6,6]},{title:"全結合層：全接続",layer_labels:["入力","出力"],connect:"full",shared:!1,neurons:[6,6]}]},stack:{kind:"stack",title:"Transformer エンコーダ 1 層",caption:"エンコーダの 1 層は、自己注意とフィードフォワードの後に、それぞれ残差を足して正規化する。",blocks:[{label:"入力",detail:"系列表現 X"},{label:"マルチヘッド自己注意",detail:"系列内のトークン同士の関係を計算"},{label:"残差接続 + LayerNorm",detail:"入力を足し合わせて正規化"},{label:"フィードフォワードネットワーク",detail:"各位置に同じ全結合ネットワークを適用"},{label:"残差接続 + LayerNorm",detail:"注意機構側の出力を足し合わせて正規化"},{label:"出力",detail:"次のエンコーダ層へ"}],skips:[{from:0,to:2,label:"残差"},{from:2,to:4,label:"残差"}]},stack_down:{kind:"stack",title:"問い合わせの処理",caption:"問い合わせは受付、担当者の割り当て、回答を経て完了する。",direction:"down",blocks:[{label:"受付",detail:"フォームから届く"},{label:"担当者の割り当て"},{label:"回答",detail:"担当者がメールで返す",emphasis:!0},{label:"完了"}]},tree:{kind:"tree",title:"決定木による果物の分類",caption:"決定木は、重さと色の条件で順に分けて果物を分類する。",style:"branches",root:{label:"重さは150g以上？",detail:"最初の条件分岐",emphasis:!0,children:[{label:"はい",edge_label:"はい",children:[{label:"色は赤？",children:[{label:"りんご",edge_label:"はい"},{label:"その他の果物",edge_label:"いいえ"}]}]},{label:"いいえ",edge_label:"いいえ",children:[{label:"みかん",detail:"予測結果"}]}]}},scatter:{kind:"scatter",title:"回帰直線の模式図",caption:"回帰直線は、点の集まりの真ん中を通るように引かれる。",x:{label:"x"},y:{label:"y"},groups:[{label:"データ点",points:[[1,2],[2,3],[3,2.5],[4,5],[5,4],[6,6]],emphasis:!0}],lines:[{from:[1,1.7],to:[6,5.3],label:"回帰直線",dashed:!1}],equal_axes:!1},sequence:{kind:"sequence",title:"RAGの基本的なやりとり",caption:"RAG アプリは、検索システムから関連文書を受け取り、質問と一緒に LLM へ渡す。",actors:["ユーザー","RAGアプリ","検索システム","LLM"],messages:[{from:0,to:1,label:"質問を送る",emphasis:!0},{from:1,to:2,label:"質問に関連する文書を検索"},{from:2,to:1,label:"関連文書の断片を返す",reply:!0},{from:1,to:3,label:"質問＋検索結果を渡す"},{from:3,to:1,label:"回答を生成して返す",reply:!0},{from:1,to:0,label:"回答を表示",reply:!0,emphasis:!0}]}},{expect:B}=__STORYBOOK_MODULE_TEST__,Y={title:"Components/ui/ChatFigure",component:w,tags:["autodocs"],parameters:{layout:"padded",docs:{description:{component:"ChatBot の回答の中に出す図。モデルは図の種類と値（図の形式）だけを書き、見た目はアプリが決める。"}}},decorators:[h=>S.jsx("div",{style:{maxWidth:560},children:S.jsx(h,{})})]},r={args:{figure:{...e.steps,repeat:{from:1,to:3,label:"変わらなくなるまでくり返す"}}}},a={args:{figure:e.function_plot}},s={args:{figure:{kind:"function_plot",title:"y = 1/x と y = tan(x)",caption:"y = 1/x は x = 0 で、tan(x) は x = ±π/2 で定義できず、グラフが発散する。",x:{label:"x",min:-3.2,max:3.2},y:{label:"y"},series:[{label:"y = 1/x",expr:"1/x"},{label:"y = tan(x)",expr:"tan(x)"}],marks:[{x:-1.5708,label:"−π/2"},{x:0,label:"x = 0"},{x:1.5708,label:"π/2"}]}}},t={args:{figure:e.vectors},play:async({canvas:h})=>{const k=h.getByRole("img").getBoundingClientRect(),v=h.getByRole("figure").getBoundingClientRect();await B(k.width).toBeLessThan(v.width-40),await B(Math.abs(k.left-v.left-(v.right-k.right))).toBeLessThan(2)}},o={args:{figure:e.bars}},l={args:{figure:{kind:"bars",title:"パラメータ数の比較（例）",caption:"畳み込み層のパラメータ数は、全結合層の約 700 分の 1 になる。",y:{label:"パラメータ数",log:!0},items:[{label:"全結合層",value:307300,emphasis:!0},{label:"畳み込み層",value:448}]}}},n={args:{figure:e.bars_long_labels}},i={args:{figure:e.bars_close_values}},c={args:{figure:e.grid}},p={args:{figure:e.grid_wide}},u={args:{figure:e.grid_before_after}},d={args:{figure:e.neural_network}},m={args:{figure:e.stack}},g={args:{figure:{...e.stack,title:"Transformer エンコーダ",caption:"自己注意とフィードフォワードからなる層を 6 回重ねる。",repeat:{from:1,to:4,label:"× 6"}}}},b={args:{figure:e.stack_down}},f={args:{figure:e.tree}},x={args:{figure:{kind:"tree",title:"AI・機械学習・深層学習の関係",caption:"深層学習は機械学習の一部で、機械学習は AI の一部である。",style:"nested",root:{label:"AI",children:[{label:"機械学習",children:[{label:"深層学習",emphasis:!0}]},{label:"ルールベース"}]}}}},y={args:{figure:e.scatter}},_={args:{figure:e.sequence}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  args: {
    figure: {
      ...quriFigureExamples.steps,
      repeat: {
        from: 1,
        to: 3,
        label: '変わらなくなるまでくり返す'
      }
    }
  }
}`,...r.parameters?.docs?.source},description:{story:"処理の流れや手順。番号はアプリが振り、くり返す範囲には説明を添える。",...r.parameters?.docs?.description}}};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.function_plot
  }
}`,...a.parameters?.docs?.source},description:{story:"関数の形や変化。式から点を計算して描くので、モデルが座標を書き間違えることがない。",...a.parameters?.docs?.description}}};s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    figure: {
      kind: 'function_plot',
      title: 'y = 1/x と y = tan(x)',
      caption: 'y = 1/x は x = 0 で、tan(x) は x = ±π/2 で定義できず、グラフが発散する。',
      x: {
        label: 'x',
        min: -3.2,
        max: 3.2
      },
      y: {
        label: 'y'
      },
      series: [{
        label: 'y = 1/x',
        expr: '1/x'
      }, {
        label: 'y = tan(x)',
        expr: 'tan(x)'
      }],
      marks: [{
        x: -1.5708,
        label: '−π/2'
      }, {
        x: 0,
        label: 'x = 0'
      }, {
        x: 1.5708,
        label: 'π/2'
      }]
    }
  }
}`,...s.parameters?.docs?.source},description:{story:"発散する関数。跳びで線を切り、跳びの近くの大きな値では縦軸を広げない。",...s.parameters?.docs?.description}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.vectors
  },
  play: async ({
    canvas
  }) => {
    // 正方形の図は回答欄より狭くなるので、左に寄せずに中央に置く
    const svg = canvas.getByRole('img').getBoundingClientRect();
    const box = canvas.getByRole('figure').getBoundingClientRect();
    await expect(svg.width).toBeLessThan(box.width - 40);
    await expect(Math.abs(svg.left - box.left - (box.right - svg.right))).toBeLessThan(2);
  }
}`,...t.parameters?.docs?.source},description:{story:"ベクトルの向きと長さ。縦横の目盛りを常に同じ縮尺にして、角度を正しく見せる。",...t.parameters?.docs?.description}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.bars
  }
}`,...o.parameters?.docs?.source},description:{story:"量の比較。強調した棒だけに色を付け、ほかは控えめにする。",...o.parameters?.docs?.description}}};l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    figure: {
      kind: 'bars',
      title: 'パラメータ数の比較（例）',
      caption: '畳み込み層のパラメータ数は、全結合層の約 700 分の 1 になる。',
      y: {
        label: 'パラメータ数',
        log: true
      },
      items: [{
        label: '全結合層',
        value: 307300,
        emphasis: true
      }, {
        label: '畳み込み層',
        value: 448
      }]
    }
  }
}`,...l.parameters?.docs?.source},description:{story:"値の幅が何桁も違う量の比較。縦の目盛りを対数にして、小さい値の棒も見えるようにする。",...l.parameters?.docs?.description}}};n.parameters={...n.parameters,docs:{...n.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.bars_long_labels
  }
}`,...n.parameters?.docs?.source},description:{story:"名前が長く棒が多いとき。棒に番号を振り、名前は図の下に並べる。",...n.parameters?.docs?.description}}};i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.bars_close_values
  }
}`,...i.parameters?.docs?.source},description:{story:"値の近い棒が多いとき。棒の上の数値が重なるので、数値は名前と並べて図の下に出す。",...i.parameters?.docs?.description}}};c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.grid
  }
}`,...c.parameters?.docs?.source},description:{story:"行列や表のマス目。注目してほしいマスを強調する。",...c.parameters?.docs?.description}}};p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.grid_wide
  }
}`,...p.parameters?.docs?.source},description:{story:"列の多い表。幅の狭い画面では、表の中で横にスクロールする。",...p.parameters?.docs?.description}}};u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.grid_before_after
  }
}`,...u.parameters?.docs?.source},description:{story:"表の変形（groupby や merge）。変形の前と後の表を矢印でつないで並べる。",...u.parameters?.docs?.description}}};d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.neural_network
  }
}`,...d.parameters?.docs?.source},description:{story:"ニューロンのつながり方。2 つを並べ、線の本数でつなぎ方の差を見せる。",...d.parameters?.docs?.description}}};m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.stack
  }
}`,...m.parameters?.docs?.source},description:{story:"縦に積んだ箱。モデルのブロックの並びは下から上へ積み、残差などの横の流れは右側に描く。",...m.parameters?.docs?.description}}};g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    figure: {
      ...quriFigureExamples.stack,
      title: 'Transformer エンコーダ',
      caption: '自己注意とフィードフォワードからなる層を 6 回重ねる。',
      repeat: {
        from: 1,
        to: 4,
        label: '× 6'
      }
    }
  }
}`,...g.parameters?.docs?.source},description:{story:"同じブロックを何回も重ねるモデル。重ねるブロックは 1 回だけ描き、左の括弧に回数を書く。",...g.parameters?.docs?.description}}};b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.stack_down
  }
}`,...b.parameters?.docs?.source},description:{story:"上から下へ進む処理の流れ（direction: down）。",...b.parameters?.docs?.description}}};f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.tree
  }
}`,...f.parameters?.docs?.source},description:{story:"分類や決定木。条件や確率を枝のラベルに書く。",...f.parameters?.docs?.description}}};x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  args: {
    figure: {
      kind: 'tree',
      title: 'AI・機械学習・深層学習の関係',
      caption: '深層学習は機械学習の一部で、機械学習は AI の一部である。',
      style: 'nested',
      root: {
        label: 'AI',
        children: [{
          label: '機械学習',
          children: [{
            label: '深層学習',
            emphasis: true
          }]
        }, {
          label: 'ルールベース'
        }]
      }
    }
  }
}`,...x.parameters?.docs?.source},description:{story:"「A は B を含む」という関係。子を親の箱の中に描く。",...x.parameters?.docs?.description}}};y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.scatter
  }
}`,...y.parameters?.docs?.source},description:{story:"点の散らばりと、回帰直線や決定境界の線。",...y.parameters?.docs?.description}}};_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    figure: quriFigureExamples.sequence
  }
}`,..._.parameters?.docs?.source},description:{story:"RAG やツール呼び出しのように、誰が誰に何を渡すかを時間の順に描く。",..._.parameters?.docs?.description}}};const z=["Steps","FunctionPlot","FunctionPlotWithAsymptotes","Vectors","Bars","BarsOnLogScale","BarsLongLabels","BarsCloseValues","Grid","GridWide","GridBeforeAndAfter","NeuralNetwork","Stack","StackRepeat","StackDown","Tree","NestedTree","Scatter","Sequence"];export{o as Bars,i as BarsCloseValues,n as BarsLongLabels,l as BarsOnLogScale,a as FunctionPlot,s as FunctionPlotWithAsymptotes,c as Grid,u as GridBeforeAndAfter,p as GridWide,x as NestedTree,d as NeuralNetwork,y as Scatter,_ as Sequence,m as Stack,b as StackDown,g as StackRepeat,r as Steps,f as Tree,t as Vectors,z as __namedExportsOrder,Y as default};
