import { CHANGELOG_VERSION } from '../constants'
import { useChangelogSeenStore } from '../stores/changelogSeenStore'

export function useChangelogNotification({ isActive }: { isActive: boolean }) {
  const seenVersion = useChangelogSeenStore((s) => s.seenVersion)

  return {
    hasUnreadChangelogNotification: !isActive && seenVersion !== CHANGELOG_VERSION,
  }
}
