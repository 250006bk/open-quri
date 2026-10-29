"""教材検索の代わり（検証用）

製品では、Quri サーバーの教材検索 API（コースの権限を確かめて、抜粋と出典 ID を返す）を呼ぶ。
ここでは、ChatGPT の利用枠経由でも自前の道具（function tool）を呼べるかを確かめるために、
決まった抜粋を返す。
"""

import uuid

from quri_chat_core.domain.retrieval import RetrievedBlock

_MATERIAL_ID = uuid.UUID("00000000-0000-4000-8000-000000000001")

_BLOCKS = (
    (
        "第3回 Transformer（講義スライド）",
        3,
        (
            "Self-Attention では、各トークンの埋め込みから Query・Key・Value の 3 つのベクトルを線形変換で作る。"
            "Query と Key の内積を √d_k で割ってから softmax をとり、その重みで Value を足し合わせる。"
            "√d_k で割るのは、次元が大きいと内積の分散が大きくなり、softmax の勾配が小さくなりすぎるのを防ぐため。"
        ),
    ),
    (
        "第3回 Transformer（講義スライド）",
        5,
        (
            "Multi-Head Attention は、Query・Key・Value をヘッドの数だけ別々の重みで低い次元に写し、"
            "それぞれで Attention を計算してから連結する。ヘッドごとに異なる関係（構文・指示語など）に注目できる。"
        ),
    ),
)


class StubRetriever:
    """quri_chat_core.retriever.Retriever の実装。クエリによらず、講義スライドの抜粋を返す"""

    async def search(
        self,
        query: str,
        course_slug: str | None = None,
        lecture_slug: str | None = None,
    ) -> list[RetrievedBlock]:
        return [
            RetrievedBlock(
                block_id=uuid.uuid5(_MATERIAL_ID, f"{page}"),
                content=content,
                retrieval_source="keyword",
                title=title,
                material_id=_MATERIAL_ID,
                visible=True,
                source_uri="s3://stub/lecture-03.pdf",
                score=1.0,
                page_number=page,
                course_slug=course_slug or "",
                lecture_slug=lecture_slug or "",
            )
            for title, page, content in _BLOCKS
        ]
