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

    # ── メッセージ編集バージョン分岐（ツリー構造）の永続 state ──
    # 親 sequence（直前のやりとり）。同じ親を持つ sequence 同士が「編集で生まれた
    # 兄弟バージョン」の関係になる。第一階層（親が仮想 root ノード）では None
    # （tree は仮想 root を頂点とする単一の木。value_objects/parent_ref.py 参照）。
    # read 経路（get_thread_by_external_id）で各 sequence に付与し、契約 ChatMessage の
    # parent_sequence_id へ写す。なお「最後に開いた子（active_child_sequence_id）」は
    # ページ位置保持のための永続ポインタだが、read view にも API 契約にも露出しないため
    # エンティティには持たせず、永続層（sequences カラム）と set_active_sequence のみで扱う。
    parent_sequence_id: SequenceId | None = None

    # ── 兄弟から算出される派生 view メタデータ（永続フィールドではない）──
    # `get_thread_by_external_id` がアクティブパスを返すときと、
    # `add_sequence_with_messages` が作成した sequence を返すときに populate する。
    # どのツリーにも属さない sequence（バージョン管理が未設定のレガシースレッド）では None。
    # 兄弟内での 0 始まりの位置（created_at, id の昇順で安定）。
    sibling_index: int | None = None
    # 同じ親を持つ兄弟バージョンの総数（1 なら未編集）。
    sibling_count: int | None = None
    # 同じ親を持つ兄弟 sequence の id 一覧（経路外の兄弟も含む・created_at, id 昇順）。
    # 要素数は sibling_count に一致し、sibling_ids[sibling_index] は自分自身に一致する。
    sibling_ids: tuple[SequenceId, ...] | None = None
