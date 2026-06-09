import { BookOpen, LogIn } from 'lucide-react'
import { Button } from '@/components/ui/button'
// --- 型定義 ---

export type LoginScreenProps = {
  /** ログインボタン押下時のコールバック */
  onLogin: () => void
  /** ログイン処理中かどうか */
  isLoading?: boolean
}

/**
 * ログイン画面 — 認証前のエントリーポイント。
 * Presentational component: props で受け取った状態を描画するだけ。
 *
 * 未認証時は user_settings から locale を取得できないため、固定文言は英語で
 * ハードコードする (翻訳辞書のキー対象から外す)。ブランド名 "Quri" は不変。
 */
export function LoginScreen({ onLogin, isLoading = false }: LoginScreenProps) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4">
      {/* カード */}
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center gap-6 rounded-xl border border-border bg-card/80 p-8 text-center backdrop-blur-sm">
        <div className="flex flex-col items-center gap-2">
          <BookOpen className="size-8 text-foreground" />
          <h1 className="text-xl font-semibold text-foreground">Quri</h1>
          <p className="text-sm text-muted-foreground">AI adaptive learning platform</p>
        </div>

        <div className="w-full border-t border-border" />

        <Button className="w-full" size="lg" onClick={onLogin} disabled={isLoading}>
          <LogIn className="size-4" />
          {isLoading ? 'Signing in…' : 'Sign in to start'}
        </Button>
      </div>
    </div>
  )
}
