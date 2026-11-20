export type ZipArchiveEntry = {
  name: string
  data: Uint8Array
}

export const ZIP_COMPRESSION_METHOD = {
  store: 0,
  deflate: 8,
} as const

const STORE_EXTENSIONS = new Set([
  '7z',
  'aac',
  'apng',
  'avi',
  'avif',
  'br',
  'bz2',
  'docm',
  'docx',
  'dotm',
  'dotx',
  'flac',
  'flv',
  'gif',
  'gz',
  'heic',
  'heif',
  'j2k',
  'jfif',
  'jp2',
  'jpe',
  'jpeg',
  'jpg',
  'jxl',
  'm4a',
  'm4v',
  'mkv',
  'mov',
  'mp3',
  'mp4',
  'mpeg',
  'mpg',
  'odp',
  'ods',
  'odt',
  'oga',
  'ogg',
  'ogv',
  'ogx',
  'opus',
  'png',
  'potm',
  'potx',
  'ppsm',
  'ppsx',
  'pptm',
  'pptx',
  'rar',
  'tbz2',
  'tgz',
  'txz',
  'webm',
  'webp',
  'wmv',
  'xlsb',
  'xlsm',
  'xlsx',
  'xltm',
  'xltx',
  'xz',
  'zip',
  'zst',
])

/** 既圧縮形式はSTORE、それ以外は可逆圧縮のDEFLATEを使う。 */
export function zipCompressionMethod(fileName: string): number {
  const extension = fileName.split('.').pop()?.toLowerCase()
  return extension && STORE_EXTENSIONS.has(extension)
    ? ZIP_COMPRESSION_METHOD.store
    : ZIP_COMPRESSION_METHOD.deflate
}

/** 複数ファイルを、ブラウザが1回で保存できるZIPへまとめる。 */
export async function createZipArchive(
  entries: ZipArchiveEntry[],
  signal?: AbortSignal
): Promise<Blob> {
  signal?.throwIfAborted()
  const { Uint8ArrayReader, BlobWriter, ZipWriter } = await import('@zip.js/zip.js')
  signal?.throwIfAborted()
  const writer = new ZipWriter(new BlobWriter('application/zip'))

  // 圧縮を1件ずつ完了させ、複数の教材が同時に圧縮用メモリを使うことを避ける。
  for (const entry of entries) {
    signal?.throwIfAborted()
    const compressionMethod = zipCompressionMethod(entry.name)
    await writer.add(entry.name, new Uint8ArrayReader(entry.data), {
      compressionMethod,
      level: compressionMethod === ZIP_COMPRESSION_METHOD.store ? 0 : 6,
      signal,
    })
  }

  signal?.throwIfAborted()
  return writer.close()
}
