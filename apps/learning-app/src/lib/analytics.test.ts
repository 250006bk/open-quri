import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  GA_SCRIPT_ID,
  initAnalytics,
  trackEvent,
  setAnalyticsUserId,
  clearAnalyticsUserId,
  sendInitialPageView,
} from './analytics'

function resetAnalyticsState() {
  document.getElementById(GA_SCRIPT_ID)?.remove()
  delete window.gtag
  delete window.dataLayer
}

describe('initAnalytics', () => {
  beforeEach(() => {
    resetAnalyticsState()
  })

  it('Measurement ID 未設定なら gtag.js を読み込まない', () => {
    initAnalytics({ measurementId: undefined, enabled: true })
    expect(document.getElementById(GA_SCRIPT_ID)).toBeNull()
    expect(window.gtag).toBeUndefined()
  })

  it('enabled=false なら gtag.js を読み込まない（開発・テスト環境）', () => {
    initAnalytics({ measurementId: 'G-XXX', enabled: false })
    expect(document.getElementById(GA_SCRIPT_ID)).toBeNull()
    expect(window.gtag).toBeUndefined()
  })

  it('enabled かつ Measurement ID があれば gtag.js を読み込み window.gtag を初期化する', () => {
    initAnalytics({ measurementId: 'G-ABC123', enabled: true })

    const script = document.getElementById(GA_SCRIPT_ID) as HTMLScriptElement | null
    expect(script).not.toBeNull()
    expect(script?.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-ABC123')
    expect(script?.async).toBe(true)
    expect(typeof window.gtag).toBe('function')
    expect(Array.isArray(window.dataLayer)).toBe(true)
  })

  it('config command を Measurement ID 付きで dataLayer に push する', () => {
    initAnalytics({ measurementId: 'G-ABC123', enabled: true })

    const configCall = window.dataLayer?.find((entry): entry is IArguments => {
      return (
        entry !== null &&
        typeof entry === 'object' &&
        (entry as { [k: number]: unknown })[0] === 'config'
      )
    })
    expect(configCall).toBeDefined()
    expect(configCall?.[1]).toBe('G-ABC123')
  })

  it('config command は send_page_view: false を指定し自動 page_view を止める', () => {
    initAnalytics({ measurementId: 'G-ABC123', enabled: true })

    const configCall = window.dataLayer?.find((entry): entry is IArguments => {
      return (
        entry !== null &&
        typeof entry === 'object' &&
        (entry as { [k: number]: unknown })[0] === 'config'
      )
    })
    expect(configCall?.[2]).toEqual({ send_page_view: false })
  })

  it('dataLayer には Array ではなく Arguments オブジェクトを push する（gtag.js 仕様）', () => {
    initAnalytics({ measurementId: 'G-ABC123', enabled: true })

    const firstEntry = window.dataLayer?.[0]
    expect(firstEntry).toBeDefined()
    expect(Array.isArray(firstEntry)).toBe(false)
    expect(Object.prototype.toString.call(firstEntry)).toBe('[object Arguments]')
  })

  it('複数回呼ばれても script タグは 1 つしか追加しない', () => {
    initAnalytics({ measurementId: 'G-ABC123', enabled: true })
    initAnalytics({ measurementId: 'G-ABC123', enabled: true })
    expect(document.querySelectorAll(`#${GA_SCRIPT_ID}`).length).toBe(1)
  })
})
describe('trackEvent()', () => {
  beforeEach(() => {
    resetAnalyticsState()
    vi.unstubAllEnvs()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe('no-op 条件', () => {
    it('PROD=false のとき gtag を呼ばない', () => {
      vi.stubEnv('PROD', false)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('material_view', {
        screen_name: 'material_detail',
        material_id: 'mat-1',
        material_title: 'スライド',
        course_slug: 'llm-2026s',
        document_type: 'file',
      })

      expect(mockGtag).not.toHaveBeenCalled()
    })

    it('VITE_GA_MEASUREMENT_ID が未設定のとき gtag を呼ばない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', '')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('material_view', {
        screen_name: 'material_detail',
        material_id: 'mat-1',
        material_title: 'スライド',
        course_slug: 'llm-2026s',
        document_type: 'file',
      })

      expect(mockGtag).not.toHaveBeenCalled()
    })

    it('window.gtag が undefined のとき例外が発生しない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      window.gtag = undefined

      expect(() => {
        trackEvent('material_view', {
          screen_name: 'material_detail',
          material_id: 'mat-1',
          material_title: 'スライド',
          course_slug: 'llm-2026s',
          document_type: 'file',
        })
      }).not.toThrow()
    })
  })

  describe('共通パラメータ付与', () => {
    it('本番環境かつ ID 設定済みかつ gtag 初期化済みで共通パラメータが付与される', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('material_view', {
        screen_name: 'material_detail',
        material_id: 'mat-1',
        material_title: 'スライド',
        course_slug: 'llm-2026s',
        document_type: 'file',
      })

      expect(mockGtag).toHaveBeenCalledOnce()
      const [, , callParams] = mockGtag.mock.calls[0] as [string, string, Record<string, unknown>]
      expect(callParams.app_name).toBe('learning-app')
      expect(callParams.event_version).toBe(1)
      expect(typeof callParams.page_location).toBe('string')
      expect(typeof callParams.page_path).toBe('string')
    })

    it('イベント名が第 2 引数に渡される', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('quiz_start', {
        screen_name: 'quiz_start',
        quiz_session_correlation_id: 'uuid-123',
        course_slug: 'llm-2026s',
        lecture_slug: 'lecture-01',
      })

      expect(mockGtag).toHaveBeenCalledOnce()
      const [, eventName] = mockGtag.mock.calls[0] as [string, string]
      expect(eventName).toBe('quiz_start')
    })
  })

  describe('material_view パラメータ', () => {
    it('file 教材で material_view イベントを送信する', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('material_view', {
        screen_name: 'material_detail',
        material_id: 'mat-1',
        material_title: 'スライド',
        course_slug: 'llm-2026s',
        document_type: 'file',
      })

      const [, , params] = mockGtag.mock.calls[0] as [string, string, Record<string, unknown>]
      expect(params.screen_name).toBe('material_detail')
      expect(params.material_id).toBe('mat-1')
      expect(params.material_title).toBe('スライド')
      expect(params.course_slug).toBe('llm-2026s')
      expect(params.document_type).toBe('file')
    })
  })

  describe('material_preview パラメータ', () => {
    it('プレビューモードでは material_preview イベントを送信する', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('material_preview', {
        screen_name: 'lecture_detail',
        material_id: 'mat-1',
        material_title: 'スライド',
        course_slug: 'llm-2026s',
        document_type: 'file',
      })

      expect(mockGtag).toHaveBeenCalledOnce()
      const [, eventName, params] = mockGtag.mock.calls[0] as [
        string,
        string,
        Record<string, unknown>,
      ]
      expect(eventName).toBe('material_preview')
      expect(params.screen_name).toBe('lecture_detail')
      expect(params.material_id).toBe('mat-1')
      expect(params.document_type).toBe('file')
    })
  })

  describe('chat_message_send パラメータ', () => {
    it('新規スレッド送信時は thread_correlation_id のみ送信し thread_id は含まれない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('chat_message_send', {
        screen_name: 'lecture_detail',
        thread_kind: 'new',
        thread_correlation_id: 'corr-uuid-abc',
        scope_type: 'lecture',
        attached_material_count: 0,
        message_length: 42,
      })

      const [, , params] = mockGtag.mock.calls[0] as [string, string, Record<string, unknown>]
      expect(params.thread_kind).toBe('new')
      expect(params.thread_correlation_id).toBe('corr-uuid-abc')
      expect(params.thread_id).toBeUndefined()
    })

    it('既存スレッド送信時は thread_id のみ送信し thread_correlation_id は含まれない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('chat_message_send', {
        screen_name: 'material_detail',
        thread_kind: 'existing',
        thread_id: 'thread-real-id',
        scope_type: 'course',
        attached_material_count: 2,
        message_length: 10,
      })

      const [, , params] = mockGtag.mock.calls[0] as [string, string, Record<string, unknown>]
      expect(params.thread_kind).toBe('existing')
      expect(params.thread_id).toBe('thread-real-id')
      expect(params.thread_correlation_id).toBeUndefined()
    })
  })

  describe('quiz_answer パラメータ', () => {
    it('answered ステータスで selected_choice が含まれる', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('quiz_answer', {
        screen_name: 'quiz_answering',
        quiz_session_correlation_id: 'quiz-uuid',
        course_slug: 'llm-2026s',
        lecture_slug: 'lecture-01',
        question_id: 'q-1',
        question_index: 0,
        question_elapsed_ms: 3000,
        answer_status: 'answered',
        selected_choice: 'yes',
      })

      const [, , params] = mockGtag.mock.calls[0] as [string, string, Record<string, unknown>]
      expect(params.answer_status).toBe('answered')
      expect(params.selected_choice).toBe('yes')
    })

    it('skipped ステータスで selected_choice が含まれない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      trackEvent('quiz_answer', {
        screen_name: 'quiz_answering',
        quiz_session_correlation_id: 'quiz-uuid',
        course_slug: 'llm-2026s',
        lecture_slug: 'lecture-01',
        question_id: 'q-1',
        question_index: 0,
        question_elapsed_ms: 1500,
        answer_status: 'skipped',
      })

      const [, , params] = mockGtag.mock.calls[0] as [string, string, Record<string, unknown>]
      expect(params.answer_status).toBe('skipped')
      expect(params.selected_choice).toBeUndefined()
    })
  })
})

