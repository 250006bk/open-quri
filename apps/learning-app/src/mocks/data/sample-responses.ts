export interface MockCitation {
  sourceType: 'material'
  mediaType: string
  title: string
  excerpt: string
  materialId: string
  documentType: 'file' | 'link'
  externalUrl?: string | null
  pageNumber?: number
  /** 引用したドキュメント。回答時点の版を指し、表示言語を変えても開く先は変わらない */
  documentId?: string
  documentLocale?: string
}

export interface MockResponse {
  response: string
  citations?: MockCitation[]
}

export const mockResponses: Record<string, MockResponse> = {
  backpropagation: {
    response: `誤差逆伝播法は、ニューラルネットワークの学習に使用される基本的なアルゴリズムです。以下のように動作します：

1. **順伝播**: 入力データがネットワークを通過して予測値を生成します
2. **誤差計算**: 予測値と実際の出力値の差を計算します
3. **逆伝播**: 誤差がネットワークを逆向きに層ごとに伝播します
4. **重み更新**: 各重みは誤差への寄与度に基づいて調整されます

このアルゴリズムは、微積分の連鎖律を使用して、ネットワーク内の各パラメータの勾配を効率的に計算します。`,
    citations: [
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第3回講義: ニューラルネットワーク',
        excerpt: 'ニューラルネットワークは誤差逆伝播法によって学習する',
        materialId: '550e8400-e29b-41d4-a716-446655440001',
        documentType: 'file',
        pageNumber: 12,
      },
      {
        // 言語設定が日本語でも、回答が参照した英語版を開く（モック教材の英語版）
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: 'Lecture slides',
        excerpt: 'Neural networks are trained with backpropagation',
        materialId: 'llm-2026s-lecture-01-mat-1',
        documentType: 'file',
        pageNumber: 3,
        documentId: 'llm-2026s-lecture-01-mat-1-en',
        documentLocale: 'en',
      },
      {
        // 削除されたドキュメントを引用した過去の回答。開いても別言語へ置き換えず利用不可を案内する
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '講義スライド（削除された版）',
        excerpt: '削除済みの教材からの抜粋',
        materialId: 'llm-2026s-lecture-01-mat-1',
        documentType: 'file',
        pageNumber: 5,
        documentId: 'llm-2026s-lecture-01-mat-1-deleted',
        documentLocale: 'fr',
      },
      {
        sourceType: 'material',
        mediaType: 'text/html',
        title: 'Backpropagation - Notion ノート',
        excerpt: '誤差逆伝播法の直感的な解説',
        materialId: '550e8400-e29b-41d4-a716-446655440011',
        documentType: 'link',
        externalUrl: 'https://www.notion.so/backpropagation-notes',
      },
    ],
  },
  gradient: {
    response: `勾配は、関数の最も急な上昇方向とその変化率を表します。機械学習においては：

- 勾配は損失関数が最も急激に増加する方向を指します
- 損失を最小化するために、勾配の**反対方向**に移動します
- 勾配の大きさは、傾きの急峻さを示します

学習アルゴリズムが「勾配降下法」と呼ばれるのは、負の勾配に従って損失の地形を下っていくからです。`,
    citations: [
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第2回講義: 最適化',
        excerpt: '勾配が最適化を導く',
        materialId: '550e8400-e29b-41d4-a716-446655440002',
        documentType: 'file',
        pageNumber: 7,
      },
    ],
  },
  loss: {
    response: `損失関数（Loss Function）は、モデルの予測と実際の値との差を数値化する関数です。主な種類は：

- **MSE（平均二乗誤差）**: 回帰問題で使用。予測と実際の値の差の二乗平均
- **クロスエントロピー**: 分類問題で使用。確率分布間の違いを測定
- **Huber Loss**: MSEとMAEのハイブリッド。外れ値に頑健

損失関数の選択はタスクの性質に依存し、モデルの学習方向を決定する重要な要素です。`,
    citations: [
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第4回講義: 損失関数と正則化',
        excerpt: '損失関数は学習の方向性を決定する',
        materialId: '550e8400-e29b-41d4-a716-446655440003',
        documentType: 'file',
        pageNumber: 3,
      },
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第4回講義: 損失関数と正則化',
        excerpt: 'クロスエントロピーは分類タスクの標準的な損失関数',
        materialId: '550e8400-e29b-41d4-a716-446655440003',
        documentType: 'file',
        pageNumber: 15,
      },
    ],
  },
  convolution: {
    response: `畳み込み層は、出力の 1 つを入力の近くの数個だけから計算し、その重みをすべての位置で使い回します。全結合層は、出力の 1 つごとに入力のすべてと別々の重みでつなぎます。

\`\`\`quri-figure
{
  "kind": "neural_network",
  "title": "畳み込み層と全結合層のつなぎ方（縮小した模式図）",
  "caption": "畳み込み層は近くの入力だけに同じ重みでつなぐため、全結合層より線と重みが少ない。",
  "panels": [
    {
      "title": "畳み込み層（幅 3、重みの共有）",
      "neurons": [
        6,
        6
      ],
      "layer_labels": [
        "入力",
        "出力"
      ],
      "connect": "local",
      "kernel": 3,
      "shared": true
    },
    {
      "title": "全結合層",
      "neurons": [
        6,
        6
      ],
      "layer_labels": [
        "入力",
        "出力"
      ],
      "connect": "full"
    }
  ]
}
\`\`\`

図は入力と出力を 6 個ずつに縮めた模式図です。畳み込み層では、同じ色の線が同じ重みを表します。実際の画像では入力が何万個にもなるため、パラメータ数の差はさらに大きくなります。`,
  },
  attention: {
    response: `Attention機構は、Transformerモデルの中核をなすメカニズムです。

> Attention Is All You Need（Vaswani et al., 2017）では、再帰や畳み込みを用いずに注意機構のみでシーケンス変換を実現できることが示されました。

具体的には以下の3つのベクトルを用いて計算されます：

1. **Query（Q）**: 「何を探しているか」を表現
2. **Key（K）**: 「何が含まれているか」を表現
3. **Value（V）**: 実際の情報を保持

> スケーリング内積注意（Scaled Dot-Product Attention）の計算式は **Attention(Q,K,V) = softmax(QKᵀ/√dₖ)V** です。√dₖ で割ることにより、勾配消失を防ぎます。

このメカニズムにより、入力系列の任意の位置間の関係を直接モデル化できます。`,
    citations: [
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第5回講義: Transformer',
        excerpt: 'Attention機構は入力系列の各位置間の関連度を動的に計算する',
        materialId: '550e8400-e29b-41d4-a716-446655440004',
        documentType: 'file',
        pageNumber: 8,
      },
      {
        sourceType: 'material',
        mediaType: 'text/html',
        title: 'Attention Is All You Need - arXiv',
        excerpt: 'We propose a new simple network architecture, the Transformer',
        materialId: '550e8400-e29b-41d4-a716-446655440014',
        documentType: 'link',
        externalUrl: 'https://arxiv.org/abs/1706.03762',
      },
    ],
  },
  // スクロールテスト用の長文レスポンス
  long: {
    response: `# 深層学習の基礎：理論と実践

深層学習（Deep Learning）は、多層のニューラルネットワークを用いてデータから自動的に特徴を学習する機械学習の一分野です。本章では、その理論的基盤から実践的な実装まで、体系的に解説します。

## 1. ニューラルネットワークの数学的基礎

ニューラルネットワークの基本単位はニューロン（パーセプトロン）です。単一のニューロンは入力ベクトル $x$ を受け取り、重み $w$ とバイアス $b$ を用いて以下の計算を行います：

$$y = \\sigma(w \\cdot x + b)$$

ここで $\\sigma$ は活性化関数であり、非線形性を導入する重要な役割を果たします。活性化関数がない場合、多層ネットワーク全体が単一の線形変換に縮約されてしまうため、深層学習の表現力の根幹はこの非線形性にあります。

### 1.1 主な活性化関数

- **ReLU（Rectified Linear Unit）**: $f(x) = \\max(0, x)$
  - 計算効率が高く、勾配消失問題を軽減する
  - 負の入力に対して勾配が0になる「dying ReLU」問題がある
- **Sigmoid**: $f(x) = \\frac{1}{1 + e^{-x}}$
  - 出力を(0,1)範囲に制限する。確率出力に適する
  - 勾配消失が発生しやすく、深いネットワークでは使用が限られる
- **GELU（Gaussian Error Linear Unit）**: Transformer系モデルで標準的に使用
  - ReLUの平滑化バージョンであり、負の値も小さな勾配を持つ

## 2. 勾配降下法と最適化アルゴリズム

ニューラルネットワークの学習は、損失関数 $L(\\theta)$ を最小化するパラメータ $\\theta$ を見つける最適化問題として定式化されます。

### 2.1 確率的勾配降下法（SGD）

基本的なSGDの更新則は以下です：

$$\\theta_{t+1} = \\theta_t - \\eta \\nabla_\\theta L(\\theta_t)$$

ここで $\\eta$ は学習率です。SGDの主な特徴：
- 全データではなくミニバッチを使用するため計算効率が高い
- 勾配のノイズが局所最適解からの脱出を助ける
- 学習率の調整が収束性に大きく影響する

### 2.2 適応的最適化手法

- **Adam（Adaptive Moment Estimation）**: モーメンタムとRMSpropを組み合わせた手法。現在最も広く使用される
- **AdamW**: Adamに重み減衰（weight decay）を正しく分離した改良版。過学習抑制に有効
- **Lion**: Googleが発見した進化的最適化手法。メモリ効率が良く大規模モデルで注目

## 3. 誤差逆伝播法（Backpropagation）

誤差逆伝播法は、連鎖律（chain rule）を用いて効率的に勾配を計算するアルゴリズムです。

### 3.1 計算グラフと自動微分

ニューラルネットワークの計算は有向非巡回グラフ（DAG）として表現できます：

1. **順伝播（Forward Pass）**: 入力から出力へ向かって計算を実行し、中間値を保存
2. **逆伝播（Backward Pass）**: 出力から入力へ向かって勾配を伝播

### 3.2 主要な課題

- **勾配消失**: Sigmoidなど飽和する活性化関数で発生。ReLUやBatchNormで緩和
- **勾配爆発**: 再帰的構造で勾配が指数的に増大。勾配クリッピングで対処
- **メモリ制約**: 中間活性化値の保存が必要。勾配チェックポインティングで軽減

## 4. 正則化技術

過学習（overfitting）を防ぐための主要な正則化手法：

- **L1/L2正則化**: 重みの大きさにペナルティを課す。L1はスパース性を促進
- **Dropout**: 学習時にランダムにニューロンを無効化。アンサンブル学習の近似効果
- **Batch Normalization**: 各層の入力を正規化。学習の安定化と高速化に寄与
- **Data Augmentation**: 学習データを人工的に拡張。特に画像処理で有効

## 5. Transformerアーキテクチャ

2017年にVaswaniらが発表したTransformerは、自然言語処理を中心に深層学習の標準アーキテクチャとなりました。

> "Attention Is All You Need" — Vaswani et al., 2017

### 5.1 Self-Attention機構

Self-Attentionの核心は、系列内の各位置が他の全位置との関連度を計算することです：

$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$

$\\sqrt{d_k}$ によるスケーリングは、内積が大きくなりすぎてsoftmaxの勾配が極端になるのを防ぎます。

### 5.2 Multi-Head Attention

単一のAttentionでは捉えられない多様な関係性を学習するため、複数のAttention headを並列に計算します：

$$\\text{MultiHead}(Q, K, V) = \\text{Concat}(\\text{head}_1, \\ldots, \\text{head}_h)W^O$$

各headは異なる部分空間に射影され、異なる種類の依存関係（構文、意味、位置など）を学習します。

### 5.3 位置エンコーディング

Transformerは再帰構造を持たないため、系列順序を明示的にエンコードする必要があります。主な手法：
- **絶対位置エンコーディング**: 正弦波関数を使用（元論文の方式）
- **相対位置エンコーディング**: 位置間の差分を学習（T5, Transformer-XL）
- **RoPE（Rotary Position Embedding）**: 回転行列による位置エンコーディング。LLaMA等の最新モデルで採用

## 6. 最新の研究動向

- **Mixture of Experts（MoE）**: 複数の「専門家」サブネットワークを動的に選択。計算効率とモデル容量の両立
- **State Space Models（Mamba等）**: 長距離依存関係を効率的にモデル化。Transformerの代替として注目
- **Test-Time Compute**: 推論時に追加の計算リソースを割り当てる手法。OpenAI o1シリーズで実用化

深層学習は理論と実践の両面で急速に発展を続けています。基礎をしっかり理解した上で、最新の動向をキャッチアップしていくことが重要です。`,
    citations: [
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第1回講義: 深層学習の基礎',
        excerpt: '深層学習は多層のニューラルネットワークを用いてデータから特徴を自動学習する',
        materialId: '550e8400-e29b-41d4-a716-446655440010',
        documentType: 'file',
        pageNumber: 1,
      },
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第5回講義: Transformerアーキテクチャ',
        excerpt: 'Self-Attentionは系列内の各位置間の関連度を動的に計算する',
        materialId: '550e8400-e29b-41d4-a716-446655440004',
        documentType: 'file',
        pageNumber: 8,
      },
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第3回講義: 最適化手法',
        excerpt: 'Adam最適化手法はモーメンタムとRMSpropを組み合わせた適応的学習率手法',
        materialId: '550e8400-e29b-41d4-a716-446655440011',
        documentType: 'file',
        pageNumber: 15,
      },
    ],
  },
  // 中規模テスト用
  medium: {
    response: `## 正則化技術の詳細

過学習は、モデルが学習データのノイズパターンまで記憶してしまい、未知データへの汎化性能が低下する現象です。以下では主要な正則化技術を詳しく見ていきます。

### L1正則化（Lasso）

L1正則化は重みの絶対値の和にペナルティを課します：

$$L_{total} = L_{original} + \\lambda \\sum_{i} |w_i|$$

L1正則化の特徴は、多くの重みを完全に0にするスパース性の促進です。これにより特徴選択が自動的に行われ、モデルの解釈性が向上します。

### L2正則化（Ridge / Weight Decay）

L2正則化は重みの二乗和にペナルティを課します：

$$L_{total} = L_{original} + \\lambda \\sum_{i} w_i^2$$

L2正則化は重みを全体的に小さく抑え、滑らかな決定境界を促進します。AdamWでは、このL2正則化（weight decay）を適応的学習率から分離して適用することが重要です。

### Dropout

Dropoutは学習時に各ニューロンを確率 $p$ でランダムに無効化する手法です。Hintonらによって2012年に提案されました。

重要なポイント：
- 学習時のみ適用し、推論時は全てのニューロンを使用（スケーリング調整あり）
- アンサンブル学習の近似と解釈できる（指数関数的に多くのサブネットワークを暗黙的に学習）
- 共適応（co-adaptation）の抑制：特定のニューロンの組み合わせへの過度な依存を防ぐ
- 一般的なドロップアウト率：入力層で0.2、隠れ層で0.5

### Early Stopping

学習曲線を監視し、検証誤差が上昇し始めた時点で学習を停止する手法。計算コストが低く、他の正則化手法と併用可能です。

### どの手法を選ぶべきか

- 深層NN: BatchNorm + Dropout + Weight Decay の組み合わせが標準的
- 線形モデル: L1/L2正則化が第一選択
- 小規模データ: Data Augmentation + Dropout + Early Stopping`,
    citations: [
      {
        sourceType: 'material',
        mediaType: 'application/pdf',
        title: '第4回講義: 損失関数と正則化',
        excerpt: '正則化は過学習を防ぎ汎化性能を向上させる技術である',
        materialId: '550e8400-e29b-41d4-a716-446655440003',
        documentType: 'file',
        pageNumber: 3,
      },
    ],
  },
  default: {
    response: `コース教材についてのご質問ですね。どのトピックについて学びたいか、もう少し具体的に教えていただけますか？

以下のようなトピックについてお手伝いできます：
- ニューラルネットワークと誤差逆伝播法
- 勾配降下法と最適化
- 損失関数
- Attention機構とTransformer
- モデルアーキテクチャ
- 正則化技術（「正則化」と話しかけると中規模の回答が表示されます）
- 深層学習の基礎全般（「深層学習」や「基礎」と話しかけると長文の回答が表示されます）`,
  },
}

