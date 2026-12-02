// 解決先のオリジンを比べるためだけの基準。2 つ使うのは、ホストを名指しする値（'//host/…'）がどちらの基準でも同じホストに解決され、少なくとも片方と食い違うため
const BASES = ['https://a.invalid', 'https://b.invalid']

function staysInApp(path: string): boolean {
  try {
    return BASES.every((base) => new URL(path, base).origin === base)
  } catch {
    return false
  }
}

/** オープンリダイレクトを防ぐため、ブラウザと同じ規則で解決してアプリの外のオリジンになる戻り先は '/' に丸める（'//'・'/\' に加え、間にタブや改行を挟んだ形も外へ解決される）。 */
export function resolveReturnTo(returnTo: string | undefined): string {
  return returnTo?.startsWith('/') && staysInApp(returnTo) ? returnTo : '/'
}
