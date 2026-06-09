export type MaterialType = 'pdf' | 'notebook' | 'unknown'

/** content_url のパス部分の拡張子から教材の種別を判定する */
export function detectMaterialType(contentUrl: string): MaterialType {
  try {
    const pathname = new URL(contentUrl, window.location.origin).pathname
    if (pathname.endsWith('.ipynb')) return 'notebook'
    if (pathname.endsWith('.pdf')) return 'pdf'
  } catch {
    // URL としてパースできない場合は query / hash を落として拡張子で判定する
    const path = contentUrl.split('?')[0].split('#')[0]
    if (path.endsWith('.ipynb')) return 'notebook'
    if (path.endsWith('.pdf')) return 'pdf'
  }
  return 'unknown'
}
