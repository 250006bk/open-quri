/* eslint-disable */
// 自動生成。figure/ の JSON Schema を変えたら pnpm generate:figure で作り直す。
import type { QuriFigure } from './figure'

export type * from './figure'

/** 図の形式の JSON Schema で検証する。通れば data は QuriFigure。 */
export declare const validateQuriFigure: (data: unknown) => data is QuriFigure
