"""会話の題名"""


def thread_title(message: str, max_length: int = 50) -> str:
    """最初の質問から、会話の題名を作る"""
    if len(message) <= max_length:
        return message
    return message[:max_length] + "..."