describe('setAnalyticsUserId() / clearAnalyticsUserId()', () => {
  beforeEach(() => {
    resetAnalyticsState()
    vi.unstubAllEnvs()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('本番環境かつ ID 設定済みかつ gtag 初期化済みで user_id を設定する', () => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
    const mockGtag = vi.fn()
    window.gtag = mockGtag

    setAnalyticsUserId('11111111-1111-4111-8111-111111111111')

    expect(mockGtag).toHaveBeenCalledExactlyOnceWith('set', {
      user_id: '11111111-1111-4111-8111-111111111111',
    })
  })

  it('本番環境かつ ID 設定済みかつ gtag 初期化済みで user_id をクリアする', () => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
    const mockGtag = vi.fn()
    window.gtag = mockGtag

    clearAnalyticsUserId()

    expect(mockGtag).toHaveBeenCalledExactlyOnceWith('set', { user_id: undefined })
  })

  describe('no-op 条件', () => {
    it('PROD=false のとき gtag を呼ばない', () => {
      vi.stubEnv('PROD', false)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      setAnalyticsUserId('11111111-1111-4111-8111-111111111111')

      expect(mockGtag).not.toHaveBeenCalled()
    })

    it('VITE_GA_MEASUREMENT_ID が未設定のとき gtag を呼ばない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', '')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      setAnalyticsUserId('11111111-1111-4111-8111-111111111111')

      expect(mockGtag).not.toHaveBeenCalled()
    })

    it('window.gtag が undefined のとき例外が発生しない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      window.gtag = undefined

      expect(() => setAnalyticsUserId('11111111-1111-4111-8111-111111111111')).not.toThrow()
      expect(() => clearAnalyticsUserId()).not.toThrow()
    })
  })
})

