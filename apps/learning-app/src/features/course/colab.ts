// 契約は導出値を持たず Google ドライブのファイル ID だけを返すので、Colab の URL はここで組み立てる

/** Google ドライブのファイル ID から、そのノートブックを Colab で開く URL を組み立てる。 */
export function buildColabUrl(fileId: string): string {
  return `https://colab.research.google.com/drive/${fileId}`
}

/** Colab でコピーしたノートブックの場所は Quri から観測できないため、マイドライブの一覧へ誘導する */
export const MY_DRIVE_URL = 'https://drive.google.com/drive/my-drive'
