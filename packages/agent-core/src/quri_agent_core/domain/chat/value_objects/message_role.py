"""メッセージロールの値オブジェクト"""

from enum import Enum


class MessageRole(Enum):
    """メッセージの発話者ロールを定義する列挙型

    LLMとのやりとりにおける標準的なロール区分に準拠

    - USER: 学習者からの発話
    - ASSISTANT: AIアシスタントからの応答
    - TOOL: ツール実行結果
    - SYSTEM: システムプロンプト・指示
    """

    USER = "user"
    ASSISTANT = "assistant"
    TOOL = "tool"
    SYSTEM = "system"
