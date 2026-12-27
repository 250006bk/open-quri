// 261126

// 前半（1〜165行目：定義・ロジック・PC表示エリア）

import React, { useState } from 'react'

// --- 型定義 ---
export interface MapNode {
  id: string
  title: string
  description: string
  lectures: number[]
  keywords: string[]
  children?: MapNode[]
}

export interface NewsItem {
  id: string
  source: string
  title: string
  url: string
  published: string
  category_tag: string
  target_node_ids: string[]
  related_lectures: number[]
  matched_keywords: string[]
  japanese_summary: string
  learning_point: string
  quri_prompt_suggestion: string
}

interface CourseOverviewMapProps {
  mapData: MapNode
  newsItems: NewsItem[]
  onAskQuri: (promptText: string) => void
  onSelectLecture: (lectureNum: number) => void
}

export const CourseOverviewMap: React.FC<CourseOverviewMapProps> = ({
  mapData,
  newsItems,
  onAskQuri,
  onSelectLecture,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('harness')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    society: true,
    'main-agent': true,
    harness: true,
  })

  const findNodeById = (node: MapNode, id: string): MapNode | null => {
    if (node.id === id) return node
    if (node.children) {
      for (const child of node.children) {
        const found = findNodeById(child, id)
        if (found) return found
      }
    }
    return null
  }

  // 横断セキュリティノード（特別枠）
  const securityNode: MapNode = {
    id: 'security-crosscutting',
    title: '🛡️ 横断テーマ：セキュリティとプライバシー',
    description: 'モデル・ハーネス・A2A・人間の全レイヤーに跨る安全性とプライバシー保護',
    lectures: [12],
    keywords: ['OWASP Top 10', 'プロンプトインジェクション', '法規制'],
  }

  const selectedNode =
    selectedNodeId === 'security-crosscutting'
      ? securityNode
      : findNodeById(mapData, selectedNodeId) || mapData

  const filteredNews = newsItems.filter((item) => {
    const matchesNode =
      selectedNodeId === 'society' || item.target_node_ids.includes(selectedNodeId)
    const matchesCategory = categoryFilter === 'ALL' || item.category_tag.includes(categoryFilter)
    return matchesNode && matchesCategory
  })

  const toggleAccordion = (id: string) => {
    setOpenAccordions((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const renderMobileAccordion = (node: MapNode, depth = 0) => {
    const isSelected = selectedNodeId === node.id
    const isOpen = !!openAccordions[node.id]
    const hasChildren = node.children && node.children.length > 0

    return (
      <div
        key={node.id}
        className={
          'mb-2 rounded-lg border ' +
          (isSelected ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-white')
        }
        style={{ marginLeft: depth * 12 }}
      >
        <div
          onClick={() => {
            setSelectedNodeId(node.id)
            if (hasChildren) toggleAccordion(node.id)
          }}
          className="flex cursor-pointer items-center justify-between p-3"
        >
          <div>
            <div className="text-sm font-bold text-slate-800">{node.title}</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {node.lectures.map((lec) => (
                <span
                  key={lec}
                  className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                >
                  第{lec}回
                </span>
              ))}
            </div>
          </div>
          {hasChildren && (
            <span className="text-xs font-bold text-slate-500"> {isOpen ? '▼' : '▶'} </span>
          )}
        </div>

        {hasChildren && isOpen && (
          <div className="border-t border-slate-100 p-2">
            {node.children!.map((child) => renderMobileAccordion(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  const getBoxStyle = (id: string, baseColor: string) => {
    const isSelected = selectedNodeId === id
    return (
      'cursor-pointer rounded-xl border-2 p-3 transition-all ' +
      (isSelected
        ? 'border-blue-600 ring-2 ring-blue-300 shadow-md ' + baseColor
        : 'border-slate-300 hover:border-blue-400 ' + baseColor)
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4">
      <div className="flex flex-col justify-between gap-2 border-b pb-3 md:flex-row md:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            🗺️ AIエンジニアリング実践講座 俯瞰マップ
          </h2>
          <p className="text-xs text-slate-600">
            各領域をクリックすると、対応する講義資料と最新ニュースが表示されます。
          </p>
        </div>
      </div>

      {/* 1. PC用 2Dアーキテクチャ全体図 */}
      <div className="hidden md:block">
        <div className="rounded-2xl border-2 border-slate-400 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <button
              onClick={() => setSelectedNodeId('society')}
              className="text-sm font-bold text-slate-800 hover:text-blue-600"
            >
              🌐 {mapData.title}（クリックで全体表示）
            </button>
            <span className="rounded bg-slate-200 px-2 py-0.5 text-xs text-slate-700">
              第13回：講座全体の地図
            </span>
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-4 flex flex-col justify-between gap-4">
              <div
                onClick={() => setSelectedNodeId('human')}
                className={getBoxStyle('human', 'bg-amber-50/70')}
              >
                <div className="font-bold text-amber-900">
                  👤 人間（開発者・ユーザー・ガバナンス）
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  AIコーディング / 現場導入・活用 / ガバナンス
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {[1, 11].map((n) => (
                    <span
                      key={n}
                      className="rounded bg-amber-200/80 px-1.5 py-0.5 text-xs font-semibold text-amber-900"
                    >
                      第{n}回
                    </span>
                  ))}
                </div>
              </div>

              {/* <div className="text-center text-xs font-bold text-slate-400"> */}
              {/*  ⇅ A2Aプロトコル連携 */}
              {/* </div> */}

              <div
                onClick={() => setSelectedNodeId('external-agents')}
                className={getBoxStyle('external-agents', 'bg-purple-50/70')}
              >
                <div className="font-bold text-purple-900">🤝 外部AIエージェント（A2A）</div>
                <p className="mt-1 text-xs text-slate-600">
                  他システム・外部エージェントとの自律協調
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <span className="rounded bg-purple-200/80 px-1.5 py-0.5 text-xs font-semibold text-purple-900">
                    第6回
                  </span>
                </div>
              </div>
            </div>

            <div className="col-span-8 rounded-xl border-2 border-indigo-400 bg-indigo-50/40 p-4">
              <div
                onClick={() => setSelectedNodeId('main-agent')}
                className="mb-3 cursor-pointer font-bold text-indigo-950 hover:text-blue-600"
              >
                🤖 主役AIエージェント（開発対象システム）
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div
                  onClick={() => setSelectedNodeId('harness')}
                  className={getBoxStyle('harness', 'col-span-2 bg-white')}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      🛠️ ハーネス（実行制御・ツール・MCP・DB）
                    </span>
                    <div className="flex gap-1">
                      {[3, 5, 6, 7].map((n) => (
                        <span
                          key={n}
                          className="rounded bg-blue-100 px-1.5 py-0.5 text-xs font-semibold text-blue-800"
                        >
                          第{n}回
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    ループ / ツール / メモリ / RAG / MCP Server / クラウドデプロイ
                  </p>
                </div>

                <div
                  onClick={() => setSelectedNodeId('llm-core')}
                  className={getBoxStyle('llm-core', 'bg-emerald-50/70')}
                >
                  <div className="font-bold text-emerald-950">🧠 基盤モデル（LLM）</div>
                  <p className="mt-1 text-xs text-slate-600">
                    学習 / 推論時計算 / キャッシング / ルーティング
                  </p>
                  <div className="mt-2 flex gap-1">
                    {[2, 10].map((n) => (
                      <span
                        key={n}
                        className="rounded bg-emerald-200/80 px-1.5 py-0.5 text-xs font-semibold text-emerald-900"
                      >
                        第{n}回
                      </span>
                    ))}
                  </div>
                </div>
                {/* 後半（166行目〜最後まで：評価ボックス・スマホ表示・ニュース一覧）*/}
                <div
                  onClick={() => setSelectedNodeId('evaluation-ops')}
                  className={getBoxStyle('evaluation-ops', 'bg-sky-50/70')}
                >
                  <div className="font-bold text-sky-950">📊 評価セット・改善サイクル（MLOps）</div>
                  <p className="mt-1 text-xs text-slate-600">
                    評価CI / LLM監視 / エラー分析 / DSPy
                  </p>
                  <div className="mt-2 flex gap-1">
                    {[4, 8, 9].map((n) => (
                      <span
                        key={n}
                        className="rounded bg-sky-200/80 px-1.5 py-0.5 text-xs font-semibold text-sky-900"
                      >
                        第{n}回
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            onClick={() => setSelectedNodeId('security-crosscutting')}
            className={getBoxStyle(
              'security-crosscutting',
              'mt-4 flex items-center justify-between bg-rose-50/80'
            )}
          >
            <div>
              <span className="font-bold text-rose-950">{securityNode.title}</span>
              <span className="ml-3 text-xs text-rose-800">{securityNode.description}</span>
            </div>
            <span className="rounded bg-rose-200 px-2 py-0.5 text-xs font-bold text-rose-900">
              第12回（全レイヤー横断）
            </span>
          </div>
        </div>
      </div>

      {/* 2. スマホ用 階層アコーディオンUI */}
      <div className="block md:hidden">
        {renderMobileAccordion(mapData)}
        {/* {renderMobileAccordion(securityNode, 0)} ← スマホ画面での「横断テーマ（セキュリティ）」の重複表示回避 ← `courseMapData.json`の`children`内`security-crosscutting`追加による */}
      </div>

      {/* 3. 選択領域の詳細 ＆ 関連講義・ニュース一覧 */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="border-b pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-blue-900">📍 選択中：{selectedNode.title}</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500">講義資料へ移動:</span>
              {selectedNode.lectures.map((lec) => (
                <button
                  key={lec}
                  onClick={() => onSelectLecture(lec)}
                  className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  第{lec}回 資料を開く
                </button>
              ))}
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-600">{selectedNode.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {selectedNode.keywords.map((kw) => (
              <span
                key={kw}
                className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700"
              >
                #{kw}
              </span>
            ))}
          </div>
        </div>

        {/* 関連ニュースセクション */}
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-800">
              📰 この領域に関連する最新ニュース（{filteredNews.length}件）
            </h4>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs">
              {[
                { label: 'すべて', val: 'ALL' },
                { label: '🔬 理論・技術系', val: '理論・技術' },
                { label: '🏢 実務・ビジネス系', val: '実務・ビジネス' },
              ].map((tab) => (
                <button
                  key={tab.val}
                  onClick={() => setCategoryFilter(tab.val)}
                  className={
                    'rounded-md px-2.5 py-1 font-medium transition ' +
                    (categoryFilter === tab.val
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900')
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredNews.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              該当するニュースはまだありません。別の領域またはフィルターをお試しください。
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredNews.map((news) => (
                <div
                  key={news.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 p-3.5 transition hover:border-blue-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={
                          'rounded px-2 py-0.5 font-semibold ' +
                          (news.category_tag.includes('実務')
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-indigo-100 text-indigo-800')
                        }
                      >
                        {news.category_tag}
                      </span>
                      <span className="text-slate-400">
                        {news.source} • {news.published.slice(0, 10)}
                      </span>
                    </div>

                    <a
                      href={news.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 block text-sm font-bold text-slate-900 hover:text-blue-600 hover:underline"
                    >
                      {news.title} ↗
                    </a>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {news.japanese_summary}
                    </p>

                    <div className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-700">
                      <span className="font-bold text-blue-700">💡 学びのポイント：</span>
                      {news.learning_point}
                    </div>
                  </div>

                  <div className="mt-3 border-t pt-2.5 text-right">
                    <button
                      onClick={() => onAskQuri(news.quri_prompt_suggestion)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
                    >
                      💬 このニュースをQuriに聞く
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
