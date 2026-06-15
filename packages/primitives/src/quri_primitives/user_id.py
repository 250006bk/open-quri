"""認証プロバイダー非依存のユーザー識別子

JWT の sub クレーム等の値を保持する。bounded context 横断で共有する
最小のドメインプリミティブ。Auth0・Firebase 等の具体的な認証実装に
依存しない汎用的な識別子として設計している。
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class UserId:
    """認証プロバイダー非依存のユーザー識別子

    JWT の sub クレームから取得した値を保持する。
    bounded context 横断で共有するプリミティブ。
    """

    value: str

    def __post_init__(self) -> None:
        if not self.value or not self.value.strip():
            raise ValueError("UserId cannot be empty")
