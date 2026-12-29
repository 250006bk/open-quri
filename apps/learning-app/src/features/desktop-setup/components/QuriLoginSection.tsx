import { Button } from '@/components/ui/button'
import type { DesktopSetup } from '../hooks/useDesktopSetup'
import { LoginUrl } from './LoginUrl'

interface QuriLoginSectionProps {
  quri: DesktopSetup['quri']
  loginUnreadable: boolean
}

export function QuriLoginSection({ quri, loginUnreadable }: Readonly<QuriLoginSectionProps>) {
  return (
    <section id="quri" aria-labelledby="quri-heading" className="flex flex-col gap-4">
      <h1 id="quri-heading" className="text-xl font-semibold">
        Quriへようこそ
      </h1>
      <p className="text-sm leading-relaxed text-secondary-foreground">
        {loginUnreadable
          ? '保存したログイン情報を読めませんでした（macでキーチェーンの使用が許可されなかったなど）。もう一度ログインしてください。'
          : 'はじめに、Quriのアカウントでログインします。ブラウザが開くので、画面の案内に沿って進めてください。'}
      </p>
      {quri.code && (
        <p id="quri-code" className="text-sm leading-relaxed font-medium">
          ブラウザに表示されたコードが {quri.code.code} であることを確かめて、承認してください。
        </p>
      )}
      <Button id="quri-login" type="button" className="w-full" onClick={() => void quri.login()}>
        ブラウザでログイン
      </Button>
      {quri.code && <LoginUrl name="quri" url={quri.code.url} onCopy={quri.copyUrl} />}
      <p className="text-xs leading-relaxed text-secondary-foreground">
        ログイン情報は、OSが管理する鍵（macではキーチェーン）で暗号化してこのパソコンに保存します。
      </p>
    </section>
  )
}
