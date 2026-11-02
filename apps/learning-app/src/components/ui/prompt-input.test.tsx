import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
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
  it('自由入力は UI 言語から独立して自動判定に任せる', () => {
    render(<Fixture />)

    expect(screen.getByPlaceholderText('質問を入力')).toHaveAttribute('dir', 'auto')
    expect(screen.getByPlaceholderText('質問を入力')).toHaveAttribute('lang', '')
  })

  it('教材検索の自由入力にも自動方向を設定する', async () => {
    render(
      <PromptInput>
        <PromptInputContextPicker available={[{ id: 'doc-1', title: 'ملف English' }]} />
      </PromptInput>
    )
    fireEvent.click(screen.getByRole('button'))

    const search = await screen.findByPlaceholderText('情報源を検索…')
    expect(search).toHaveAttribute('dir', 'auto')
    expect(search).toHaveAttribute('lang', '')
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
  })
})
