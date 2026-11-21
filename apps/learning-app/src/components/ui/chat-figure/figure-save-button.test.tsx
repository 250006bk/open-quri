import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChatFigure } from './chat-figure'
import { archiveFileName } from '@/lib/material-document'
import { quriFigureExamples } from './chat-figure.fixtures'

const toPng = vi.hoisted(() => vi.fn())
vi.mock('html-to-image', () => ({ toPng }))

const PNG = 'data:image/png;base64,AAAA'

describe('図を画像で保存する', () => {
  let downloads: HTMLAnchorElement[]

  beforeEach(() => {
    downloads = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      downloads.push(this)
    })
  })

  afterEach(() => {
    document.body.style.backgroundColor = ''
    vi.restoreAllMocks()
    toPng.mockReset()
  })

  it('保存すると、題・凡例・説明を含む図の枠を、保存のボタンを除いて PNG にする', async () => {
    toPng.mockResolvedValue(PNG)
    render(<ChatFigure figure={quriFigureExamples.function_plot} />)
    const button = screen.getByRole('button', { name: '図を画像で保存' })

    await userEvent.click(button)

    const [node, options] = toPng.mock.calls[0]
    expect(node).toBe(screen.getByRole('figure'))
    expect(options.filter(button)).toBe(false)
    expect(options.filter(screen.getByRole('img'))).toBe(true)
    expect(downloads.map((a) => [a.download, a.href])).toEqual([
      ['トレンドと季節性の模式図.png', PNG],
    ])
  })

  it('図の枠の背景はそのままにし、半透明の所にはページの色を下に敷く', async () => {
    toPng.mockResolvedValue(PNG)
    document.body.style.backgroundColor = 'rgb(1, 2, 3)'
    render(<ChatFigure figure={quriFigureExamples.function_plot} />)
    screen.getByRole('figure').style.backgroundColor = 'rgba(4, 5, 6, 0.5)'

    await userEvent.click(screen.getByRole('button', { name: '図を画像で保存' }))

    // html-to-image は backgroundColor を枠の背景にも書くので、枠には元の色を style で戻す
    const [, options] = toPng.mock.calls[0]
    expect(options.backgroundColor).toBe('rgb(1, 2, 3)')
    expect(options.style).toEqual({ backgroundColor: 'rgba(4, 5, 6, 0.5)' })
  })

  it('題のない図は、教材の保存と同じく英語の決まった名前で保存する', async () => {
    toPng.mockResolvedValue(PNG)
    render(<ChatFigure figure={{ ...quriFigureExamples.function_plot, title: undefined }} />)

    await userEvent.click(screen.getByRole('button', { name: '図を画像で保存' }))

    expect(downloads.map((a) => a.download)).toEqual(['figure.png'])
  })

  it.each([
    ['点だけで名前にならない題', '...', 'figure.png'],
    ['拡張子まで書いた題', '比較.PNG', '比較.png'],
  ])('%sは、.png を 1 つだけ付けて保存する', async (_, title, fileName) => {
    toPng.mockResolvedValue(PNG)
    render(<ChatFigure figure={{ ...quriFigureExamples.function_plot, title }} />)

    await userEvent.click(screen.getByRole('button', { name: '図を画像で保存' }))

    expect(downloads.map((a) => a.download)).toEqual([fileName])
  })

  it('ファイル名に使えない文字は、_ に置き換えて保存する', async () => {
    toPng.mockResolvedValue(PNG)
    render(
      <ChatFigure figure={{ ...quriFigureExamples.function_plot, title: 'y = 1/x と y: tan(x)' }} />
    )

    await userEvent.click(screen.getByRole('button', { name: '図を画像で保存' }))

    expect(downloads.map((a) => a.download)).toEqual(['y = 1_x と y_ tan(x).png'])
  })

  it('画像にできないときは、保存せずにダイアログで伝える', async () => {
    toPng.mockRejectedValue(new Error('canvas'))
    render(<ChatFigure figure={quriFigureExamples.function_plot} />)

    await userEvent.click(screen.getByRole('button', { name: '図を画像で保存' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('図を画像にできませんでした')).toBeInTheDocument()
    expect(downloads).toEqual([])
  })

  it('Windows で使えない名前は、教材の保存と同じく作り直す', async () => {
    toPng.mockResolvedValue(PNG)
    render(<ChatFigure figure={{ ...quriFigureExamples.function_plot, title: 'CON' }} />)

    await userEvent.click(screen.getByRole('button', { name: '図を画像で保存' }))

    expect(downloads.map((a) => a.download)).toEqual([archiveFileName('CON.png')])
    expect(downloads[0].download).not.toBe('CON.png')
  })
})
