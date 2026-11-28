import type { SidebarCourse, SidebarChat, SidebarUser } from '@/shells/web/components/AppLayout'

export const mockCourses: SidebarCourse[] = [
  {
    slug: 'llm-2026s',
    title: 'LLM講座 2026 Spring',
    lectures: [
      { slug: 'lecture-01', title: '第1回: LLMの概要と歴史' },
      { slug: 'lecture-02', title: '第2回: Transformer アーキテクチャ' },
      { slug: 'lecture-03', title: '第3回: ニューラルネットワーク入門' },
      { slug: 'lecture-04', title: '第4回: 事前学習とファインチューニング' },
      { slug: 'lecture-05', title: '第5回: RLHF とアラインメント' },
    ],
  },
]

export const mockChats: SidebarChat[] = [
  // スコープなし（ホーム）
  { id: '1', title: 'LLMと従来の機械学習の違い' },
  // コーススコープ
  { id: '2', title: 'Attention機構の直感的な理解' },
  { id: '3', title: 'バッチ正規化の効果' },
  // 講義スコープ
  { id: '4', title: 'Self-Attentionの計算手順を教えて' },
  { id: '5', title: 'QKVの役割の違い' },
  { id: '6', title: '確率分布の復習' },
]

export const mockUser: SidebarUser = { email: 'tanaka@example.com' }

/** Screen stories の AppLayout decorator に渡す共通 props */
export const mockSidebarProps = {
  courses: mockCourses,
  recentChats: mockChats,
  user: mockUser,
  theme: 'light' as const,
}
