import type { AiConnectionKind, AiStatus } from './bridge'

const REJECTED: Record<AiConnectionKind, string> = {
  chatgpt:
    'ChatGPTとの接続が無効になりました（期限が切れた、ChatGPTの設定で接続を外したなど）。もう一度サインインしてください。',
  api_key:
    'OpenAIのAPIキーが無効になりました（キーを削除したなど）。使えるキーで、もう一度接続してください。',
}

/** 接続しただけでは済まず、学ぶ人に知らせることがあるときの文。なければ空 */
export function aiNotice({ connection, storage, leftover, rejected }: AiStatus): string {
  const notices: string[] = []
  if (!connection && rejected) notices.push(REJECTED[rejected])
  else if (!connection && storage === 'unreadable') {
    notices.push(
      '保存した接続の情報を読めませんでした（macでキーチェーンの使用が許可されなかったなど）。もう一度接続してください。'
    )
  }
  // 次の起動で起きることが変わるので、保存できなかったことより優先する
  if (leftover) {
    notices.push(
      '前の接続の情報をファイルから消せなかったため、次に起動したときに、前の接続に戻ることがあります。'
    )
  } else if (storage === 'unsaved') {
    notices.push(
      '接続の情報を暗号化して保存できなかったため、次に起動したときに、もう一度接続が必要です。'
    )
  }
  return notices.join('')
}
