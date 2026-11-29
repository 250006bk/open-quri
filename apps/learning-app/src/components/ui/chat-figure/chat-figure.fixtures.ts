import type { QuriFigure } from '@quri/contracts/figure'

/** モデルが書いた図の形式の例。保存済みの回答の見本も兼ね、形式を変えても読み取れることをテストで守る。 */
export const quriFigureExamples = {
  steps: {
    kind: 'steps',
    title: 'k-means の反復手順',
    caption: 'k-means は、割り当てと中心の更新を、変わらなくなるまでくり返す。',
    items: [
      {
        detail: 'クラスタ中心を k 個、仮に置く。',
        label: '初期化',
      },
      {
        detail: '各データ点を、最も近いクラスタ中心のクラスタに割り当てる。',
        label: '割り当て',
      },
      {
        detail: '各クラスタに割り当てられたデータ点の平均を計算し、その平均を新しい中心にする。',
        label: '中心の更新',
      },
      {
        detail: '割り当てや中心が変わらなくなるまで、割り当てと中心の更新をくり返す。',
        label: '収束の確認',
      },
    ],
  },
  function_plot: {
    kind: 'function_plot',
    title: 'トレンドと季節性の模式図',
    caption: '観測値は、右上がりのトレンドに周期的な季節性が重なった形になる。',
    x: {
      label: '時間',
      min: 0,
      max: 8,
    },
    y: {
      label: '値',
    },
    series: [
      {
        label: 'トレンド',
        expr: 'x/2',
        emphasis: true,
      },
      {
        label: '季節性',
        expr: '2*sin(2*pi*x)',
        emphasis: true,
      },
      {
        label: '観測値の例',
        expr: 'x/2+2*sin(2*pi*x)',
      },
    ],
  },
  vectors: {
    kind: 'vectors',
    title: '元の軸と主成分軸の模式図',
    caption: '主成分分析は、データが最も広がる向きを第1主成分軸として、新しい軸を取り直す。',
    vectors: [
      {
        from: [0, 0],
        to: [1, 0],
        label: '元の軸 x₁',
        emphasis: false,
      },
      {
        from: [0, 0],
        to: [0, 1],
        label: '元の軸 x₂',
        emphasis: false,
      },
      {
        from: [0, 0],
        to: [1, 1],
        label: '第1主成分軸 PC1',
        emphasis: true,
      },
      {
        from: [0, 0],
        to: [-1, 1],
        label: '第2主成分軸 PC2',
        emphasis: true,
      },
    ],
    points: [
      {
        at: [0.5, 0.5],
        label: 'データ',
      },
      {
        at: [1, 1],
        label: 'データ',
      },
    ],
  },
  bars: {
    kind: 'bars',
    title: '70億パラメータの重みメモリ（GB）',
    caption: 'FP32 から INT8 へ精度を下げると、重みのメモリは 4 分の 1 になる。',
    y: {
      label: 'メモリ（GB）',
    },
    items: [
      {
        label: 'FP32',
        value: 28,
        emphasis: true,
      },
      {
        label: 'FP16',
        value: 14,
      },
      {
        label: 'INT8',
        value: 7,
      },
    ],
  },
  // 名前が長く棒が多い図。名前が棒の幅に収まらないときは、棒に番号を振る
  bars_long_labels: {
    kind: 'bars',
    title: '層ごとの注意の広がり',
    caption: '深い層ほど、注意を向ける範囲が広い。',
    y: { label: '平均の距離（トークン）' },
    items: [
      { label: 'Transformerエンコーダー1', value: 12 },
      { label: 'Transformerエンコーダー2', value: 15 },
      { label: 'Transformerエンコーダー3', value: 19 },
      { label: 'Transformerエンコーダー4', value: 22 },
      { label: 'Transformerエンコーダー5', value: 26 },
      { label: 'Transformerエンコーダー6', value: 31 },
      { label: 'Transformerエンコーダー7', value: 35 },
      { label: 'Transformerエンコーダー8', value: 38 },
      { label: 'Transformerエンコーダー9', value: 44 },
      { label: 'Transformerエンコーダー10', value: 47 },
      { label: 'Transformerエンコーダー11', value: 52 },
      { label: 'Transformerエンコーダー12', value: 58 },
    ],
  },
  // 値の近い棒が多い図。数値が棒の間隔に収まらないときは、棒に番号を振り、数値は図の下に並べる
  bars_close_values: {
    kind: 'bars',
    title: '月ごとの問い合わせ件数',
    caption: 'どの月も 1000 件前後で、大きな変化はない。',
    y: { label: '件数' },
    items: [
      { label: '1月', value: 1000 },
      { label: '2月', value: 1000 },
      { label: '3月', value: 1000 },
      { label: '4月', value: 1000 },
      { label: '5月', value: 1000 },
      { label: '6月', value: 1000 },
      { label: '7月', value: 1000 },
      { label: '8月', value: 1000 },
      { label: '9月', value: 1000 },
      { label: '10月', value: 1000 },
      { label: '11月', value: 1000 },
      { label: '12月', value: 1000 },
    ],
  },
  grid: {
    kind: 'grid',
    title: 'Attention重みの模式図',
    caption: '「眠る」は「猫が」に最も強く注意を向けている。',
    panels: [
      {
        row_labels: ['猫が', 'マットで', '眠る'],
        col_labels: ['猫が', 'マットで', '眠る'],
        cells: [
          ['0.60', '0.10', '0.30'],
          ['0.15', '0.55', '0.30'],
          ['0.50', '0.20', '0.30'],
        ],
        highlight: [
          [2, 0],
          [0, 2],
        ],
      },
    ],
  },
  grid_before_after: {
    kind: 'grid',
    title: 'groupby と平均による表の変化',
    caption: 'groupby で部署ごとにまとめると、行は部署ごとに 1 行になり、値は平均になる。',
    panels: [
      {
        title: '元の表',
        row_labels: ['A・1月', 'A・2月', 'B・1月'],
        col_labels: ['部署', '月', '売上', '人数'],
        cells: [
          ['A', '1月', '100', '10'],
          ['A', '2月', '140', '12'],
          ['B', '1月', '80', '8'],
        ],
      },
      {
        title: '部署ごとの平均',
        row_labels: ['A', 'B'],
        col_labels: ['部署', '売上の平均', '人数の平均'],
        cells: [
          ['A', '120', '11'],
          ['B', '80', '8'],
        ],
        highlight: [
          [0, 1],
          [0, 2],
        ],
      },
    ],
  },
  // 列の多い表。幅の狭い画面でも、ページを横に広げない
  grid_wide: {
    kind: 'grid',
    title: '12 か月の売上',
    caption: '月ごとの売上を 2 年分並べた表。',
    panels: [
      {
        row_labels: ['昨年', '今年'],
        col_labels: [
          '1月',
          '2月',
          '3月',
          '4月',
          '5月',
          '6月',
          '7月',
          '8月',
          '9月',
          '10月',
          '11月',
          '12月',
        ],
        cells: [
          [
            '1000',
            '1001',
            '1002',
            '1003',
            '1004',
            '1005',
            '1006',
            '1007',
            '1008',
            '1009',
            '1010',
            '1011',
          ],
          [
            '2000',
            '2001',
            '2002',
            '2003',
            '2004',
            '2005',
            '2006',
            '2007',
            '2008',
            '2009',
            '2010',
            '2011',
          ],
        ],
      },
    ],
  },
  neural_network: {
    kind: 'neural_network',
    title: '畳み込み層と全結合層の接続の違い（縮小した模式図）',
    caption: '畳み込み層は近くの入力だけに同じ重みでつなぐため、全結合層より線と重みが少ない。',
    panels: [
      {
        title: '畳み込み層：局所接続＋重み共有',
        layer_labels: ['入力の位置', '出力の位置'],
        connect: 'local',
        kernel: 3,
        shared: true,
        neurons: [6, 6],
      },
      {
        title: '全結合層：全接続',
        layer_labels: ['入力', '出力'],
        connect: 'full',
        shared: false,
        neurons: [6, 6],
      },
    ],
  },
  stack: {
    kind: 'stack',
    title: 'Transformer エンコーダ 1 層',
    caption:
      'エンコーダの 1 層は、自己注意とフィードフォワードの後に、それぞれ残差を足して正規化する。',
    blocks: [
      {
        label: '入力',
        detail: '系列表現 X',
      },
      {
        label: 'マルチヘッド自己注意',
        detail: '系列内のトークン同士の関係を計算',
      },
      {
        label: '残差接続 + LayerNorm',
        detail: '入力を足し合わせて正規化',
      },
      {
        label: 'フィードフォワードネットワーク',
        detail: '各位置に同じ全結合ネットワークを適用',
      },
      {
        label: '残差接続 + LayerNorm',
        detail: '注意機構側の出力を足し合わせて正規化',
      },
      {
        label: '出力',
        detail: '次のエンコーダ層へ',
      },
    ],
    skips: [
      {
        from: 0,
        to: 2,
        label: '残差',
      },
      {
        from: 2,
        to: 4,
        label: '残差',
      },
    ],
  },
  // 上から下へ進む処理の流れ
  stack_down: {
    kind: 'stack',
    title: '問い合わせの処理',
    caption: '問い合わせは受付、担当者の割り当て、回答を経て完了する。',
    direction: 'down',
    blocks: [
      { label: '受付', detail: 'フォームから届く' },
      { label: '担当者の割り当て' },
      { label: '回答', detail: '担当者がメールで返す', emphasis: true },
      { label: '完了' },
    ],
  },
  tree: {
    kind: 'tree',
    title: '決定木による果物の分類',
    caption: '決定木は、重さと色の条件で順に分けて果物を分類する。',
    style: 'branches',
    root: {
      label: '重さは150g以上？',
      detail: '最初の条件分岐',
      emphasis: true,
      children: [
        {
          label: 'はい',
          edge_label: 'はい',
          children: [
            {
              label: '色は赤？',
              children: [
                {
                  label: 'りんご',
                  edge_label: 'はい',
                },
                {
                  label: 'その他の果物',
                  edge_label: 'いいえ',
                },
              ],
            },
          ],
        },
        {
          label: 'いいえ',
          edge_label: 'いいえ',
          children: [
            {
              label: 'みかん',
              detail: '予測結果',
            },
          ],
        },
      ],
    },
  },
  scatter: {
    kind: 'scatter',
    title: '回帰直線の模式図',
    caption: '回帰直線は、点の集まりの真ん中を通るように引かれる。',
    x: {
      label: 'x',
    },
    y: {
      label: 'y',
    },
    groups: [
      {
        label: 'データ点',
        points: [
          [1, 2],
          [2, 3],
          [3, 2.5],
          [4, 5],
          [5, 4],
          [6, 6],
        ],
        emphasis: true,
      },
    ],
    lines: [
      {
        from: [1, 1.7],
        to: [6, 5.3],
        label: '回帰直線',
        dashed: false,
      },
    ],
    equal_axes: false,
  },
  sequence: {
    kind: 'sequence',
    title: 'RAGの基本的なやりとり',
    caption: 'RAG アプリは、検索システムから関連文書を受け取り、質問と一緒に LLM へ渡す。',
    actors: ['ユーザー', 'RAGアプリ', '検索システム', 'LLM'],
    messages: [
      {
        from: 0,
        to: 1,
        label: '質問を送る',
        emphasis: true,
      },
      {
        from: 1,
        to: 2,
        label: '質問に関連する文書を検索',
      },
      {
        from: 2,
        to: 1,
        label: '関連文書の断片を返す',
        reply: true,
      },
      {
        from: 1,
        to: 3,
        label: '質問＋検索結果を渡す',
      },
      {
        from: 3,
        to: 1,
        label: '回答を生成して返す',
        reply: true,
      },
      {
        from: 1,
        to: 0,
        label: '回答を表示',
        reply: true,
        emphasis: true,
      },
    ],
  },
  // 右端の登場者が自分に送るメッセージ。幅の狭い画面でも、折り返した文字が図の枠に収まるか確かめる
  sequence_self_message: {
    kind: 'sequence',
    title: '非同期の処理',
    caption: 'API が仕事をキューに入れ、右端のサーバーが取り出して自分で処理する。',
    actors: ['利用者', 'ブラウザ', 'API', 'キュー', 'サーバー'],
    messages: [
      { from: 0, to: 1, label: '送信' },
      { from: 1, to: 2, label: '処理を依頼' },
      { from: 2, to: 3, label: '仕事を入れる' },
      { from: 3, to: 4, label: '仕事を渡す' },
      { from: 4, to: 4, label: '結果をデータベースに保存する', emphasis: true },
    ],
  },
} satisfies Record<string, QuriFigure>
