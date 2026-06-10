"""bounded context 横断で共有する最小のドメインプリミティブ。

値オブジェクトのみを収録し、依存ゼロを厳守する。
新しいプリミティブの追加には ADR 級の正当化が必要。
"""

from .user_id import UserId

__all__ = ["UserId"]
