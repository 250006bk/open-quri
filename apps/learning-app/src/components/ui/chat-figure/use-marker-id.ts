import { useId } from 'react'

/** 矢印の先の id。同じ画面の別の図とぶつからないように useId から作り、url(#id) で参照できない「:」を外す。 */
export function useMarkerId() {
  return useId().replaceAll(':', '')
}
