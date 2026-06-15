"""ハイブリッド検索の統一結果エントリ"""

from dataclasses import dataclass
from typing import Literal
from uuid import UUID


@dataclass(frozen=True)
class RetrievedBlock:
    """ハイブリッド検索の統一結果エントリ"""

    block_id: UUID
    content: str
    retrieval_source: Literal["keyword", "vector"]
    title: str
    material_id: UUID
    visible: bool
    source_uri: str
    score: float  # vector: similarity / keyword: 1.0
    page_number: int | None = None
    course_slug: str = ""
    lecture_slug: str = ""
