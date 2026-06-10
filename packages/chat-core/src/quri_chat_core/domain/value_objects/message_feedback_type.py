"""メッセージフィードバック種別の値オブジェクト"""

from enum import Enum


class MessageFeedbackType(Enum):
    """アシスタントメッセージに対するユーザーのフィードバック種別"""

    GOOD = "good"
    BAD = "bad"
