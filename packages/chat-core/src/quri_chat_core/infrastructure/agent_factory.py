"""AnswerAgent 用モデル生成ファクトリ"""

import logging

from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.usage import UsageLimits

from quri_chat_core.domain.model_policy import ModelPolicy
from quri_chat_core.infrastructure.config import OpenAICredentials, build_openai_provider

logger = logging.getLogger(__name__)

DEFAULT_USAGE_LIMITS = UsageLimits(
    request_limit=10,
    # 検索 tool 最大5回 + 回答根拠申告 tool 1回を許可する。
    tool_calls_limit=6,
)


def create_openai_model(
    policy: ModelPolicy,
    creds: OpenAICredentials,
) -> OpenAIChatModel:
    """ModelPolicy から OpenAIChatModel を生成する。

    enable_thinking=True でも provider / model が非対応の場合は
    thinking 設定を無視して安全に動作する。
    """
    provider = build_openai_provider(creds)

    model_name = policy.answer_agent_model_name

    if policy.enable_thinking and policy.thinking_effort is not None:
        try:
            from pydantic_ai.models.openai import OpenAIChatModelSettings

            model_settings = OpenAIChatModelSettings(openai_reasoning_effort=policy.thinking_effort)
            return OpenAIChatModel(model_name, provider=provider, settings=model_settings)
        except (ImportError, TypeError):
            # pydantic-ai が openai_reasoning_effort 未対応の場合のフォールバック
            logger.warning(
                "thinking effort の設定に失敗しました。disabled にフォールバックします。model_name=%s",
                model_name,
            )

    return OpenAIChatModel(model_name, provider=provider)
