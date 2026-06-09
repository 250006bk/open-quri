"""ThreadRepository Protocol - スレッド永続化の抽象インターフェース"""

from typing import Protocol

from quri_agent_core.domain.auth.user_id import UserId
from quri_agent_core.domain.chat.value_objects.message_id import MessageId
from quri_agent_core.domain.chat.value_objects.thread_id import ThreadId

from .entities.message import Message
from .entities.sequence import Sequence
from .entities.thread import Thread
from .thread_summary import ThreadSummary
from .trace.trace import Trace
from .value_objects.scope import Scope


class ThreadRepository(Protocol):
    """スレッドリポジトリのProtocol

    Thread集約ルートの永続化を担当。
    Sequence、Messageも含めた一貫性のある保存を保証する。
    """

    async def create_thread(
        self, user_sub: UserId, title: str, scope: Scope | None = None
    ) -> Thread:
        """新しいスレッドを作成する

        Args:
            user_sub: ユーザーの認証識別子（Auth0 sub等）
            title: スレッドのタイトル
            scope: スレッドのスコープ（コースまたは講義）

        Returns:
            作成されたThread（external_id含む）
        """
        ...

    async def get_thread_by_external_id(
        self, external_id: ThreadId, user_sub: UserId
    ) -> Thread | None:
        """外部IDでスレッドを取得する（所有者チェック付き）

        Args:
            external_id: API公開用のUUID
            user_sub: ユーザーの認証識別子（Auth0 sub等）

        Returns:
            Thread、またはスレッドが存在しない・別ユーザーの場合はNone
        """
        ...

    async def list_threads_by_user(self, user_sub: UserId) -> tuple[ThreadSummary, ...]:
        """ユーザーのスレッド一覧を取得する

        Args:
            user_sub: ユーザーの認証識別子（Auth0 sub等）

        Returns:
            ThreadSummaryのタプル（新しい順）
        """
        ...

    async def add_sequence_with_messages(
        self,
        thread_external_id: ThreadId,
        messages: tuple[Message, ...],
        trace: Trace | None = None,
    ) -> Sequence:
        """スレッドに新しいシーケンスとメッセージを追加する

        Args:
            thread_external_id: スレッドの外部ID
            messages: 追加するメッセージのタプル（通常user + assistant）
            trace: トレース情報（推論・ツール呼び出しステップを含む）

        Returns:
            作成されたSequence（external_id含む）

        Note:
            ``Message.id.value`` が ``UUID(int=0)`` の場合は DB 側の DEFAULT に委ねて
            新規 UUID を採番する。非ゼロの場合はその値を ``messages.external_id``
            として明示 INSERT する（SSE の ``start.messageId`` 等、プレゼンテーション層で
            事前生成した UUID を DB まで貫通させ、直後の feedback API の lookup 対象
            にするため）。

            TODO: ``UUID(int=0)`` をマジック値として利用している点はドメインモデル的に
            望ましくない。将来的には ``Message.id: MessageId | None``（None = DB 採番）
            などの variant に置き換え、採番の意図を型で明示することを検討する。
        """
        ...

    async def update_thread_scope(
        self, external_id: ThreadId, user_sub: UserId, scope: Scope | None
    ) -> None:
        """スレッドのスコープを更新する

        Args:
            external_id: スレッドの外部ID
            user_sub: ユーザーの認証識別子（Auth0 sub等）
            scope: 新しいスコープ（Noneでスコープ解除）

        Raises:
            ThreadNotFoundError: スレッドが存在しないか別ユーザーの場合
        """
        ...

    async def get_message_owned_by(
        self, message_external_id: MessageId, user_sub: UserId
    ) -> Message | None:
        """指定ユーザーが所有するスレッドに属する Message を取得する。

        Args:
            message_external_id: メッセージの外部ID
            user_sub: ユーザーの認証識別子（Auth0 sub等）

        Returns:
            該当 Message。存在しない、もしくは別ユーザーのスレッドに属する場合は None
            （存在隠蔽のため両者を区別しない）。

        Note:
            現行実装は partial reconstruction であり、返却される Message の
            citations / references は常に空タプル・feedback 判定に必要な属性のみ復元する。
            Thread 全体の整合した読み出しが必要な場合は ``get_thread_by_external_id``
            を利用すること。この制約は実装詳細であり、将来フル復元に拡張されうる。
        """
        ...

    async def save_message(self, message: Message, user_sub: UserId) -> None:
        """Thread 集約に属する Message を永続化する（所有権検証付き）。

        Args:
            message: 保存対象の Message
            user_sub: ユーザーの認証識別子（Auth0 sub等）

        Raises:
            MessageNotFoundError: メッセージが存在しない、または別ユーザーのスレッドに属する

        Note:
            現行実装は partial save であり、永続化対象は ``message.feedback`` のみ。
            content / citations / references など他の属性は変更されない。
            この制約は実装詳細であり、将来 Message の他の可変属性が追加された際に
            同メソッドを拡張して対応する想定。
        """
        ...
