"""エージェント実行状態とツール型エイリアス"""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Literal
from uuid import UUID

from pydantic_ai import RunContext

from quri_chat_core.domain.retrieval import RetrievedBlock
from quri_chat_core.domain.value_objects.resolved_scope import ResolvedScope

AnswerType = Literal["grounded", "mixed", "general_knowledge", "search_error"]


@dataclass
class AgentRunState:
    """エージェント実行中の状態コンテナ。tool が検索結果を蓄積するために使用する。"""

    collected_blocks: list[RetrievedBlock] = field(default_factory=list)
    answer_type: AnswerType | None = None
    used_block_ids: set[UUID] | None = None


RetrievalTool = Callable[[RunContext[AgentRunState], str], Awaitable[str]]
RetrievalToolFactory = Callable[[ResolvedScope | None], RetrievalTool]
