import { describe, expect, it } from 'vitest'
import {
  archiveFileName,
  displayedRevisedAt,
  materialDownloadFileName,
  selectedMaterialDocument,
} from './material-document'

describe('displayedRevisedAt', () => {
  const document = {
    id: 'doc-ja',
    locale: 'ja',
    title: '講義スライド',
    indexing_status: 'indexed' as const,
    revised_at: '2026-12-06T14:30:00+09:00',
  }

  it('表示設定がオンで document があれば、選択されたドキュメントの改訂日時を返す', () => {
    expect(displayedRevisedAt({ revision_date_display_enabled: true, document })).toBe(
      '2026-12-06T14:30:00+09:00'
    )
  })

  it('表示設定がオフなら返さない', () => {
    expect(displayedRevisedAt({ revision_date_display_enabled: false, document })).toBeUndefined()
  })

  it('表示設定の項目が省略された応答では返さない', () => {
    expect(displayedRevisedAt({ document })).toBeUndefined()
  })

  it('オンでも document を返さない旧サーバーの応答では、教材直下の日時があっても返さない', () => {
    expect(displayedRevisedAt({ revision_date_display_enabled: true })).toBeUndefined()
  })
})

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
  it.each([
    ['pdf', 'Lecture slides.pdf'],
    ['xlsx', 'Lecture slides.xlsx'],
    ['docx', 'Lecture slides.docx'],
  ])('種別が %s ならタイトルにその拡張子を付ける', (fileType, expected) => {
    expect(materialDownloadFileName('Lecture slides', fileType)).toBe(expected)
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

describe('archiveFileName', () => {
  it.each([
    ['', 'material.pdf'],
    ['CON.pdf', '_CON.pdf'],
    ['CON .pdf', '_CON.pdf'],
    ['LPT¹ .PDF', '_LPT¹.PDF'],
    ['com2  .pdf', '_com2.pdf'],
    ['CONsole .pdf', 'CONsole.pdf'],
    ['COM¹.pdf', '_COM¹.pdf'],
    ['com².PDF', '_com².PDF'],
    ['CoM³.pdf', '_CoM³.pdf'],
    ['LPT¹.PDF', '_LPT¹.PDF'],
    ['lpt².pdf', '_lpt².pdf'],
    ['LpT³.PDF', '_LpT³.PDF'],
    ...Array.from({ length: 32 }, (_, code) => [
      `資料${String.fromCharCode(code)}続き`,
      '資料_続き.pdf',
    ]),
    ['資料. .  ', '資料.pdf'],
    ['資料' + '. '.repeat(2000), '資料.pdf'],
    ['資料' + '.'.repeat(2000) + '続き', '資料' + '.'.repeat(245) + '.pdf'],
    ['第1回/基礎: "概要"?', '第1回_基礎_ _概要__.pdf'],
  ])('ZIP内の空名・予約名・制御文字・末尾と長さを補正する（ケース%#）', (title, name) => {
    const fileName =
      materialDownloadFileName(title, 'pdf') || materialDownloadFileName('material', 'pdf')
    expect(archiveFileName(fileName)).toBe(name)
  })

  it.each(['a'.repeat(252), '資料'.repeat(100), '😀'.repeat(100)])(
    '長い教材名も拡張子・連番込みで255 UTF-8バイト以内にし、短縮後の衝突を防ぐ（ケース%#）',
    (title) => {
      const usedNames = new Set<string>()
      const names = [title, title, `${title}別名`].map((name) =>
        archiveFileName(materialDownloadFileName(name, 'pdf'), usedNames)
      )
      expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(3)
      expect(names[1]).toMatch(/ \(2\)\.pdf$/)
      expect(names[2]).toMatch(/ \(3\)\.pdf$/)
      for (const name of names) {
        expect(new TextEncoder().encode(name).byteLength).toBeLessThanOrEqual(255)
        expect(name).toMatch(/\.pdf$/)
        expect(name).not.toContain('\uFFFD')
      }
    }
  )

  it('同名・大文字小文字違いの教材を重複しない名前にする', () => {
    const usedNames = new Set<string>()
    expect(
      ['資料', '資料', '資料 (2)', '資料.PDF'].map((title) =>
        archiveFileName(materialDownloadFileName(title, 'pdf'), usedNames)
      )
    ).toEqual(['資料.pdf', '資料 (2).pdf', '資料 (2) (2).pdf', '資料 (3).PDF'])
  })

  it('ZIP本体にも禁止文字・予約名の補正と拡張子を保つ短縮を適用する', () => {
    expect(archiveFileName('CON.zip')).toBe('_CON.zip')
    expect(archiveFileName('コース/講義:入門.zip')).toBe('コース_講義_入門.zip')
    const name = archiveFileName(`${'😀'.repeat(100)}.zip`)
    expect(new TextEncoder().encode(name).byteLength).toBeLessThanOrEqual(255)
    expect(name).toMatch(/\.zip$/)
    expect(name).not.toContain('\uFFFD')
  })
})
