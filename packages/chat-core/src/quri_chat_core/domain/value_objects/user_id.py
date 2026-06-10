"""ユーザー識別子の値オブジェクト

本家 quri では domain/auth に属するが、chat-core の bounded context では
「スレッド所有者・参加者の識別子」としてのみ用いるため chat ドメインの
値オブジェクトとして再定義している。本家が chat-core を依存利用する際は
境界で auth 側の UserId から詰め替える（値は同一の str）。
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class UserId:
    """認証プロバイダーから取得したユーザー識別子

    Auth0、Firebase等の認証プロバイダーに依存しない汎用的な識別子。
    JWTのsubクレームから取得した値を保持する。
    """

    value: str

    def __post_init__(self) -> None:
        if not self.value or not self.value.strip():
            raise ValueError("UserId cannot be empty")
