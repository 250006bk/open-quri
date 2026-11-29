export const mockPdfCoverUrl =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250"%3E%3Crect width="400" height="250" fill="%23f5f5f4"/%3E%3Crect x="72" y="30" width="256" height="190" rx="4" fill="%23ffffff" stroke="%23d6d3d1"/%3E%3Ctext x="96" y="82" font-family="sans-serif" font-size="22" fill="%231c1917"%3E%E5%A4%A7%E8%A6%8F%E6%A8%A1%E8%A8%80%E8%AA%9E%E3%83%A2%E3%83%87%E3%83%AB%3C/text%3E%3Ctext x="96" y="116" font-family="sans-serif" font-size="15" fill="%2378716c"%3E%E7%AC%AC1%E5%9B%9E%20%E8%AC%9B%E7%BE%A9%E3%82%B9%E3%83%A9%E3%82%A4%E3%83%89%3C/text%3E%3Cpath d="M96 154h208M96 174h160" stroke="%23a8a29e" stroke-width="8"/%3E%3C/svg%3E'

/** 新レイアウトで省略・はみ出しを確認するための長い教材名（日本語・英語・日英混在） */
export const longMaterialTitles = [
  '第3回 Transformer とアテンション機構の数理的な導入と実装演習（2026年度春学期 改訂版）',
  'Lecture 03 - Scaling Laws for Neural Language Models and Compute-Optimal Training',
  'Attention Is All You Need（Vaswani et al., 2017）原論文と日本語解説スライド集',
] as const
