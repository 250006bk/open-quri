"""エージェント実行状態とツール型エイリアス"""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field

from pydantic_ai import RunContext

from quri_agent_core.domain.chat.retrieval import RetrievedBlock
from quri_agent_core.domain.chat.value_objects.resolved_scope import ResolvedScope


@dataclass
class AgentRunState:
    """エージェント実行中の状態コンテナ。tool が検索結果を蓄積するために使用する。"""

    collected_blocks: list[RetrievedBlock] = field(default_factory=list)


RetrievalTool = Callable[[RunContext[AgentRunState], str], Awaitable[str]]
RetrievalToolFactory = Callable[[ResolvedScope | None], RetrievalTool]
