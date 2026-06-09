"""シーケンスタイプの値オブジェクト"""

from enum import Enum


class SequenceType(Enum):
    """シーケンスの種類を定義する列挙型

    学習体験において異なるやりとりのパターンを分類する

    - LEARNER_QUESTION: 学習者からの質問
    - UNDERSTANDING_CHECK: 理解確認（AIからの問いかけ）
    """

    LEARNER_QUESTION = "learner_question"
    UNDERSTANDING_CHECK = "understanding_check"
