/**
 * ノートブック教材の Google Colab 連携で使う URL ユーティリティ。
 *
 * 教材には Google ドライブのファイル ID（`google_drive_file_id`）だけが紐づき、
 * Colab URL の組み立てはフロントエンドが行う（契約には導出値を持たせない）。
 */

/** Google ドライブのファイル ID から、そのノートブックを Colab で開く URL を組み立てる。 */
export function buildColabUrl(fileId: string): string {
  return `https://colab.research.google.com/drive/${fileId}`
}

/**
 * Google ドライブ（マイドライブ）の固定 URL。
 * Colab でコピーしたノートブックの場所は Quri から観測できないため、一覧へ誘導する。
 */
export const MY_DRIVE_URL = 'https://drive.google.com/drive/my-drive'
