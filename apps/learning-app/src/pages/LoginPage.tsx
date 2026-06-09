import { useAuth0 } from '@auth0/auth0-react'
import { BookOpen, LogIn } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function LoginPage() {
  const { loginWithRedirect } = useAuth0()

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-xl bg-card p-6 text-center">
        <div className="flex flex-col items-center gap-2">
          <BookOpen className="size-8 text-foreground" />
          <h1 className="text-xl font-semibold">Quri</h1>
          <p className="text-sm text-secondary-foreground">AI adaptive learning platform</p>
        </div>

        <div className="w-full border-t border-border" />

        <Button className="w-full" size="lg" onClick={() => loginWithRedirect()}>
          <LogIn className="size-4" />
          Sign in to start
        </Button>
      </div>
    </div>
  )
}
