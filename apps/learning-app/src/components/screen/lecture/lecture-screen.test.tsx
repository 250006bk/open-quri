import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LectureScreen } from './lecture-screen'
import type { MaterialItem } from './lecture-screen'

const baseMaterial: MaterialItem = {
  id: 'mat-1',
  title: 'サンプル教材',
  documentType: 'file',
  description: 'PDF · 1ページ',
  externalUrl: null,
  googleDriveFileId: null,
  isChatReferenceable: true,
}

describe('LectureScreen', () => {
  describe('material notice (チャット参照対象外サブラベル)', () => {
    it('isChatReferenceable=false の教材に「チャット参照対象外」のサブラベルを表示する', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[{ ...baseMaterial, isChatReferenceable: false }]}
        />
      )
      expect(
        screen.getByText('この資料に対する質問は現在サポートされていません')
      ).toBeInTheDocument()
    })

    it('isChatReferenceable=true の教材ではサブラベルを表示しない', () => {
      render(
        <LectureScreen
          title="サンプル講義"
          materials={[{ ...baseMaterial, isChatReferenceable: true }]}
        />
      )
      expect(
        screen.queryByText('この資料に対する質問は現在サポートされていません')
      ).not.toBeInTheDocument()
    })
  })
})
