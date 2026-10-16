import { beforeEach, describe, expect, it } from 'vitest'
import { applyLocale } from '@/lib/i18n'
import {
  materialDownloadFileName,
  materialListDescription,
  selectedMaterialDocument,
} from './material-document'

describe('selectedMaterialDocument', () => {
  const legacy = {
    title: '講義スライド',
    revised_at: '2026-03-01T10:00:00+09:00',
  }

  it('選択されたドキュメントがあればその識別子・言語・タイトル・改訂日時を返す', () => {
    const selected = selectedMaterialDocument({
      ...legacy,
      document: {
        id: 'doc-en',
        locale: 'en',
        title: 'Lecture slides',
        indexing_status: 'indexed',
        revised_at: '2026-04-01T12:00:00Z',
      },
    })

    expect(selected).toEqual({
      id: 'doc-en',
      locale: 'en',
      title: 'Lecture slides',
      revisedAt: '2026-04-01T12:00:00Z',
    })
  })

  it('旧サーバーの応答（document なし）は旧フィールドへフォールバックし、ドキュメントは未特定にする', () => {
    expect(selectedMaterialDocument(legacy)).toEqual({
      id: null,
      locale: null,
      title: '講義スライド',
      revisedAt: '2026-03-01T10:00:00+09:00',
    })
  })
})

describe('materialDownloadFileName', () => {
  it('タイトルに種別の拡張子を付ける', () => {
    expect(materialDownloadFileName('Lecture slides', 'pdf')).toBe('Lecture slides.pdf')
  })

  it('タイトルがすでに同じ拡張子で終わるなら重ねない', () => {
    expect(materialDownloadFileName('notebook.IPYNB', 'ipynb')).toBe('notebook.IPYNB')
  })

  it('ファイル名に使えない文字を置き換える', () => {
    expect(materialDownloadFileName('第1回/基礎: "概要"?', 'pdf')).toBe('第1回_基礎_ _概要__.pdf')
  })

  it('種別が不明なら拡張子を付けない', () => {
    expect(materialDownloadFileName('資料', null)).toBe('資料')
  })

  it('空のタイトルなら保存名を決めず空文字を返す（ブラウザの既定名に任せる）', () => {
    expect(materialDownloadFileName('  ', 'pdf')).toBe('')
  })
})

describe('materialListDescription', () => {
  beforeEach(() => applyLocale('ja'))

  it('種別ラベルと改訂日を並べる', () => {
    expect(
      materialListDescription(
        { documentType: 'file', fileType: 'pdf', revisedAt: '2026-04-01T12:00:00Z' },
        'ja'
      )
    ).toBe('PDF · 2026/04/01 改訂')
  })

  it('英語設定では英語の文言と日付形式にする', () => {
    applyLocale('en')
    expect(
      materialListDescription(
        { documentType: 'link', fileType: null, revisedAt: '2026-04-01T12:00:00Z' },
        'en'
      )
    ).toBe('External link · Revised 4/1/26')
  })
})
