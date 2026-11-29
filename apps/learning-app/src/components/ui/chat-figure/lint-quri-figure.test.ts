import { describe, expect, it } from 'vitest'
import type { QuriFigure } from '@quri/contracts/figure'
import { lintQuriFigure } from './lint-quri-figure'

const sequence = (
  messages: { from: number; to: number; label: string; reply?: boolean }[]
): QuriFigure => ({
  kind: 'sequence',
  title: 't',
  caption: 'c',
  actors: ['利用者', '受付', '倉庫'],
  messages,
})

describe('lintQuriFigure: sequence', () => {
  it('先に逆向きのメッセージがある返事は、問題を報告しない', () => {
    const figure = sequence([
      { from: 0, to: 1, label: '注文する' },
      { from: 1, to: 2, label: '出荷を頼む' },
      { from: 1, to: 0, label: '受け付けた', reply: true },
    ])
    expect(lintQuriFigure(figure)).toEqual([])
  })

  it('一つのメッセージに返事が続いても、問題を報告しない（進み具合を何度も知らせる場合など）', () => {
    const figure = sequence([
      { from: 0, to: 1, label: '変換を頼む' },
      { from: 1, to: 0, label: '30% 済み', reply: true },
      { from: 1, to: 0, label: '完了', reply: true },
    ])
    expect(lintQuriFigure(figure)).toEqual([])
  })

  it('返事でない一方向のメッセージだけの図は、問題を報告しない（イベントの受け渡しなど）', () => {
    const figure = sequence([
      { from: 0, to: 1, label: '届いた' },
      { from: 1, to: 2, label: '渡す' },
      { from: 2, to: 0, label: '知らせる' },
    ])
    expect(lintQuriFigure(figure)).toEqual([])
  })

  it('自分への返事は点検しない', () => {
    const figure = sequence([{ from: 1, to: 1, label: '記録する', reply: true }])
    expect(lintQuriFigure(figure)).toEqual([])
  })

  it('それより前に逆向きのメッセージがない返事を、直し方と一緒に報告する', () => {
    const figure = sequence([
      { from: 1, to: 0, label: '受け付けた', reply: true },
      { from: 0, to: 1, label: '注文する' },
    ])
    expect(lintQuriFigure(figure)).toEqual([
      'メッセージ 1「受け付けた」は返事として描かれているが、それより前に利用者から受付へのメッセージがない。返事でなければ reply を付けない',
    ])
  })

  it('sequence 以外の図は点検しない', () => {
    const figure: QuriFigure = {
      kind: 'steps',
      title: 't',
      caption: 'c',
      items: [{ label: 'a' }, { label: 'b' }],
    } as QuriFigure
    expect(lintQuriFigure(figure)).toEqual([])
  })
})
