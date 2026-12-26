"""バックエンドが頼んだこと（秘密の保管、接続し直し）を、メインプロセスの代わりに受ける"""

from typing import Any

from quri_desktop_backend import server


class FakeMainProcess:
    def __init__(self) -> None:
        self.stored: dict[str, str] = {}
        # 接続し直しを求められた回数
        self.connection_requests = 0
        self.backend = server.Backend()

    def receive(self, message: dict[str, Any]) -> None:
        """バックエンドが送る行（server._emit）の受け口"""
        match message["event"]:
            case "secret_save":
                if message["value"] is None:
                    self.stored.pop(message["name"], None)
                else:
                    self.stored[message["name"]] = message["value"]
            case "connection_required":
                self.connection_requests += 1
            case "secret_load":
                self.backend.result_resolvers()["secret_result"](
                    {
                        "request_id": message["request_id"],
                        "value": self.stored.get(message["name"]),
                    }
                )
