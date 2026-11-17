import { createContext } from 'react'

/** 図の下の説明（figcaption）の id。SVG の読み上げの名前に使い、同じ文を 2 回読ませない。 */
export const FigureCaptionIdContext = createContext<string | undefined>(undefined)
