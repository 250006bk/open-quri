import { createContext, useContext } from 'react'

/** 動いている場所（デスクトップ版など）だけが持つ操作。どれも省略でき、ない場所では画面に出さない */
export interface Platform {
  /** 手元に保存したスライドを、本文の横の欄に開く */
  openSlideDeck?: (deckId: string) => void
  /** AI がスライドを書き換えた（開いている欄を読み直す） */
  slideDeckChanged?: (deckId: string) => void
}

const PlatformContext = createContext<Platform>({})

export const PlatformProvider = PlatformContext.Provider

export function usePlatform(): Platform {
  return useContext(PlatformContext)
}
