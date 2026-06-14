"""chat サブドメインの outbound presentation adapter 群。

domain/event 型を公開契約（py_models）の wire 表現へ変換する。
ルート・auth・DI は各アプリに残し、本パッケージは変換のみを担う。
"""

from quri_chat_presentation_adapters.sse_chat_serializer import serialize_chat_stream

__all__ = ["serialize_chat_stream"]
