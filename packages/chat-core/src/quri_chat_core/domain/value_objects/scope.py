"""スコープ値オブジェクト"""

from dataclasses import dataclass


@dataclass(frozen=True)
class CourseScope:
    """コーススコープ"""

    course_slug: str


@dataclass(frozen=True)
class LectureScope:
    """講義スコープ"""

    course_slug: str
    lecture_slug: str


Scope = CourseScope | LectureScope
