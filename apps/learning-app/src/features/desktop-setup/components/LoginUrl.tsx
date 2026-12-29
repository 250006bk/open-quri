import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface LoginUrlProps {
  /** 要素の id の頭（quri か chatgpt） */
  name: string
  url: string
  onCopy: () => Promise<void>
}

/** 開いたブラウザが違ったときに、使うブラウザへ貼り付けられるよう、待っているサインインの URL を見せる */
export function LoginUrl({ name, url, onCopy }: Readonly<LoginUrlProps>) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    await onCopy()
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }
  return (
    <div id={`${name}-url-row`} className="flex w-full items-center gap-1">
      <span
        id={`${name}-url`}
        className="min-w-0 flex-1 truncate text-xs text-secondary-foreground select-all"
      >
        {url}
      </span>
      <Button
        id={`${name}-copy`}
        type="button"
        variant="ghost"
        size="icon-sm"
        title="URLをコピー"
        aria-label="URLをコピー"
        data-copied={copied}
        onClick={() => void handleCopy()}
      >
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  )
}
