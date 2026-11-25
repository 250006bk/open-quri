import { useEffect, useEffectEvent, useRef } from 'react'

const NOT_YET_FIRED: unique symbol = Symbol('not_yet_fired')

/** Strict Mode の二重実行や依存の変化で再送しないよう、`ready` になった時に `resetKey` ごとに 1 回だけ実行する。 */
export function useFireOnce(ready: boolean, effect: () => void, resetKey?: unknown): void {
  const lastFiredKeyRef = useRef<unknown>(NOT_YET_FIRED)
  const fireEffect = useEffectEvent(effect)

  useEffect(() => {
    if (!ready) return
    // NOT_YET_FIRED により、resetKey を省略した undefined でも初回を区別できる
    if (Object.is(lastFiredKeyRef.current, resetKey)) return
    lastFiredKeyRef.current = resetKey
    fireEffect()
  }, [ready, resetKey])
}
