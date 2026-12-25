"""ChatGPT の資格情報の読み書きと、このインストールの host_id の保存

資格情報はメインプロセスに預け、OS の鍵で暗号化して保存してもらう。バックエンドはファイルに書かない。
"""

import json
import logging
import os
import sys
import tempfile
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import asdict
from pathlib import Path

from pydantic_ai.exceptions import UserError
from pydantic_ai.providers.openai_chatgpt import OpenAIChatGPTCredentials

logger = logging.getLogger(__name__)


def default_data_dir() -> Path:
    """OS ごとのアプリのデータの場所。QURI_DESKTOP_DATA_DIR で上書きできる"""
    if override := os.environ.get("QURI_DESKTOP_DATA_DIR"):
        return Path(override)
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "Quri Desktop"
    if sys.platform == "win32":
        return Path(os.environ["APPDATA"]) / "Quri Desktop"
    return Path.home() / ".local" / "share" / "quri-desktop"


def write_private(path: Path, text: str) -> None:
    """利用者だけが読める権限で、途中で落ちても壊れないように書き換える"""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
    try:
        os.chmod(tmp, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def load_or_create_host_id(data_dir: Path) -> str:
    """このインストールを表す ID。OpenAI はインストールごとに同じ値を送ることを求める"""
    path = data_dir / "host_id"
    if path.exists():
        return path.read_text(encoding="utf-8").strip()
    host_id = uuid.uuid4().urn
    write_private(path, host_id)
    return host_id


def delete_plaintext_credentials(data_dir: Path) -> None:
    """以前の版が暗号化せずに保存した資格情報を消す（利用者は一度だけ接続し直す）"""
    (data_dir / "chatgpt-credentials.json").unlink(missing_ok=True)
    # 書いている途中で落ちたときに残った一時ファイル
    for unfinished in data_dir.glob(".chatgpt-credentials.json.*"):
        unfinished.unlink(missing_ok=True)


class ChatGPTCredentialStore:
    """OpenAIChatGPTCredentialSource の実装。更新されたトークンを預け直す（refresh token は使い捨て）"""

    def __init__(
        self,
        read: Callable[[], Awaitable[str | None]],
        write: Callable[[str | None], None],
    ) -> None:
        self._read = read
        self._write = write

    async def find(self) -> OpenAIChatGPTCredentials | None:
        text = await self._read()
        if text is None:
            return None
        try:
            return OpenAIChatGPTCredentials(**json.loads(text))
        except (TypeError, ValueError):
            # 例外は中身を含みうるので、ログに出さない。接続していないものとして扱い、接続し直せるようにする
            logger.warning("保存した ChatGPT の資格情報の形が合わないため、使いません")
            return None

    async def load(self) -> OpenAIChatGPTCredentials:
        credentials = await self.find()
        if credentials is None:
            raise UserError("ChatGPT に接続していません。準備画面で接続してください。")
        return credentials

    async def save(self, credentials: OpenAIChatGPTCredentials) -> None:
        self._write(json.dumps(asdict(credentials)))

    def delete(self) -> None:
        self._write(None)
