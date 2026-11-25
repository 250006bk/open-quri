import { http, HttpResponse } from 'msw'
import type { components } from '@quri/contracts/types'
import { findMaterialDocumentInfo, type MaterialDocumentInfo } from './materials'

type Annotation = components['schemas']['Annotation']

let annotations: Array<Annotation & { material_id: string }> = []

/** テスト用: インメモリ state をリセット */
export function resetAnnotationsState() {
  annotations = []
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BODY_MAX_CODE_POINTS = 10000
const PAGE_NUMBER_MAX = 100000

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const hasOnlyKeys = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key))

const isValidBody = (body: unknown): body is string =>
  typeof body === 'string' &&
  [...body].length <= BODY_MAX_CODE_POINTS &&
  body.trim() !== '' &&
  !body.includes('\u0000')

const validationError = (detail: string) => HttpResponse.json({ detail }, { status: 422 })

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return undefined
  }
}

function toAnnotationResponse({
  id,
  kind,
  body,
  page,
  created_at,
}: Annotation & { material_id: string }): Annotation {
  return { id, kind, body, page, created_at }
}

function isValidPageReference(
  page: unknown,
  documentInfo: MaterialDocumentInfo
): page is { document_id: string; page_number: number } {
  return (
    isRecord(page) &&
    hasOnlyKeys(page, ['document_id', 'page_number']) &&
    // 既存モックのドキュメント ID は UUID 形式でないため、形式でなく教材への帰属で弾く
    typeof page.document_id === 'string' &&
    Number.isInteger(page.page_number) &&
    (page.page_number as number) >= 1 &&
    (page.page_number as number) <= PAGE_NUMBER_MAX &&
    documentInfo.isPdf &&
    documentInfo.documentIds.includes(page.document_id)
  )
}

export const annotationsHandlers = [
  http.get('/v1/materials/:materialId/annotations', ({ params }) => {
    const { materialId } = params as { materialId: string }
    // 一覧・作成とも、既存モックの教材 ID が UUID 形式でないため形式の 422 は再現せず、未知の ID を 404 にする
    if (!findMaterialDocumentInfo(materialId)) {
      return HttpResponse.json({ detail: 'Material not found' }, { status: 404 })
    }
    const sorted = annotations
      .filter((a) => a.material_id === materialId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
    return HttpResponse.json(sorted.map(toAnnotationResponse))
  }),

  http.post('/v1/materials/:materialId/notes', async ({ params, request }) => {
    const { materialId } = params as { materialId: string }
    const documentInfo = findMaterialDocumentInfo(materialId)
    if (!documentInfo) {
      return HttpResponse.json({ detail: 'Material not found' }, { status: 404 })
    }

    const body = await readJson(request)
    if (
      !isRecord(body) ||
      !hasOnlyKeys(body, ['id', 'body', 'page']) ||
      typeof body.id !== 'string' ||
      !UUID_PATTERN.test(body.id) ||
      !isValidBody(body.body)
    ) {
      return validationError('Invalid note')
    }
    if ('page' in body && !isValidPageReference(body.page, documentInfo)) {
      return validationError('Invalid page reference')
    }

    const existing = annotations.find((a) => a.id === body.id)
    if (existing) {
      if (existing.material_id === materialId && existing.kind === 'note') {
        return HttpResponse.json(toAnnotationResponse(existing), { status: 200 })
      }
      return HttpResponse.json(
        { detail: 'Annotation id is already in use', error_code: 'annotation_id_conflict' },
        { status: 409 }
      )
    }

    const now = new Date().toISOString()
    const page = 'page' in body ? (body.page as { document_id: string; page_number: number }) : null
    const created = {
      id: body.id,
      kind: 'note' as const,
      body: body.body,
      page: page && { document_id: page.document_id, page_number: page.page_number },
      created_at: now,
      material_id: materialId,
    }
    annotations.push(created)
    return HttpResponse.json(toAnnotationResponse(created), { status: 201 })
  }),

  http.patch('/v1/notes/:noteId', async ({ params, request }) => {
    const { noteId } = params as { noteId: string }
    if (!UUID_PATTERN.test(noteId)) {
      return validationError('Invalid note id')
    }
    const note = annotations.find((a) => a.id === noteId && a.kind === 'note')
    if (!note) {
      return HttpResponse.json({ detail: 'Note not found' }, { status: 404 })
    }

    const body = await readJson(request)
    if (!isRecord(body) || !hasOnlyKeys(body, ['body']) || !isValidBody(body.body)) {
      return validationError('Invalid note body')
    }

    note.body = body.body
    return new HttpResponse(null, { status: 204 })
  }),

  http.delete('/v1/notes/:noteId', ({ params }) => {
    const { noteId } = params as { noteId: string }
    if (!UUID_PATTERN.test(noteId)) {
      return validationError('Invalid note id')
    }
    if (!annotations.some((a) => a.id === noteId && a.kind === 'note')) {
      return HttpResponse.json({ detail: 'Note not found' }, { status: 404 })
    }
    annotations = annotations.filter((a) => a.id !== noteId)
    return new HttpResponse(null, { status: 204 })
  }),
]
