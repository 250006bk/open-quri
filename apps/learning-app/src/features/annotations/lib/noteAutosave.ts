import type { NewNotePageRef, NoteSaveStatus, NoteView } from '../types'
import { isNoteBodyBlank, NOTE_BODY_MAX_CHARS, countNoteBodyChars } from './noteBody'

export type NoteSaveFailure = Exclude<NoteSaveStatus, 'idle'>

/** 作成に成功したら、サーバーにある本文と作成日時を返す（同じ ID の付箋が既にあれば、本文は上書きされない） */
export type NoteSendResult =
  | { ok: true; body?: string; createdAt?: string }
  | { ok: false; failure: NoteSaveFailure; outcomeUnknown?: true }

/** 付箋をサーバーへ送る処理。HTTP の応答から失敗の種類を決めるのは、これを実装する側の責務（削除の 404 は成功として返す） */
export type NoteSender = {
  create: (note: {
    id: string
    body: string
    page: NewNotePageRef | null
  }) => Promise<NoteSendResult>
  update: (id: string, body: string) => Promise<NoteSendResult>
  delete: (id: string) => Promise<NoteSendResult>
}

/** サーバーに保存済みの付箋 */
export type SavedNote = Pick<NoteView, 'id' | 'body' | 'page' | 'createdAt'>

type Entry = Omit<NoteView, 'isDeleting'> & {
  persistence:
    | {
        kind: 'local' | 'create-unknown'
        page: NewNotePageRef | null
        onCreated?: (note: SavedNote) => void
      }
    | { kind: 'saved'; confirmedBody: string | null }
  wantDeleted: boolean
  /** 削除の確認で選んだ削除。欄を空にして離れた削除と違い、書き直しても削除を取りやめない */
  deleteConfirmed: boolean
  inFlight: 'save' | 'delete' | null
  /** 自動で送り直さない失敗が起き、送信を止めている。422 のときだけ、書き直すとまた送れる */
  frozen: boolean
  /** 送信中に、次の送信も必要になった */
  sendRequested: boolean
  idleTimer: ReturnType<typeof setTimeout> | null
  intervalTimer: ReturnType<typeof setTimeout> | null
}

type Options = {
  sender: NoteSender
  /** 入力が止まってから保存するまでの時間 */
  idleMs: number
  /** 入力が続いている間に保存する間隔。通信エラーの後もこの間隔で送り直す */
  intervalMs: number
  onUpdated?: (id: string, body: string) => void
  onDeleted?: (id: string) => void
}

const isSendableBody = (body: string) =>
  !isNoteBodyBlank(body) && countNoteBodyChars(body) <= NOTE_BODY_MAX_CHARS

/** 送る変更が残っているか（送信を止めている付箋では、変更があっても false） */
function hasPendingWork(entry: Entry) {
  if (entry.frozen) return false
  if (entry.wantDeleted) return entry.persistence.kind !== 'local'
  if (!isSendableBody(entry.body)) return false
  return entry.persistence.kind !== 'saved' || entry.body !== entry.persistence.confirmedBody
}

function isUnsaved(entry: Entry) {
  if (entry.inFlight || entry.wantDeleted) return true
  if (entry.saveStatus !== 'idle') return true
  const { persistence } = entry
  if (persistence.kind === 'saved') return entry.body !== persistence.confirmedBody
  return persistence.kind === 'create-unknown' || !isNoteBodyBlank(entry.body)
}

