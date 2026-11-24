/** オープンリダイレクトを防ぐため、アプリ内の相対パス以外はブラウザが '//' と解釈しうる '/\' も含めて '/' に丸める。 */
export function resolveReturnTo(returnTo: string | undefined): string {
  if (!returnTo) return '/'
  if (!returnTo.startsWith('/')) return '/'
  if (returnTo.startsWith('//') || returnTo.startsWith('/\\')) return '/'
  return returnTo
}
