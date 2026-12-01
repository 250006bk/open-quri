"""一覧にない id や、読み込み済みの capability の読み込みを、回答を止めずに断る。

pydantic-ai は、これらを ModelRetry にする。再試行の上限は回答全体で 1 回なので、
モデルが 2 回言い間違えると回答ごと失われる。図のための読み込みで回答を失わないよう、
読み込まずに断りの文を返し、モデルに答えを続けさせる。
"""

import logging
from dataclasses import dataclass
from typing import Any

from pydantic_ai import RunContext
from pydantic_ai.capabilities import AbstractCapability
from pydantic_ai.capabilities.abstract import ValidatedToolArgs
from pydantic_ai.exceptions import SkipToolExecution
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.tools import ToolDefinition

logger = logging.getLogger(__name__)

LOAD_CAPABILITY = "load_capability"
# モデルが書いた id をログに残すので、長さを抑える
_MAX_LOGGED_ID_LENGTH = 80


@dataclass
class CapabilityLoadGuard(AbstractCapability[Any]):
    """load_capability に、一覧にない id や読み込み済みの id が渡されたら、読み込まずに断る"""

    async def before_tool_execute(
        self,
        ctx: RunContext[Any],
        *,
        call: ToolCallPart,
        tool_def: ToolDefinition,  # noqa: ARG002 -- フックの呼び出しの形
        args: ValidatedToolArgs,
    ) -> ValidatedToolArgs:
        if call.tool_name != LOAD_CAPABILITY:
            return args
        capability_id = str(args.get("id", ""))
        capability = ctx.capabilities.get(capability_id)
        if capability is None or capability.defer_loading is not True:
            _log_refused("unknown_id", capability_id)
            raise SkipToolExecution(
                f"Not loaded: `{capability_id}` is not in the list of capabilities. "
                "Continue the answer without it. Tools such as search can be called directly "
                "without loading."
            )
        if capability_id in ctx.active_capability_ids:
            _log_refused("already_loaded", capability_id)
            raise SkipToolExecution(
                f"Not loaded again: `{capability_id}` is already loaded. "
                "Use its instructions and continue the answer."
            )
        return args


def logged_id(capability_id: str) -> str:
    """ログに残す、モデルが書いた id（長さを抑える）"""
    return capability_id[:_MAX_LOGGED_ID_LENGTH]


def _log_refused(outcome: str, capability_id: str) -> None:
    # 図の見直しの結果（figure_review._log_outcome）と同じ形で残し、本番で数えられるようにする
    logger.info(
        "capability の読み込み: outcome=%s, capability_id=%r", outcome, logged_id(capability_id)
    )