/** 付箋を自動で保存する。入力が止まったとき、入力中の一定間隔ごと、欄を離れたときなどに送る。同じ付箋への送信は 1 つずつ順に行い、別の付箋の送信は待たない */
export function createNoteAutosave({ sender, idleMs, intervalMs, onUpdated, onDeleted }: Options) {
  const entries = new Map<string, Entry>()
  const listeners = new Set<() => void>()
  /** 画面から外れた後は true。離れるときまでに予約した送信だけを続ける */
  let stopped = false
  let snapshot = new Map<string, NoteView>()

  const publish = () => {
    snapshot = new Map(
      [...entries].map(([id, entry]) => [
        id,
        {
          id,
          body: entry.body,
          page: entry.page,
          createdAt: entry.createdAt,
          saveStatus: entry.saveStatus,
          isDeleting: entry.inFlight === 'delete' || entry.deleteConfirmed,
        },
      ])
    )
    listeners.forEach((listener) => listener())
  }

  const clearTimers = (entry: Entry) => {
    if (entry.idleTimer) clearTimeout(entry.idleTimer)
    if (entry.intervalTimer) clearTimeout(entry.intervalTimer)
    entry.idleTimer = null
    entry.intervalTimer = null
  }

  const armInterval = (entry: Entry) => {
    if (stopped || entry.intervalTimer || !hasPendingWork(entry)) return
    entry.intervalTimer = setTimeout(() => {
      entry.intervalTimer = null
      send(entry)
    }, intervalMs)
  }

  const drop = (entry: Entry) => {
    clearTimers(entry)
    entries.delete(entry.id)
  }

  const releaseIfSaved = (entry: Entry) => {
    if (
      entry.persistence.kind !== 'saved' ||
      entry.inFlight ||
      entry.wantDeleted ||
      entry.body !== entry.persistence.confirmedBody
    )
      return
    // 認証エラーで保存できなかった後でも、サーバーに保存済みの本文に戻っていれば、送る変更はない
    if (entry.saveStatus === 'unreachable') entry.saveStatus = 'idle'
    if (entry.saveStatus === 'idle') drop(entry)
  }

  const settledWaiters = new Set<() => void>()
  const notifyIfSettled = () => {
    if ([...entries.values()].some((entry) => entry.inFlight)) return
    settledWaiters.forEach((resolve) => resolve())
    settledWaiters.clear()
  }

  const finish = (
    entry: Entry,
    result: NoteSendResult,
    apply: (saved: { body?: string; createdAt?: string }) => void
  ) => {
    const operation = entry.inFlight
    entry.inFlight = null
    if (result.ok) {
      apply(result)
    } else {
      if (result.outcomeUnknown) {
        const { persistence } = entry
        if (persistence.kind === 'saved') persistence.confirmedBody = null
        else if (operation === 'save') persistence.kind = 'create-unknown'
      }
      entry.saveStatus = result.failure
      entry.frozen =
        result.failure !== 'unreachable' && (operation === 'delete' || !entry.wantDeleted)
    }
    if (entries.get(entry.id) === entry) {
      if (entry.sendRequested) {
        entry.sendRequested = false
        send(entry, true)
      } else {
        armInterval(entry)
      }
      releaseIfSaved(entry)
    }
    publish()
    notifyIfSettled()
  }

  function send(entry: Entry, wasRequested = false) {
    if (stopped && !wasRequested) return
    if (entry.inFlight) {
      entry.sendRequested = true
      return
    }
    if (entry.wantDeleted && entry.persistence.kind === 'local') {
      drop(entry)
      publish()
      return
    }
    if (!hasPendingWork(entry)) return
    clearTimers(entry)
    entry.inFlight = entry.wantDeleted ? 'delete' : 'save'
    // 送信を始めても失敗の状態は消さない（送り直すたびに、失敗の表示が消えたり出たりしないように）
    publish()

    if (entry.wantDeleted) {
      void sender.delete(entry.id).then((result) =>
        finish(entry, result, () => {
          drop(entry)
          onDeleted?.(entry.id)
        })
      )
      return
    }
    const body = entry.body
    const { persistence } = entry
    if (persistence.kind !== 'saved') {
      void sender.create({ id: entry.id, body, page: persistence.page }).then((result) =>
        finish(entry, result, (saved) => {
          const savedBody = saved.body ?? body
          entry.persistence = { kind: 'saved', confirmedBody: savedBody }
          entry.createdAt = saved.createdAt ?? entry.createdAt
          entry.saveStatus = 'idle'
          persistence.onCreated?.({
            id: entry.id,
            body: savedBody,
            page: entry.page,
            createdAt: entry.createdAt,
          })
        })
      )
      return
    }
    void sender.update(entry.id, body).then((result) =>
      finish(entry, result, () => {
        persistence.confirmedBody = body
        entry.saveStatus = 'idle'
        onUpdated?.(entry.id, body)
      })
    )
  }

  const leave = (entry: Entry) => {
    if (isNoteBodyBlank(entry.body)) {
      if (entry.persistence.kind === 'local' && !entry.inFlight) {
        drop(entry)
        publish()
        return
      }
      entry.wantDeleted = true
      entry.frozen = false
    }
    send(entry)
  }

  const track = (note: SavedNote, persistence: Entry['persistence']): Entry => {
    const entry: Entry = {
      ...note,
      saveStatus: 'idle',
      persistence,
      wantDeleted: false,
      deleteConfirmed: false,
      inFlight: null,
      frozen: false,
      sendRequested: false,
      idleTimer: null,
      intervalTimer: null,
    }
    entries.set(note.id, entry)
    return entry
  }

  const entryOf = (id: string, saved?: SavedNote) =>
    entries.get(id) ?? (saved && track(saved, { kind: 'saved', confirmedBody: saved.body }))

  return {
    /** 「付箋を作成」で追加した空の付箋を登録する。ID はクライアントが発行し、最初の保存でサーバーに作成する。作成できたら `onCreated` を呼ぶ */
    startNew(
      id: string,
      page: NewNotePageRef | null,
      createdAt: string,
      onCreated?: (note: SavedNote) => void
    ) {
      track({ id, body: '', page, createdAt }, { kind: 'local', page, onCreated })
      publish()
    },

    /** `saved` は、まだ自動保存に登録していない付箋を初めて書き換えるときに渡す、サーバーの値 */
    edit(id: string, body: string, saved?: SavedNote) {
      const entry = entryOf(id, saved)
      if (!entry) return
      if (entry.body === body) {
        releaseIfSaved(entry)
        return
      }
      entry.body = body
      if (
        entry.wantDeleted &&
        !entry.deleteConfirmed &&
        entry.inFlight !== 'delete' &&
        !isNoteBodyBlank(body)
      ) {
        entry.wantDeleted = false
      }
      if (entry.saveStatus === 'invalid') {
        entry.saveStatus = 'idle'
        entry.frozen = false
      }
      if (entry.idleTimer) clearTimeout(entry.idleTimer)
      entry.idleTimer = null
      if (hasPendingWork(entry)) {
        entry.idleTimer = setTimeout(() => {
          entry.idleTimer = null
          send(entry)
        }, idleMs)
        armInterval(entry)
      } else if (entry.intervalTimer && entry.saveStatus !== 'unreachable') {
        clearTimeout(entry.intervalTimer)
        entry.intervalTimer = null
      }
      releaseIfSaved(entry)
      publish()
    },

    /** 欄を離れたときに呼ぶ。空なら確認なしで削除し、そうでなければ未送信の変更をすぐに送る */
    blur(id: string) {
      const entry = entries.get(id)
      if (entry) leave(entry)
    },

    /** パネルを閉じるときと画面を離れるときに呼ぶ。すべての欄を離れたときと同じ処理をする */
    leaveAll() {
      entries.forEach(leave)
    },

    flushAll() {
      entries.forEach((entry) => send(entry))
    },

    /** 削除の確認で「削除」を選んだときに呼ぶ。失敗して送信を止めている付箋でも送る */
    requestDelete(id: string, saved?: SavedNote) {
      // 確認を表示している間に別のタブで削除され、一覧の再取得で付箋がなくなっていれば、何もしない
      const entry = entryOf(id, saved)
      if (!entry) return
      entry.wantDeleted = true
      entry.deleteConfirmed = true
      entry.frozen = false
      send(entry)
    },

    /** 送信中のものと、その後に続けて送るものがすべて終わったら解決する */
    whenSettled(): Promise<void> {
      return new Promise((resolve) => {
        settledWaiters.add(resolve)
        notifyIfSettled()
      })
    },

    hasUnsaved() {
      return [...entries.values()].some(isUnsaved)
    },

    getSnapshot(): ReadonlyMap<string, NoteView> {
      return snapshot
    },

    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    /** 画面から外れたときに呼ぶ。StrictMode でマウントし直されても使えるよう、start で再開できる */
    stop() {
      stopped = true
      entries.forEach(clearTimers)
    },

    start() {
      stopped = false
    },
  }
}
