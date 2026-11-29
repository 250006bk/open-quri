import { useLocation } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { CHANGELOG_PATH } from '../constants'
import { useChangelogNotification } from './useChangelogNotification'

// サイドバーなどに置く「変更履歴」への入口が要るもの（開いているか、未読か、開く操作）
export function useChangelogLink(): {
  activeChangelog: boolean
  hasUnreadChangelogNotification: boolean
  onChangelogClick: () => void
} {
  const navigate = useNavigate()
  const activeChangelog = useLocation().pathname === CHANGELOG_PATH
  const { hasUnreadChangelogNotification } = useChangelogNotification({ isActive: activeChangelog })
  return {
    activeChangelog,
    hasUnreadChangelogNotification,
    onChangelogClick: () => navigate(CHANGELOG_PATH),
  }
}
