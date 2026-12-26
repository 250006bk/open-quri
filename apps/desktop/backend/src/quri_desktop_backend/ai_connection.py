"""AI への接続。ChatGPT のプランか OpenAI の API キーの、どちらか 1 つを使う"""

import re
from collections.abc import Awaitable, Callable, Iterator
from typing import Literal

from pydantic_ai.exceptions import ModelAPIError, ModelHTTPError, UserError
from pydantic_ai.models import Model
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai_chatgpt import (
    CredentialsRefreshError,
    OpenAIChatGPTCredentials,
    OpenAIChatGPTProvider,
)
from quri_chat_core.domain.model_policy import ModelPolicy
from quri_chat_core.infrastructure.agent_factory import create_openai_model

from quri_desktop_backend.credentials import ChatGPTConnection, ChatGPTCredentialStore
from quri_desktop_backend.openai_api_key import openai_credentials

ConnectionKind = Literal["chatgpt", "api_key"]


# 使えないトークンを表す既知のエラーコードだったときに、pydantic-ai が足す文
_KNOWN_REJECTION = "the grant was rejected"
# 応答の error が入れ子（{"error": {"code": ...}}）だと、pydantic-ai はコードを読めず応答をそのまま載せるので、status で決める
_UNREAD_REJECTION = re.compile(r"failed with status 40[01]: \{")


def _causes(error: BaseException | None) -> Iterator[BaseException]:
    while error is not None:
        yield error
        error = error.__cause__ or error.__context__


def _refresh_token_rejected(error: Exception) -> bool:
    """更新用トークンが使えなくなり、サインインし直すしかない失敗か

    OpenAI の SDK は更新の失敗を通信エラーとして包むので、元の失敗までたどる。更新の失敗には一時的な障害も
    含まれる。
    """
    return any(
        isinstance(cause, CredentialsRefreshError)
        and (_KNOWN_REJECTION in str(cause) or _UNREAD_REJECTION.search(str(cause)) is not None)
        for cause in _causes(error)
    )


def _api_key_rejected(error: Exception) -> bool:
    """キーそのものが使えなくなった失敗か。許可のない IP など、キーを替えなくても直る 401 は含めない"""
    return (
        isinstance(error, ModelHTTPError)
        and error.status_code == 401
        and error.provider_error_code == "invalid_api_key"
    )


# プランをほかのアプリで使う分の上限。文書にあるコードと、本物の応答の文にある言い方
_PLAN_LIMIT_CODE = "subscription_sharing_usage_limit_exceeded"
_PLAN_LIMIT_PHRASE = "subscription sharing usage limit"


def plan_limit_exceeded(error: Exception) -> bool:
    """ChatGPT のプランの利用上限で断られた失敗か

    本物の OpenAI は、文書にある 429 ではなく 200 で始めたストリームの途中で断ることがあり、そのときのコードは
    わかっていない。status では決めず、コードか文のどちらかで見分ける。
    """
    return isinstance(error, ModelAPIError) and (
        error.provider_error_code == _PLAN_LIMIT_CODE or _PLAN_LIMIT_PHRASE in str(error).lower()
    )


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
        # OpenAI に断られて捨てた接続。接続し直すか解除するまで、理由を見せるために覚えておく
        self.rejected: ConnectionKind | None = None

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
        self.rejected = None
        # プランの利用を許可しなかったときは、使えている API キーを残す
        if credentials.plan_usage_granted:
            self._write_api_key(None)

    def use_api_key(self, api_key: str) -> None:
        self._reopen_chatgpt()
        self._write_api_key(api_key)
        self._chatgpt.delete()
        self.rejected = None

    def disconnect(self) -> None:
        self._reopen_chatgpt()
        self._write_api_key(None)
        self._chatgpt.delete()
        self.rejected = None

    async def drop_if_rejected(self, model: Model, error: Exception) -> None:
        """model での回答の失敗が、接続し直さないと直らないものなら、その接続を捨てる

        答える間に別の接続に替わっていたら、新しい接続には触らない。
        """
        if _refresh_token_rejected(error):
            credentials = await self._chatgpt.find()
            if credentials is None or model is not self._chatgpt_model:
                return
            self._reopen_chatgpt()
            # OpenAI は、サインインし直すときに登録済みの client_id を使い回すよう求める
            self._chatgpt.save(
                OpenAIChatGPTCredentials(
                    client_id=credentials.client_id, access_token="", refresh_token=""
                )
            )
            self.rejected = "chatgpt"
        elif _api_key_rejected(error):
            api_key = await self._read_api_key()
            if not isinstance(model, OpenAIResponsesModel) or model.client.api_key != api_key:
                return
            self._write_api_key(None)
            self.rejected = "api_key"
