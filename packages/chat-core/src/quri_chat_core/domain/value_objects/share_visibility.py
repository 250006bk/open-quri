"""共有可視性の値オブジェクト"""

from enum import Enum


class ShareVisibility(Enum):
    """インタラクションの共有範囲を定義する列挙型

    - PRIVATE: 自分のみ閲覧可能
    - COURSE_MEMBERS: 同じ講義の受講生が閲覧可能
    """

    PRIVATE = "private"
    COURSE_MEMBERS = "course_members"
