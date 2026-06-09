"""認証ドメイン

認証プロバイダーに依存しない値オブジェクト。
本家 quri の domain/auth から UserId のみを採用している。
"""

from quri_agent_core.domain.auth.user_id import UserId

__all__ = [
    "UserId",
]
