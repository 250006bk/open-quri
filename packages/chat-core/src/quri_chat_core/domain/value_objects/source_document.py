"""SourceDocument 値オブジェクト

エンジンが教材検索ツールを呼び出した場合に返す参照元教材の情報。
Message.citations の永続化対象でもある domain value object。
"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class SourceDocument:
    """参照元教材ドキュメント

    エンジンが教材検索ツール（keyword_search / vector_search）を呼び出した場合、
    TextDelta ストリーム完了後に yield される。
    Message.citations の永続化対象でもある。
    """

    source_type: str
    media_type: str
    title: str
    excerpt: str
    material_id: UUID
    page_number: int | None = None
