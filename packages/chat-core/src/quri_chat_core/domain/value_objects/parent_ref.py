"""新しい sequence の親指定（位置指定）の値オブジェクト

sequence tree は「すべての第一階層 sequence を子に持つ仮想の根元ノード（root）」を
頂点とする単一の木として扱う。この整理により「編集 = 同じ親を持つ兄弟バージョンの
作成」というルールが第一階層を含む全階層で例外なく成立し、第一階層 sequence の編集と
新規スレッドの初回送信は、どちらも「root を親とする新しい sequence の作成」という
同一の操作になる。

契約 ChatRequest.parent の discriminated union（RootParent / SequenceParent）に対応する。
永続層は変更不要で、``sequences.parent_sequence_id`` の NULL を「親が仮想 root である
ことの表現」と読み替える。
"""

from dataclasses import dataclass

from .sequence_id import SequenceId


@dataclass(frozen=True)
class RootParent:
    """仮想 root ノードを親に指定する（第一階層への sequence 作成）"""


@dataclass(frozen=True)
class SequenceParent:
    """既存の sequence を親に指定する（その下への子 sequence 作成）"""

    sequence_id: SequenceId


ParentRef = RootParent | SequenceParent
