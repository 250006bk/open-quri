// @vitest-environment node
import { BlobReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'
import { describe, expect, it } from 'vitest'
import { createZipArchive, ZIP_COMPRESSION_METHOD, zipCompressionMethod } from './createZipArchive'

describe('createZipArchive', () => {
  it('複数ファイルを格納し、展開後のバイト列を変えない', async () => {
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 1, 2, 3])
    const notebook = new TextEncoder().encode(
      JSON.stringify({ cells: [{ cell_type: 'markdown', source: ['こんにちは'] }] })
    )
    const archive = await createZipArchive([
      { name: '講義資料.pdf', data: pdf },
      { name: '演習.ipynb', data: notebook },
    ])

    expect(archive).toBeInstanceOf(Blob)
    expect(archive.type).toBe('application/zip')
    const reader = new ZipReader(new BlobReader(archive))
    const entries = await reader.getEntries()
    expect(entries.map((entry) => entry.filename)).toEqual(['講義資料.pdf', '演習.ipynb'])
    expect(entries.map((entry) => entry.compressionMethod)).toEqual([
      ZIP_COMPRESSION_METHOD.deflate,
      ZIP_COMPRESSION_METHOD.deflate,
    ])
    expect(Array.from(await entries[0]!.getData!(new Uint8ArrayWriter()))).toEqual(Array.from(pdf))
    expect(Array.from(await entries[1]!.getData!(new Uint8ArrayWriter()))).toEqual(
      Array.from(notebook)
    )
    await reader.close()
  })

  it.each(['photo.jpg', 'image.png', 'movie.mp4', 'report.docx', 'archive.zip'])(
    '既圧縮形式 %s はSTOREを選ぶ',
    (fileName) => {
      expect(zipCompressionMethod(fileName)).toBe(ZIP_COMPRESSION_METHOD.store)
    }
  )

  it.each([
    'image.avif',
    'photo.heic',
    'photo.heif',
    'photo.jfif',
    'photo.jxl',
    'photo.jp2',
    'sound.ogg',
    'sound.oga',
    'sound.opus',
    'sound.flac',
    'sound.aac',
    'sound.m4a',
    'movie.ogv',
    'movie.MOV',
    'movie.mkv',
    'movie.m4v',
    'movie.avi',
    'movie.mpg',
    'document.docm',
    'sheet.XLSM',
    'slides.pptm',
    'template.dotx',
    'slideshow.ppsx',
    'document.odt',
    'sheet.ods',
    'slides.odp',
    'archive.bz2',
    'archive.xz',
    'archive.zst',
    'archive.tgz',
  ])('既圧縮形式 %s を実ZIPにSTOREで格納し、展開後のバイトを保持する', async (fileName) => {
    const original = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 1, 2, 3])
    const archive = await createZipArchive([{ name: fileName, data: original }])
    const reader = new ZipReader(new BlobReader(archive))
    const entries = await reader.getEntries()
    expect(entries[0]!.filename).toBe(fileName)
    expect(entries[0]!.compressionMethod).toBe(ZIP_COMPRESSION_METHOD.store)
    expect(await entries[0]!.getData!(new Uint8ArrayWriter())).toEqual(original)
    await reader.close()
  })

  it.each(['notebook.ipynb', 'notes.txt', 'data.json', 'slides.pdf', 'unknown.bin'])(
    'テキスト・PDF・不明形式 %s はDEFLATEを選ぶ',
    (fileName) => {
      expect(zipCompressionMethod(fileName)).toBe(ZIP_COMPRESSION_METHOD.deflate)
    }
  )

  it('1つのZIP内でDEFLATEとSTOREを使い分ける', async () => {
    const archive = await createZipArchive([
      { name: 'notebook.ipynb', data: new TextEncoder().encode('{"cells":[]}') },
      { name: 'image.png', data: new Uint8Array([137, 80, 78, 71]) },
    ])
    const reader = new ZipReader(new BlobReader(archive))
    const entries = await reader.getEntries()

    expect(entries.map((entry) => entry.compressionMethod)).toEqual([
      ZIP_COMPRESSION_METHOD.deflate,
      ZIP_COMPRESSION_METHOD.store,
    ])
    await reader.close()
  })
})
