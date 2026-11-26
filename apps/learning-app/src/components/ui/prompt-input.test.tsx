import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
  PromptInputContextPicker,
} from './prompt-input'

/** 折返しは flex そのもので jsdom には無いため、flex に委ねられない改行の分岐だけを見る。 */
function Fixture({ value, onChange }: { value?: string; onChange?: (v: string) => void }) {
  return (
    <PromptInput onSubmit={(e) => e.preventDefault()}>
      <PromptInputTextarea
        placeholder="質問を入力"
        {...(value === undefined ? {} : { value, onChange: (e) => onChange?.(e.target.value) })}
      />
      <PromptInputActions>
        <PromptInputSubmit>送信</PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
  )
}

const form = () => screen.getByPlaceholderText('質問を入力').closest('form')!

describe('PromptInput', () => {
  it('教材検索欄は空欄で親方向を継承し、検索語から方向を自動判定する', async () => {
    render(
      <div dir="rtl">
        <PromptInput>
          <PromptInputContextPicker available={[{ id: 'doc-1', title: 'ملف English' }]} />
        </PromptInput>
      </div>
    )
    fireEvent.click(screen.getByRole('button'))

    const search = await screen.findByPlaceholderText('情報源を検索…')
    expect(search).not.toHaveAttribute('dir')

    fireEvent.change(search, { target: { value: 'English' } })

    expect(search).toHaveAttribute('dir', 'auto')
  })

  it('空欄では親方向を継承し、入力すると内容から方向を自動判定する', () => {
    render(
      <div dir="rtl">
        <Fixture />
      </div>
    )

    const textarea = screen.getByPlaceholderText('質問を入力')
    expect(textarea).not.toHaveAttribute('dir')

    fireEvent.input(textarea, { target: { value: 'https://example.com' } })
    expect(textarea).toHaveAttribute('dir', 'auto')

    fireEvent.input(textarea, { target: { value: '' } })
    expect(textarea).not.toHaveAttribute('dir')
  })

  it('RTL中に入力したURLは defaultValue が空へ更新されても自動方向を保つ', async () => {
    function ChangingDefaultValue() {
      const [defaultValue, setDefaultValue] = useState('以前の下書き')

      return (
        <div dir="rtl">
          <button type="button" onClick={() => setDefaultValue('')}>
            下書きを空にする
          </button>
          <PromptInput onSubmit={(e) => e.preventDefault()}>
            <PromptInputTextarea placeholder="質問を入力" defaultValue={defaultValue} />
            <PromptInputActions>
              <PromptInputSubmit>送信</PromptInputSubmit>
            </PromptInputActions>
          </PromptInput>
        </div>
      )
    }

    render(<ChangingDefaultValue />)
    const textarea = screen.getByPlaceholderText('質問を入力')
    const url = 'https://example.com'
    fireEvent.input(textarea, { target: { value: url } })

    expect(textarea).toHaveValue(url)
    expect(textarea).toHaveAttribute('dir', 'auto')

    fireEvent.click(screen.getByRole('button', { name: '下書きを空にする' }))

    await waitFor(() => expect(textarea).toHaveValue(url))
    expect(textarea).toHaveAttribute('dir', 'auto')
  })

  it('教材検索欄は開くたびに検索語を空にしてフォーカスする', async () => {
    const user = userEvent.setup()
    render(
      <PromptInput>
        <PromptInputContextPicker available={[{ id: 'doc-1', title: '講義資料' }]} />
      </PromptInput>
    )
    const trigger = screen.getByRole('button')

    await user.click(trigger)
    const search = await screen.findByPlaceholderText('情報源を検索…')
    await waitFor(() => expect(search).toHaveFocus())
    await user.type(search, '講義')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByPlaceholderText('情報源を検索…')).toBeNull())

    await user.click(trigger)
    const reopened = await screen.findByPlaceholderText('情報源を検索…')
    expect(reopened).toHaveValue('')
    await waitFor(() => expect(reopened).toHaveFocus())
  })

  it('defaultValue があれば、最初から内容から方向を自動判定する', () => {
    render(
      <div dir="rtl">
        <PromptInput>
          <PromptInputTextarea placeholder="質問を入力" defaultValue="https://example.com" />
        </PromptInput>
      </div>
    )

    expect(screen.getByPlaceholderText('質問を入力')).toHaveAttribute('dir', 'auto')
  })

  it('制御された value の有無に合わせて方向の自動判定を切り替える', () => {
    function Controlled() {
      const [value, setValue] = useState('https://example.com')
      return (
        <div dir="rtl">
          <button onClick={() => setValue('')}>空にする</button>
          <Fixture value={value} onChange={setValue} />
        </div>
      )
    }
    render(<Controlled />)
    expect(screen.getByPlaceholderText('質問を入力')).toHaveAttribute('dir', 'auto')

    fireEvent.click(screen.getByRole('button', { name: '空にする' }))

    expect(screen.getByPlaceholderText('質問を入力')).not.toHaveAttribute('dir')
  })

  it('改行が無いときはアクションを同じ行に置いたままにする', () => {
    render(<Fixture />)

    expect(form()).not.toHaveAttribute('data-hard-break')
  })

  it('非制御の textarea でも、改行を打った時点でアクション行を分ける', () => {
    render(<Fixture />)

    fireEvent.input(screen.getByPlaceholderText('質問を入力'), {
      target: { value: '1行目\n2行目' },
    })

    expect(form()).toHaveAttribute('data-hard-break')
  })

  it('制御された value が改行を含むようになった場合もアクション行を分ける', () => {
    function Controlled() {
      const [value, setValue] = useState('')
      return (
        <>
          <button onClick={() => setValue('1行目\n2行目')}>差し込む</button>
          <Fixture value={value} onChange={setValue} />
        </>
      )
    }
    render(<Controlled />)
    expect(form()).not.toHaveAttribute('data-hard-break')

    fireEvent.click(screen.getByRole('button', { name: '差し込む' }))

    expect(form()).toHaveAttribute('data-hard-break')
  })

  it('改行が無くなればアクションを同じ行へ戻す', () => {
    render(<Fixture />)
    const textarea = screen.getByPlaceholderText('質問を入力')
    fireEvent.input(textarea, { target: { value: '1行目\n2行目' } })
    expect(form()).toHaveAttribute('data-hard-break')

    fireEvent.input(textarea, { target: { value: '1行目' } })

    expect(form()).not.toHaveAttribute('data-hard-break')
  })

  it('form.reset() されたら、非制御でもアクションを同じ行へ戻す', async () => {
    render(<Fixture />)
    fireEvent.input(screen.getByPlaceholderText('質問を入力'), {
      target: { value: '1行目\n2行目' },
    })
    expect(form()).toHaveAttribute('data-hard-break')

    form().reset()
    await waitFor(() => expect(form()).not.toHaveAttribute('data-hard-break'))
    await waitFor(() =>
      expect(screen.getByPlaceholderText('質問を入力')).not.toHaveAttribute('dir')
    )
  })
})
