/**
 * Auth0 の appState.returnTo として受け取った値を検証する純関数。
 *
 * ログイン完了後の復帰先はアプリ内の相対パスに限定し、外部サイトへの
 * オープンリダイレクトを防ぐ。以下のいずれかに該当する値はルート '/' に丸める:
 * - '/' で始まらない（絶対 URL など）
 * - '//' で始まる（プロトコル相対 URL）
 * - '/\' で始まる（ブラウザが '//' と解釈しうるバックスラッシュ回避策）
 */
export function resolveReturnTo(returnTo: string | undefined): string {
  if (!returnTo) return '/'
  if (!returnTo.startsWith('/')) return '/'
  if (returnTo.startsWith('//') || returnTo.startsWith('/\\')) return '/'
  return returnTo
}
