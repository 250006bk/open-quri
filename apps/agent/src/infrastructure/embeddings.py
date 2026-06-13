"""クエリ・索引用の埋め込み生成

matsuolab/quri の `infra/s3_vectors/helpers.py` の embed_text と同じモデル・呼び出しを
ローカル用に切り出したもの。クエリ埋め込みは利用者自身の OpenAI 鍵で生成する。
"""

from typing import Protocol

from openai import AsyncOpenAI

from src.infrastructure.index_db import EMBEDDING_MODEL


class Embedder(Protocol):
    """テキストを埋め込みベクトルに変換するコンポーネントの Protocol"""

    async def embed(self, text: str) -> list[float]:
        """1 テキストを埋め込みベクトルに変換する"""
        ...

    async def embed_batch(self, texts: list[str]) -> list[list[float]]:
        """複数テキストをまとめて埋め込みベクトルに変換する（索引ビルド用）"""
        ...


class OpenAIEmbedder:
    """OpenAI Embeddings API による Embedder 実装"""

    def __init__(self, client: AsyncOpenAI, model: str = EMBEDDING_MODEL):
        self._client = client
        self._model = model

    async def embed(self, text: str) -> list[float]:
        resp = await self._client.embeddings.create(input=text, model=self._model)
        return resp.data[0].embedding

    async def embed_batch(self, texts: list[str]) -> list[list[float]]:
        resp = await self._client.embeddings.create(input=texts, model=self._model)
        # API は入力順を保証するが、index でソートして明示的に揃える
        return [d.embedding for d in sorted(resp.data, key=lambda d: d.index)]