describe('sendInitialPageView()', () => {
  beforeEach(() => {
    resetAnalyticsState()
    vi.unstubAllEnvs()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('本番環境かつ ID 設定済みかつ gtag 初期化済みで page_view イベントを送信する', () => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
    const mockGtag = vi.fn()
    window.gtag = mockGtag

    sendInitialPageView()

    expect(mockGtag).toHaveBeenCalledOnce()
    const [command, eventName, params] = mockGtag.mock.calls[0] as [
      string,
      string,
      Record<string, unknown>,
    ]
    expect(command).toBe('event')
    expect(eventName).toBe('page_view')
    expect(typeof params.page_location).toBe('string')
    expect(typeof params.page_path).toBe('string')
  })

  it('setAnalyticsUserId の後に呼ぶと同じ gtag インスタンスに user_id が set 済みの状態で送信される', () => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
    const mockGtag = vi.fn()
    window.gtag = mockGtag

    setAnalyticsUserId('11111111-1111-4111-8111-111111111111')
    sendInitialPageView()

    expect(mockGtag).toHaveBeenNthCalledWith(1, 'set', {
      user_id: '11111111-1111-4111-8111-111111111111',
    })
    expect(mockGtag).toHaveBeenNthCalledWith(2, 'event', 'page_view', expect.any(Object))
  })

  describe('no-op 条件', () => {
    it('PROD=false のとき gtag を呼ばない', () => {
      vi.stubEnv('PROD', false)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      sendInitialPageView()

      expect(mockGtag).not.toHaveBeenCalled()
    })

    it('VITE_GA_MEASUREMENT_ID が未設定のとき gtag を呼ばない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', '')
      const mockGtag = vi.fn()
      window.gtag = mockGtag

      sendInitialPageView()

      expect(mockGtag).not.toHaveBeenCalled()
    })

    it('window.gtag が undefined のとき例外が発生しない', () => {
      vi.stubEnv('PROD', true)
      vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TESTID')
      window.gtag = undefined

      expect(() => sendInitialPageView()).not.toThrow()
    })
  })
})
