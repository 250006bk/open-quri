"""参加者の値オブジェクト"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class Participant:
    """スレッドへの参加者を表す値オブジェクト

    学習者、講師、またはシステムがスレッドに参加できる
    """

    user_id: UUID
    role: str  # "learner", "instructor", "system"