export function getMockResponse(message: string): MockResponse {
  const lowerMessage = message.toLowerCase()

  if (lowerMessage.includes('backprop') || lowerMessage.includes('逆伝播')) {
    return mockResponses.backpropagation
  }

  if (lowerMessage.includes('gradient') || lowerMessage.includes('勾配')) {
    return mockResponses.gradient
  }

  if (lowerMessage.includes('loss') || lowerMessage.includes('損失')) {
    return mockResponses.loss
  }

  // 図の形式（quri-figure）を含む回答の表示確認用
  if (lowerMessage.includes('畳み込み') || lowerMessage.includes('convolution')) {
    return mockResponses.convolution
  }

  if (
    lowerMessage.includes('attention') ||
    lowerMessage.includes('注意') ||
    lowerMessage.includes('transformer')
  ) {
    return mockResponses.attention
  }

  // スクロールテスト用の長文トリガー
  if (
    lowerMessage.includes('深層学習') ||
    lowerMessage.includes('基礎') ||
    lowerMessage.includes('deep learning') ||
    lowerMessage.includes('long') ||
    lowerMessage.includes('長文')
  ) {
    return mockResponses.long
  }

  // 中規模テスト用トリガー
  if (
    lowerMessage.includes('正則化') ||
    lowerMessage.includes('regularization') ||
    lowerMessage.includes('medium')
  ) {
    return mockResponses.medium
  }

  return mockResponses.default
}
