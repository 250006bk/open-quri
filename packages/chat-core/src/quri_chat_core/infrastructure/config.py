"""OpenAI 接続設定

matsuolab/quri の `infra/config.py` から OpenAI credential 部分のみを簡略採用したもの。
open-quri では direct OpenAI のみをサポートする（Azure OpenAI 分岐は持ち込まない）。
"""

from dataclasses import dataclass

from openai import AsyncOpenAI
from pydantic_ai.providers.openai import OpenAIProvider


@dataclass(frozen=True)
class OpenAICredentials:
    """OpenAI credential 表現。

    base_url を省くと、SDK の既定（環境変数 OPENAI_BASE_URL、なければ OpenAI の公式 API）に従う。
    """

    api_key: str
    base_url: str | None = None


def build_openai_provider(creds: OpenAICredentials) -> OpenAIProvider:
    """pydantic-ai 用の OpenAIProvider を OpenAICredentials から構築する。"""
    return OpenAIProvider(api_key=creds.api_key, base_url=creds.base_url)


def build_async_openai_client(creds: OpenAICredentials) -> AsyncOpenAI:
    """openai SDK の AsyncOpenAI を OpenAICredentials から構築する。

    クエリ埋め込み等、pydantic-ai を経由しない OpenAI API 呼び出しに使用する。
    """
    return AsyncOpenAI(api_key=creds.api_key, base_url=creds.base_url)
