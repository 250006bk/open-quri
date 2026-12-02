"""図の種類の書き方の読み込みを、渡された上限とは別の枠で数える。

load_capability もツールの 1 回に数えられ、読み込んだ後にもう 1 回モデルに要求する。
渡された上限（検索と回答根拠の申告の分）を図のために減らさず、ほかのツールや要求には増やさない。
1 回答で読み込める図の種類は 2 つまでで、3 つ目は読み込まずに、文章で答えを続けるようモデルに返す。
"""

import dataclasses
import logging
from dataclasses import dataclass
from typing import Any

from pydantic_ai import RunContext
from pydantic_ai.capabilities import AbstractCapability
from pydantic_ai.capabilities.abstract import ValidatedToolArgs
from pydantic_ai.exceptions import SkipToolExecution, UsageLimitExceeded
from pydantic_ai.messages import (
    ModelMessage,
    ModelRequest,
    ModelResponse,
    ToolCallPart,
    ToolReturnPart,
)
from pydantic_ai.models import ModelRequestContext
from pydantic_ai.tools import ToolDefinition
from pydantic_ai.usage import UsageLimits

from quri_chat_core.infrastructure.capability_load_guard import LOAD_CAPABILITY, logged_id
from quri_chat_core.infrastructure.figure_instructions import FIGURE_CAPABILITY_PREFIX

logger = logging.getLogger(__name__)

_MAX_FIGURE_LOADS = 2
# 断った読み込みの後にも、文章で答えを続けるための要求が 1 回いる
_FIGURE_REQUEST_ALLOWANCE = _MAX_FIGURE_LOADS + 1


@dataclass
class FigureLoadLimits(AbstractCapability[Any]):
    """渡された上限（limits）を、図の種類の読み込みを除いて守らせる"""

    limits: UsageLimits

    def run_limits(self) -> UsageLimits:
        """agent.run に渡す上限。ツールの回数はこの capability が数え、要求は図の読み込みの分を足す"""
        request_limit = self.limits.request_limit
        return dataclasses.replace(
            self.limits,
            request_limit=None
            if request_limit is None
            else request_limit + _FIGURE_REQUEST_ALLOWANCE,
            tool_calls_limit=None,
        )

    async def before_model_request(
        self, ctx: RunContext[Any], request_context: ModelRequestContext
    ) -> ModelRequestContext:
        limit = self.limits.request_limit
        added = min(_figure_load_responses(ctx.messages), _FIGURE_REQUEST_ALLOWANCE)
        if limit is not None and ctx.usage.requests >= limit + added:
            raise UsageLimitExceeded(f"The next request would exceed the request_limit of {limit}")
        return request_context

    async def before_tool_execute(
        self,
        ctx: RunContext[Any],
        *,
        call: ToolCallPart,
        tool_def: ToolDefinition,  # noqa: ARG002 -- フックの呼び出しの形
        args: ValidatedToolArgs,
    ) -> ValidatedToolArgs:
        calls = _tool_calls(ctx.messages)
        figure_loads = _figure_loads(calls)
        load_ids = [load.tool_call_id for load in figure_loads]
        if call.tool_call_id in load_ids:
            refused = _refused(ctx.messages)
            loaded_before = [
                load_id
                for load_id in load_ids[: load_ids.index(call.tool_call_id)]
                if load_id not in refused
            ]
            if len(loaded_before) >= _MAX_FIGURE_LOADS:
                capability_id = str(call.args_as_dict().get("id", ""))
                # 図が書かれずに終わるので、図の見直しの結果と同じ形でログに残す
                logger.info(
                    "図の種類の読み込み: outcome=over_limit, capability_id=%r",
                    logged_id(capability_id),
                )
                raise SkipToolExecution(_refusal(capability_id))
            return args

        limit = self.limits.tool_calls_limit
        other_calls = len(calls) - len(figure_loads)
        if limit is not None and other_calls > limit:
            raise UsageLimitExceeded(
                f"The next tool call(s) would exceed the tool_calls_limit of {limit} "
                f"(tool_calls={other_calls})."
            )
        return args


def _refusal(capability_id: str) -> str:
    return (
        f"Not loaded: at most {_MAX_FIGURE_LOADS} figure kinds can be loaded in one answer. "
        f"Do not write a figure for `{capability_id}`; finish the answer with text and "
        "the figure kinds already loaded."
    )


def _returns(messages: list[ModelMessage]) -> dict[str, ToolReturnPart]:
    """実行した呼び出しの結果。

    引数の誤りなどでやり直させた呼び出しも、結果（outcome="retried"）として残るので除く。
    """
    return {
        part.tool_call_id: part
        for message in messages
        if isinstance(message, ModelRequest)
        for part in message.parts
        if isinstance(part, ToolReturnPart) and part.outcome != "retried"
    }


def _refused(messages: list[ModelMessage]) -> set[str]:
    """読み込みを断った呼び出し（結果が書き方ではなく、断りの文）"""
    return {
        tool_call_id
        for tool_call_id, part in _returns(messages).items()
        if part.tool_name == LOAD_CAPABILITY and isinstance(part.content, str)
    }


def _tool_calls(messages: list[ModelMessage]) -> list[ToolCallPart]:
    """pydantic-ai と同じく、実行した呼び出しと、いま実行する応答の呼び出しをまとめて数える。引数の誤りなどで実行しなかった呼び出しは数えない"""
    returned = _returns(messages)
    current = messages[-1] if messages and isinstance(messages[-1], ModelResponse) else None
    return [
        part
        for message in messages
        if isinstance(message, ModelResponse)
        for part in message.parts
        if isinstance(part, ToolCallPart) and (message is current or part.tool_call_id in returned)
    ]


def _figure_load_responses(messages: list[ModelMessage]) -> int:
    """図の種類の読み込みだけをした応答の数。この応答の分だけ、モデルへの要求が増える

    同じ応答でほかのツールも呼んだときは、そのツールのためにも次の要求がいるので数えない。
    """
    counted = {call.tool_call_id for call in _tool_calls(messages)}
    responses = 0
    for message in messages:
        if not isinstance(message, ModelResponse):
            continue
        calls = [
            part
            for part in message.parts
            if isinstance(part, ToolCallPart) and part.tool_call_id in counted
        ]
        if calls and len(_figure_loads(calls)) == len(calls):
            responses += 1
    return responses


def _figure_loads(calls: list[ToolCallPart]) -> list[ToolCallPart]:
    """図の種類の読み込み（断ったものを含む）。図以外の capability の読み込みは、ほかのツールと同じく数える"""
    return [
        call
        for call in calls
        if call.tool_name == LOAD_CAPABILITY
        and str(call.args_as_dict().get("id", "")).startswith(FIGURE_CAPABILITY_PREFIX)
    ]
