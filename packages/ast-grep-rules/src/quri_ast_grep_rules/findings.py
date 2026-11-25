"""ルールの違反の表現"""

from dataclasses import dataclass


@dataclass(frozen=True)
class LineRange:
    """1 始まりの行番号の閉区間"""

    start: int
    end: int


@dataclass(frozen=True)
class Finding:
    path: str
    lines: LineRange
    rule_id: str
    message: str
