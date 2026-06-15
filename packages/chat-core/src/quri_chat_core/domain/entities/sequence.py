"""シーケンスエンティティ"""

from dataclasses import dataclass
from uuid import UUID

from ..trace.trace import Trace
from ..value_objects.sequence_id import SequenceId
from ..value_objects.sequence_type import SequenceType
from ..value_objects.share_visibility import ShareVisibility
from .message import Message


@dataclass(frozen=True)
class Sequence:
    """意味のあるやりとりのまとまり（メッセージの連なり）を表すエンティティ

    質問・応答や理解確認など、意味的にまとまった1単位のやりとり。
    UI表示と共有の最小単位。

    映画用語のsequenceと同様に、複数要素の連続とまとまりとしての意味を表現する。
    「学習の流れ」「対話の流れ」として学習ログの概念にフィットする。

    将来想定:
    - 学習者 → アシスタント（Q&A）
    - アシスタント → 学習者（理解度確認の問い）→ 学習者回答 → フィードバック
    """

    id: SequenceId
    type: SequenceType
    messages: tuple[Message, ...] = ()
    trace: Trace | None = None  # 基本1:1だがオプショナル
    share_visibility: ShareVisibility = ShareVisibility.PRIVATE
    created_by: UUID | None = None  # 作成者のユーザーID
