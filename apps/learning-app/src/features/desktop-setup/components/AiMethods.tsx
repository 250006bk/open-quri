import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { AiConnectionKind, AiStatus } from '../bridge'
import type { DesktopSetup } from '../hooks/useDesktopSetup'
import { ActionButton } from './ActionButton'
import { AiMethodCard } from './AiMethodCard'
import { ApiKeyForm } from './ApiKeyForm'
import { LoginUrl } from './LoginUrl'

interface AiMethodsProps {
  setup: DesktopSetup
  ai: AiStatus
  /** 準備画面で選んだ方法。渡すと、その方法の操作だけを見せる。設定画面では、つないだまま替えられるよう両方を見せる */
  selected?: AiConnectionKind
  /** 方法の名前。準備画面では選択のボタンを添える */
  renderTitle: (kind: AiConnectionKind, name: string) => ReactNode
}

export function AiMethods({ setup, ai, selected, renderTitle }: Readonly<AiMethodsProps>) {
  const { chatgpt, apiKey } = setup
  const shows = (kind: AiConnectionKind) => selected === undefined || selected === kind
  const cardProps = (kind: AiConnectionKind, name: string) => ({
    id: `method-${kind}`,
    title: renderTitle(kind, name),
    used: ai.connection === kind,
    highlighted: ai.connection === kind || selected === kind,
  })
  const current = (
    <>
      <p id="ai-model" className="text-sm text-secondary-foreground">
        回答するモデル: {ai.model}
      </p>
      <ActionButton id="ai-disconnect" variant="outline" onAction={setup.disconnectAi}>
        接続を解除
      </ActionButton>
    </>
  )

  const chatgptActions = () => {
    if (ai.connection === 'chatgpt') return current
    if (!shows('chatgpt')) return null
    return (
      <>
        <Button id="chatgpt-login" type="button" onClick={() => void chatgpt.login()}>
          ブラウザでサインイン
        </Button>
        <p className="text-xs leading-relaxed text-secondary-foreground">
          個人のPlusかProのアカウントで、「Quri Desktop」にプランの利用を許可してください。
        </p>
        {chatgpt.url && (
          <>
            <p className="text-xs leading-relaxed text-secondary-foreground">
              サインインの画面を閉じてしまったときは、もう一度押すとやり直せます。違うブラウザで開いたときは、URLをコピーして使うブラウザに貼り付けてください。
            </p>
            <LoginUrl name="chatgpt" url={chatgpt.url} onCopy={chatgpt.copyUrl} />
          </>
        )}
      </>
    )
  }

  return (
    <>
      <AiMethodCard
        {...cardProps('chatgpt', 'ChatGPTのプラン')}
        description="PlusかProを契約している場合。プランの利用上限の範囲で使えます。"
      >
        {chatgptActions()}
      </AiMethodCard>
      <AiMethodCard
        {...cardProps('api_key', 'OpenAIのAPIキー')}
        description="ChatGPTのプランを契約していない場合。使った分の料金が、キーの持ち主に請求されます。"
      >
        {shows('api_key') || ai.connection === 'api_key' ? (
          <>
            {shows('api_key') && (
              <ApiKeyForm
                apiKey={apiKey}
                submitLabel={ai.connection ? 'このキーに切り替える' : 'このキーで接続'}
                note={`キーを使えるか、短い質問を1回送って確かめます。${setup.page === 'settings' ? '使えなければ、いまの接続は変わりません。' : ''}`}
              />
            )}
            {ai.connection === 'api_key' && current}
          </>
        ) : null}
      </AiMethodCard>
    </>
  )
}
