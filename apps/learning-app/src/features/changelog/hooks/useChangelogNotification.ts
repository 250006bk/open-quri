import { useEffect } from 'react'
import { CHANGELOG_VERSION } from '../constants'
import { useChangelogSeenStore } from '../stores/changelogSeenStore'

export function useChangelogNotification({ isActive }: { isActive: boolean }) {
  const seenVersion = useChangelogSeenStore((s) => s.seenVersion)
  const markCurrentVersionSeen = useChangelogSeenStore((s) => s.markCurrentVersionSeen)

  useEffect(() => {
    if (!isActive) return

    markCurrentVersionSeen()
  }, [isActive, markCurrentVersionSeen])

  return {
    hasUnreadChangelogNotification: !isActive && seenVersion !== CHANGELOG_VERSION,
  }
}
