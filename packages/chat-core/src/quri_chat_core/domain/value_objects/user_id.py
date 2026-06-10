"""UserId の後方互換 re-export

SSoT は quri-primitives パッケージ。
既存の import パス quri_chat_core.domain.value_objects.user_id および
value_objects.__init__ の UserId はそのまま動き続ける。
"""

from quri_primitives.user_id import UserId

__all__ = ["UserId"]
