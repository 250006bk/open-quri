"""AnswerAgent のモデル選択ポリシー"""

from dataclasses import dataclass
from typing import Literal

ThinkingEffort = Literal["low", "medium", "high"]


@dataclass(frozen=True)
class ModelPolicy:
    """AnswerAgent に使用するモデルと thinking 設定を保持する。

    enable_thinking はデフォルト無効。unsupported model / reasoning の場合も
    enable_thinking=False で安全に動作する。
    """

    answer_agent_model_name: str
    enable_thinking: bool = False
    thinking_effort: ThinkingEffort | None = None
