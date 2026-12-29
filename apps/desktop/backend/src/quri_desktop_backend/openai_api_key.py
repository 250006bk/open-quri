"""利用者が入力した OpenAI の API キーの、送り先と、保存する前の確認"""

from openai import APIConnectionError, APIStatusError, AsyncOpenAI
from pydantic_ai.exceptions import UserError
from quri_chat_core.infrastructure.config import OpenAICredentials

_OPENAI_API_URL = "https://api.openai.com/v1"
# Responses API が受け付ける最小の値
_MIN_OUTPUT_TOKENS = 16
# SDK の既定（10 分を 3 回まで）では、つながりにくいときに画面が確かめている表示のまま止まって見える
_TIMEOUT_SECONDS = 30


def openai_credentials(api_key: str) -> OpenAICredentials:
    """送り先を OpenAI の公式 API に固定した資格情報

    固定しないと、ほかのツールのために設定した環境変数 OPENAI_BASE_URL の宛先に、キーと質問が渡る。
    準備画面と設定画面では、送り先を OpenAI と説明している。
    """
    return OpenAICredentials(api_key=api_key, base_url=_OPENAI_API_URL)


def parse_api_key(text: str) -> str:
    """貼り付けで付いた前後の空白を除く。キーになりえない文字があれば、OpenAI に送らずに断る"""
    api_key = text.strip()
    if not api_key:
        raise UserError("API キーを入力してください。")
    # HTTP ヘッダーに載せられない文字は、送るときに理由のわからない失敗になる
    if not api_key.isascii() or not api_key.isprintable() or " " in api_key:
        raise UserError("API キーに使えない文字が入っています。キーをコピーし直してください。")
    return api_key


async def check_api_key(client: AsyncOpenAI, *, model: str) -> None:
    """回答に使うモデルに短い要求を送る。使えなければ、理由と次にすることを UserError で伝える

    モデルの一覧を読むだけの確認は無料だが、残高がないことに気づけない。チャットの画面では失敗の理由を
    伝えられないので、ここで実際に答えさせて確かめる。
    """
    try:
        await client.with_options(timeout=_TIMEOUT_SECONDS, max_retries=0).responses.create(
            model=model, input="ping", max_output_tokens=_MIN_OUTPUT_TOKENS, store=False
        )
    except APIConnectionError:
        raise UserError(
            "OpenAI に接続できませんでした。ネットワークを確かめて、もう一度お試しください。"
        ) from None
    except APIStatusError as error:
        # OpenAI の応答にはキーの一部が入るので、元の失敗をログに出さない
        raise UserError(_reason(error, model)) from None


def _reason(error: APIStatusError, model: str) -> str:
    if error.status_code == 401:
        return "API キーが正しくないか、無効になっています。OpenAI の画面でキーを確かめてください。"
    if error.code == "insufficient_quota":
        return "OpenAI の API の残高がないか、利用の上限に達しています。OpenAI の画面で支払いの設定を確かめてください。"
    if error.status_code in (403, 404):
        return f"この API キーには {model} を使う権限がありません。OpenAI の画面で、キーの権限とプロジェクトで使えるモデルを確かめてください。"
    return f"OpenAI で API キーを確かめられませんでした（{error.status_code}）。時間をおいてもう一度お試しください。"
