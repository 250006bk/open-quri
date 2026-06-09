"""ユーザー識別子の値オブジェクト"""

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
