import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { aiNotice } from '../aiNotice'
import type { DesktopBridge, SetupStatus } from '../bridge'

export type SetupPageKind = 'setup' | 'settings'

const messageOf = (error: unknown) =>
  (error as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/** 準備が済み、知らせることもないので、押すだけの画面を挟まずに学習の画面へ進める */
export const isReady = ({ quriSignedIn, ai }: SetupStatus) =>
  quriSignedIn && ai.connection !== null && aiNotice(ai) === ''

/** 準備画面と設定画面の状態と操作。画面を切り替えても失わないよう、入力中のキーと待っているサインインもここで持つ */
export function useDesktopSetup(bridge: DesktopBridge, page: SetupPageKind) {
  const [actionError, setActionError] = useState('')
  const [quriCode, setQuriCode] = useState<{ code: string; url: string } | null>(null)
  const [chatgptUrl, setChatgptUrl] = useState<string | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [apiKeyError, setApiKeyError] = useState('')
  const [checkingApiKey, setCheckingApiKey] = useState(false)
  const quriLoginRun = useRef(0)
  const chatgptLoginRun = useRef(0)

  const query = useQuery({
    queryKey: ['desktop-setup-status', page],
    queryFn: async () => {
      const status = await bridge.status()
      if (page === 'setup' && isReady(status)) await bridge.openApp()
      return status
    },
  })
  const refresh = async () => {
    await query.refetch()
  }
  const failed = query.isError && !query.isFetching

  useEffect(() => {
    bridge.onQuriCode((code, url) => setQuriCode({ code, url }))
    bridge.onChatgptUrl(setChatgptUrl)
  }, [bridge])

  const clearError = () => setActionError('')
  const clearApiKey = () => {
    setApiKey('')
    setApiKeyError('')
  }

  // 終わったら、成功でも失敗でも状態を読み直す
  const run = async (action: () => Promise<void>) => {
    clearError()
    try {
      await action()
    } catch (error) {
      setActionError(messageOf(error))
    }
    await refresh()
  }

  // 待つ間もボタンを押せるままにし、押し直したらやり直す。画面を戻すのは、最後に始めたものが終わったときだけ
  const quriLogin = async () => {
    const current = ++quriLoginRun.current
    clearError()
    const error = await bridge.quriLogin().then(() => '', messageOf)
    if (current !== quriLoginRun.current) return
    setActionError(error)
    setQuriCode(null)
    await refresh()
  }

  const chatgptLogin = async () => {
    const current = ++chatgptLoginRun.current
    clearError()
    setChatgptUrl(null)
    const error = await bridge.chatgptLogin().then(() => null, messageOf)
    if (error === null) clearApiKey()
    if (current !== chatgptLoginRun.current) return
    if (error !== null) setActionError(error)
    setChatgptUrl(null)
    await refresh()
  }

  const connectApiKey = async () => {
    setApiKeyError('')
    setCheckingApiKey(true)
    try {
      await bridge.connectApiKey(apiKey)
      clearApiKey()
      // 接続できると、バックエンドは待っているサインインを止める。止まった知らせを失敗として残さない
      clearError()
      await refresh()
    } catch (error) {
      setApiKeyError(messageOf(error))
    } finally {
      setCheckingApiKey(false)
    }
  }

  const disconnectAi = async () => {
    clearError()
    try {
      await bridge.disconnectAi()
      // 解除すると、バックエンドは確かめている API キーと待っているサインインも止める。止まった知らせを失敗として残さない
      clearError()
      setApiKeyError('')
      await refresh()
    } catch (error) {
      setActionError(messageOf(error))
    }
  }

  return {
    page,
    status: query.data,
    error: failed ? messageOf(query.error) : actionError,
    failed,
    refresh,
    retry: () => {
      clearError()
      return refresh()
    },
    clearError,
    reportError: (error: unknown) => setActionError(messageOf(error)),
    openApp: () => run(bridge.openApp),
    quri: {
      code: quriCode,
      login: quriLogin,
      copyUrl: bridge.copyQuriLoginUrl,
      // メインプロセスが準備画面に替えるので、状態は読み直さない
      logout: () => bridge.quriLogout().catch((error) => setActionError(messageOf(error))),
    },
    chatgpt: { url: chatgptUrl, login: chatgptLogin, copyUrl: bridge.copyChatgptLoginUrl },
    apiKey: {
      value: apiKey,
      change: setApiKey,
      error: apiKeyError,
      checking: checkingApiKey,
      connect: connectApiKey,
      clear: clearApiKey,
    },
    disconnectAi,
    deleteAiLeftover: () => run(bridge.deleteAiLeftover),
    addFolder: () => run(() => bridge.addFolder()),
    removeFolder: (folder: string) => run(() => bridge.removeFolder(folder)),
  }
}

export type DesktopSetup = ReturnType<typeof useDesktopSetup>
