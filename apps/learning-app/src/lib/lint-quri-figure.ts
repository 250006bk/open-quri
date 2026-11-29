import type { QuriFigure } from '@quri/contracts/figure'

// 描けるが作りが不自然な図を見つける（形式の検査とは別に、生成した教材を直させたり、チャットの図の質を数えたりするため）
export function lintQuriFigure(figure: QuriFigure): string[] {
  if (figure.kind !== 'sequence') return []
  const issues: string[] = []
  // 返事は先に逆向きのメッセージがあることだけを見て、返事の数や要求と応答の対応は決めない（進み具合の知らせやイベントの図もある）
  const sent = new Set<string>()
  figure.messages.forEach((message, index) => {
    const isSelf = message.from === message.to
    if (message.reply && !isSelf && !sent.has(`${message.to}->${message.from}`)) {
      const sender = figure.actors[message.to]
      const receiver = figure.actors[message.from]
      issues.push(
        `メッセージ ${index + 1}「${message.label}」は返事として描かれているが、それより前に${sender}から${receiver}へのメッセージがない。返事でなければ reply を付けない`
      )
    }
    sent.add(`${message.from}->${message.to}`)
  })
  return issues
}
