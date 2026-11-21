import { useEffect, useEffectEvent, useRef } from 'react'

/**
 * 副作用を「同一論理単位で1回だけ」発火するためのユーティリティ。
 *
 * `ready` が true になった最初のタイミングで `effect` を実行し、以降は
 * 再レンダーが発生しても再実行しない。React Strict Mode の二重実行や
 * 依存配列に含めた値の変化による意図しない再送を防ぐ。
 *
 * `resetKey` を指定した場合、その値が変化したタイミングで内部の
 * 発火フラグをリセットし、次の `ready === true` で再度 1 回だけ発火する。
 * React Router の同一 route element が param 変化で再利用されるケース等、
 * 同じコンポーネントインスタンスのまま論理単位が切り替わる場面で利用する。
 *
 * 主に GA4 のビューイベントなど、ユーザー体験上 1 回だけ送信したい
 * 副作用に使う。
 *
 * @param ready 副作用を発火する条件。true になった瞬間に effect が呼ばれる。
 * @param effect 1 回だけ実行する副作用。useEffectEvent 経由で常に最新の
 *               closure が呼ばれるため、effect 内で参照する値が ready とは
 *               独立に変化しても stale closure にならない。
 * @param resetKey 任意の dedupe スコープ識別子。値が変化すると発火フラグが
 *                 リセットされ、再度 1 回だけ発火可能になる。省略時は
 *                 「同一マウント中に 1 回」のみ。
 */
const NOT_YET_FIRED: unique symbol = Symbol('not_yet_fired')

export function useFireOnce(ready: boolean, effect: () => void, resetKey?: unknown): void {
  const lastFiredKeyRef = useRef<unknown>(NOT_YET_FIRED)
  const fireEffect = useEffectEvent(effect)

  useEffect(() => {
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-event-handler -- 計測は操作ではなく表示に合わせて外部へ送るもので、effect が正しい
    if (!ready) return
    // 既に同じ resetKey で発火済みなら再発火しない。NOT_YET_FIRED sentinel
    // により、resetKey 省略時 (undefined) でも初回発火を区別できる。
    if (Object.is(lastFiredKeyRef.current, resetKey)) return
    lastFiredKeyRef.current = resetKey
    fireEffect()
  }, [ready, resetKey])
}
