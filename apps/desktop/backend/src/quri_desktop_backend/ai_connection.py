"""AI への接続。ChatGPT のプランか OpenAI の API キーの、どちらか 1 つを使う"""

from collections.abc import Awaitable, Callable
from typing import Literal

from pydantic_ai.exceptions import UserError
from pydantic_ai.models import Model
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai_chatgpt import OpenAIChatGPTCredentials, OpenAIChatGPTProvider
from quri_chat_core.domain.model_policy import ModelPolicy
from quri_chat_core.infrastructure.agent_factory import create_openai_model

from quri_desktop_backend.credentials import ChatGPTConnection, ChatGPTCredentialStore
from quri_desktop_backend.openai_api_key import openai_credentials

ConnectionKind = Literal["chatgpt", "api_key"]


class AIConnection:
    def __init__(
        self,
        *,
        model_name: str,
        chatgpt: ChatGPTCredentialStore,
        read_api_key: Callable[[], Awaitable[str | None]],
        write_api_key: Callable[[str | None], None],
    ) -> None:
        self._model_name = model_name
        self._chatgpt = chatgpt
        self._read_api_key = read_api_key
        self._write_api_key = write_api_key
        self._open_chatgpt()

    def _open_chatgpt(self) -> None:
        """1 回の接続の間は同じモデルを使う（1 回しか使えない更新用トークンの取り直しを、順に行わせるため）

        provider は資格情報を一度しか読まない。サインインし直したときに作り直さないと、前のアカウントで答え続ける。
        """
        self._chatgpt_connection = ChatGPTConnection(self._chatgpt)
        self._chatgpt_model: Model = OpenAIResponsesModel(
            self._model_name,
            provider=OpenAIChatGPTProvider(credential_source=self._chatgpt_connection),
        )

    def _reopen_chatgpt(self) -> None:
        self._chatgpt_connection.close()
        self._open_chatgpt()

    async def _chatgpt_usable(self) -> bool:
        credentials = await self._chatgpt.find()
        return credentials is not None and credentials.plan_usage_granted

    async def kind(self) -> ConnectionKind | None:
        if await self._read_api_key() is not None:
            return "api_key"
        return "chatgpt" if await self._chatgpt_usable() else None

    async def model(self) -> Model:
        """いまの接続で答えるモデル

        選ぶ途中で接続が替わったら失敗させる。続けると、質問したときに選んでいなかったアカウントやキーに質問を送ってしまう。
        """
        # API キーに替えたときも解除したときも作り直すので、同じものが開いていれば接続は替わっていない
        connection = self._chatgpt_connection
        api_key = await self._read_api_key()
        connection.ensure_open()
        if api_key is not None:
            return create_openai_model(
                ModelPolicy(answer_agent_model_name=self._model_name),
                openai_credentials(api_key),
            )
        usable = await self._chatgpt_usable()
        connection.ensure_open()
        if not usable:
            raise UserError("AI に接続していません。準備画面で接続してください。")
        return self._chatgpt_model

    def use_chatgpt(self, credentials: OpenAIChatGPTCredentials) -> None:
        self._reopen_chatgpt()
        self._chatgpt.save(credentials)
        # プランの利用を許可しなかったときは、使えている API キーを残す
        if credentials.plan_usage_granted:
            self._write_api_key(None)

    def use_api_key(self, api_key: str) -> None:
        self._reopen_chatgpt()
        self._write_api_key(api_key)
        self._chatgpt.delete()

    def disconnect(self) -> None:
        self._reopen_chatgpt()
        self._write_api_key(None)
        self._chatgpt.delete()
