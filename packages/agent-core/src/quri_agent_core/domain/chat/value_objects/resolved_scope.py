"""ResolvedScope - スコープslugを人間が読める名前に解決した結果"""

from dataclasses import dataclass

from quri_agent_core.domain.chat.value_objects.scope import CourseScope, LectureScope, Scope


@dataclass(frozen=True)
class ResolvedScope:
    """解決済みスコープ情報

    scope slugs を人間が読める名前に解決した後の値。
    LLMのシステムプロンプト注入と、スレッド作成時のDB保存用スコープ復元に使用する。
    """

    course_slug: str
    course_name: str
    lecture_slug: str | None = None
    lecture_name: str | None = None

    def to_scope(self) -> Scope:
        """ResolvedScope から Scope ドメイン値オブジェクトを復元する"""
        if self.lecture_slug is not None:
            return LectureScope(course_slug=self.course_slug, lecture_slug=self.lecture_slug)
        return CourseScope(course_slug=self.course_slug)
