import { createContext, useContext, type ComponentType } from 'react'

/** 動いている場所（デスクトップ版など）だけが持つ操作。どれも省略でき、ない場所では画面に出さない */
export interface Platform {
  /** 手元に保存したスライドを、本文の横の欄に開く */
  openSlideArtifact?: (artifactId: string) => void
  /** AI がスライドを書き換えた（開いている欄を読み直す） */
  slideArtifactChanged?: (artifactId: string) => void
  /** 手元に保存した HTML の教材を、本文の横の欄に開く */
  openHtmlArtifact?: (artifactId: string) => void
  /** AI が HTML の教材を書き換えた（開いている欄を読み直す） */
  htmlArtifactChanged?: (artifactId: string) => void
  /** 手元に保存したテキスト教材を、本文の横の欄に開く */
  openMarkdownArtifact?: (artifactId: string) => void
  /** AI がテキスト教材を書き換えた（開いている欄を読み直す） */
  markdownArtifactChanged?: (artifactId: string) => void
  /** プロジェクトの画面を開く */
  openProject?: (projectId: string) => void
  /** AI がチャットに出したプロジェクトの提案。学ぶ人が返事をする */
  ProjectProposal?: ComponentType<{ proposalId: string }>
  /** AI がプロジェクトを提案した・変えた（一覧と画面と、前の提案を読み直す） */
  projectsChanged?: () => void
}

const PlatformContext = createContext<Platform>({})

export const PlatformProvider = PlatformContext.Provider

export function usePlatform(): Platform {
  return useContext(PlatformContext)
}
