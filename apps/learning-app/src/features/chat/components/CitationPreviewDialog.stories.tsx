import { useState, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import createClient from 'openapi-fetch'
import createQueryClient from 'openapi-react-query'
import type { components, paths } from '@quri/contracts/types'
import { ApiProvider } from '@/lib/api-context'
import { t } from '@/i18n/messages'
import { MaterialPreview } from '@/features/course'
import { CitationPreviewDialog } from './citation-preview-dialog'

// 抜粋の方向確認に絞るため、内容 URL のないドキュメントを契約どおりに返す。
const arabicDocument = {
  id: '660e8400-e29b-41d4-a716-446655440001',
  material_id: '550e8400-e29b-41d4-a716-446655440000',
  locale: 'ar',
  title: 'مصدر المحاضرة',
  document_type: 'file',
  indexing_status: 'indexed',
  revised_at: '2026-04-01T10:00:00+09:00',
  downloadable: false,
  content_url: null,
} satisfies components['schemas']['MaterialDocumentDetail']

function CitationStoryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient())
  const [apiContext] = useState(() => {
    const client = createClient<paths>({
      baseUrl: 'https://storybook.example',
      fetch: async (request) => {
        if (
          request.method !== 'GET' ||
          new URL(request.url).pathname !== `/v1/documents/${arabicDocument.id}`
        ) {
          throw new Error('ストーリーに定義していない教材リクエスト')
        }
        return Response.json(arabicDocument)
      },
    })
    return { client, api: createQueryClient(client) }
  })
  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider value={apiContext}>{children}</ApiProvider>
    </QueryClientProvider>
  )
}

const meta = {
  title: 'Components/chat/CitationPreviewDialog',
  component: CitationPreviewDialog,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    onClose: () => {},
    renderPreview: (s) => (
      <MaterialPreview
        materialId={s.materialId}
        documentId={s.documentId}
        initialPage={s.pageNumber}
      />
    ),
  },
} satisfies Meta<typeof CitationPreviewDialog>

export default meta
type Story = StoryObj<typeof meta>

/** 参照先のドキュメントを特定できない過去の引用は、別の版へ置き換えず開けない旨を案内し、抜粋は残す */
export const UnidentifiedDocument: Story = {
  args: {
    source: {
      title: '第1回 講義スライド',
      excerpt: 'ニューラルネットワークは誤差逆伝播法によって学習する',
      materialId: 'mat-1',
      documentId: null,
      documentLocale: null,
      pageNumber: 12,
    },
  },
}

/** documentLocale が分かる引用の抜粋は、UI が LTR でも元文書の言語と方向で表示する */
export const ArabicDocumentExcerpt: Story = {
  decorators: [
    (Story) => (
      <CitationStoryProvider>
        <Story />
      </CitationStoryProvider>
    ),
  ],
  args: {
    source: {
      title: 'مصدر المحاضرة',
      excerpt: 'تعمل الشبكات العصبية على التعلّم باستخدام الانتشار العكسي للخطأ.',
      materialId: arabicDocument.material_id,
      documentId: arabicDocument.id,
      documentLocale: 'ar',
      pageNumber: 12,
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByText(t('material_unavailable_content'))).toBeVisible()
    await expect(
      body.getByText('تعمل الشبكات العصبية على التعلّم باستخدام الانتشار العكسي للخطأ.')
    ).toBeVisible()
  },
}
