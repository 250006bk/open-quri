"""chat サブドメインの outbound presentation adapter 群。

domain/event 型を、SSE で配信するイベント形式（contracts/sse/chat-stream-event.json
で定義された公開イベント契約）へ変換する。SSE イベントモデルは sse_models に同梱し、
quri-contracts には依存しない。ルート・auth・DI は各アプリに残し、本パッケージは変換のみを担う。
"""

from quri_chat_presentation_adapters.sse_chat_serializer import serialize_chat_stream

__all__ = ["serialize_chat_stream"]
