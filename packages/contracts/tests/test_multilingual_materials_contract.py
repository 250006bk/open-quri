"""教材の言語版（document）契約が、生成モデル上で仕様どおりに振る舞うことを確認する。"""

import pytest
from pydantic import ValidationError

from py_models import (
    ChatRequest,
    Citation,
    DocumentErrorCode,
    DocumentResolutionReason,
    MaterialDetail,
    MaterialDocumentDetail,
    MaterialDocumentErrorResponse,
    MaterialListItem,
    QuestionGenerationInput,
    QuestionGenerationInputSelection,
    QuestionSource,
    QuizAnswerResult,
)

MATERIAL_ID = "550e8400-e29b-41d4-a716-446655440000"
DOCUMENT_ID = "660e8400-e29b-41d4-a716-446655440001"
REVISION_ID = "770e8400-e29b-41d4-a716-446655440002"

LEGACY_MATERIAL = {
    "id": MATERIAL_ID,
    "title": "第1回講義スライド",
    "document_type": "file",
    "indexing_status": "indexed",
    "revised_at": "2026-04-01T10:00:00+09:00",
    "visible": True,
    "downloadable": False,
    "display_order": 0,
}

SELECTED_DOCUMENT = {
    "id": DOCUMENT_ID,
    "locale": "en",
    "title": "Lecture 1 slides",
    "indexing_status": "pending",
    "revised_at": "2026-04-02T10:00:00+09:00",
}


class TestMaterialBrowsing:
    @pytest.mark.parametrize("model", [MaterialDetail, MaterialListItem])
    def test_旧形式の教材応答は言語版の情報なしで解釈できる(self, model):
        material = model.model_validate(LEGACY_MATERIAL)

        assert material.document is None
        assert material.document_resolution is None

    @pytest.mark.parametrize("model", [MaterialDetail, MaterialListItem])
    def test_教材共通情報と選択された言語版を区別して扱える(self, model):
        material = model.model_validate(
            {
                **LEGACY_MATERIAL,
                "title": SELECTED_DOCUMENT["title"],
                "indexing_status": SELECTED_DOCUMENT["indexing_status"],
                "revised_at": SELECTED_DOCUMENT["revised_at"],
                "document": SELECTED_DOCUMENT,
                "document_resolution": {"display_locale": "ja", "reason": "english"},
            }
        )

        assert material.id != material.document.id
        assert material.document.locale.root == "en"
        assert material.document.title == "Lecture 1 slides"
        assert material.document.indexing_status.value == "pending"
        assert material.document_resolution.display_locale.root == "ja"
        assert material.document_resolution.reason is DocumentResolutionReason.english

    @pytest.mark.parametrize(
        "reason",
        ["display_locale", "english", "course_primary_locale", "remaining_locale"],
    )
    def test_選ばれた理由は表示方針の各段階を表す(self, reason):
        material = MaterialDetail.model_validate(
            {
                **LEGACY_MATERIAL,
                "document": SELECTED_DOCUMENT,
                "document_resolution": {"display_locale": "fr", "reason": reason},
            }
        )

        assert material.document_resolution.reason.value == reason

    def test_表示方針にない選択理由は拒否する(self):
        with pytest.raises(ValidationError):
            MaterialDetail.model_validate(
                {
                    **LEGACY_MATERIAL,
                    "document": SELECTED_DOCUMENT,
                    "document_resolution": {"display_locale": "ja", "reason": "alphabetical"},
                }
            )


class TestMaterialDocument:
    def test_特定の言語版の詳細は閲覧とダウンロードに必要な情報を持つ(self):
        detail = MaterialDocumentDetail.model_validate(
            {
                **SELECTED_DOCUMENT,
                "material_id": MATERIAL_ID,
                "document_type": "file",
                "downloadable": True,
                "file_type": "pdf",
                "content_url": "https://materials.example.com/doc.pdf?Signature=xxx",
                "content_url_expires_in": 3600,
            }
        )

        assert str(detail.material_id) == MATERIAL_ID
        assert detail.downloadable is True
        assert detail.content_url_expires_in == 3600


class TestDocumentErrors:
    @pytest.mark.parametrize(
        "error_code",
        [
            "document_locale_duplicated",
            "document_locale_not_supported_by_course",
            "last_document_cannot_be_deleted",
            "material_not_found",
            "document_not_found",
            "reference_document_required",
            "generation_input_revision_missing",
            "generation_input_document_deleted",
        ],
    )
    def test_拒否理由はエラーコードで判別できる(self, error_code):
        error = MaterialDocumentErrorResponse.model_validate(
            {"detail": "この操作はできません", "error_code": error_code}
        )

        assert error.error_code is DocumentErrorCode(error_code)

    def test_未定義のエラーコードは拒否する(self):
        with pytest.raises(ValidationError):
            MaterialDocumentErrorResponse.model_validate(
                {"detail": "x", "error_code": "document_replaced_by_other_locale"}
            )

    def test_エラーコードは必須である(self):
        with pytest.raises(ValidationError):
            MaterialDocumentErrorResponse.model_validate({"detail": "x"})


class TestCitation:
    BASE = {
        "source_type": "material",
        "media_type": "application/pdf",
        "title": "ニューラルネットワークの基礎",
        "excerpt": "ニューラルネットワークは…",
        "material_id": MATERIAL_ID,
        "document_type": "file",
        "page_number": 5,
    }

    def test_言語版を持たない旧引用も解釈できる(self):
        citation = Citation.model_validate(self.BASE)

        assert citation.document_id is None
        assert citation.revision_id is None

    def test_移行前の引用はrevisionを推測せず未特定として表現できる(self):
        citation = Citation.model_validate(
            {
                **self.BASE,
                "document_id": DOCUMENT_ID,
                "document_locale": "ja",
                "revision_id": None,
            }
        )

        assert str(citation.document_id) == DOCUMENT_ID
        assert citation.document_locale.root == "ja"
        assert citation.revision_id is None

    def test_引用は言語版とrevisionと箇所を区別して持てる(self):
        citation = Citation.model_validate(
            {
                **self.BASE,
                "document_id": DOCUMENT_ID,
                "document_locale": "en",
                "revision_id": REVISION_ID,
            }
        )

        assert str(citation.document_id) == DOCUMENT_ID
        assert str(citation.revision_id) == REVISION_ID
        assert citation.page_number == 5


class TestMaterialReference:
    def _material_reference(self, **extra):
        return (
            ChatRequest.model_validate(
                {
                    "message": "この教材について教えて",
                    "request_token": "660e8400-e29b-41d4-a716-446655440099",
                    "references": [{"type": "material", "material_id": MATERIAL_ID, **extra}],
                }
            )
            .references[0]
            .root
        )

    def test_旧クライアントのmaterialのみの添付参照を受け付ける(self):
        reference = self._material_reference()

        assert reference.document_id is None

    def test_閲覧していた言語版を添付参照に固定できる(self):
        reference = self._material_reference(document_id=DOCUMENT_ID)

        assert str(reference.document_id) == DOCUMENT_ID

    def test_移行で言語版を特定できない添付参照はnullで表現できる(self):
        reference = self._material_reference(document_id=None)

        assert reference.document_id is None


class TestQuestionGeneration:
    def test_運営者が選ぶ入力はdocumentだけでrevisionは指定できない(self):
        selection = QuestionGenerationInputSelection.model_validate({"document_id": DOCUMENT_ID})

        assert str(selection.document_id) == DOCUMENT_ID
        with pytest.raises(ValidationError):
            QuestionGenerationInputSelection.model_validate(
                {"document_id": DOCUMENT_ID, "revision_id": REVISION_ID}
            )

    def test_確定した入力はdocumentとrevisionの両方を持つ(self):
        generation_input = QuestionGenerationInput.model_validate(
            {"document_id": DOCUMENT_ID, "revision_id": REVISION_ID}
        )

        assert str(generation_input.revision_id) == REVISION_ID

    def test_確定した入力はrevisionがないと拒否する(self):
        with pytest.raises(ValidationError):
            QuestionGenerationInput.model_validate({"document_id": DOCUMENT_ID})

    def test_問題出典は言語版とrevisionと箇所と生成時タイトルを区別して持つ(self):
        source = QuestionSource.model_validate(
            {
                "document_id": DOCUMENT_ID,
                "revision_id": REVISION_ID,
                "page_number": 3,
                "title": "Lecture 1 slides (生成時)",
                "excerpt": "A neural network is …",
            }
        )

        assert str(source.document_id) == DOCUMENT_ID
        assert str(source.revision_id) == REVISION_ID
        assert source.page_number == 3
        assert source.title == "Lecture 1 slides (生成時)"

    def test_移行前の問題出典はrevisionを未特定として扱える(self):
        source = QuestionSource.model_validate(
            {
                "document_id": DOCUMENT_ID,
                "revision_id": None,
                "title": "第1回講義スライド",
                "excerpt": "ニューラルネットワークは…",
            }
        )

        assert source.revision_id is None

    def test_言語版を削除した問題出典は元教材参照なしでスナップショットだけを残す(self):
        source = QuestionSource.model_validate(
            {
                "document_id": None,
                "revision_id": None,
                "title": "Lecture 1 slides",
                "excerpt": "A neural network is …",
            }
        )

        assert source.document_id is None
        assert source.title == "Lecture 1 slides"


class TestQuizAnswerSource:
    _ANSWER = {
        "question_id": MATERIAL_ID,
        "question_text": "Q?",
        "question_type": "yes_no",
        "is_skipped": False,
        "is_correct": True,
        "answer": "yes",
        "correct_answer": "yes",
        "elapsed_ms": 1000,
        "topics": [],
        "explanation": None,
    }

    def test_旧サーバーの回答結果は出典を持たなくても解釈できる(self):
        answer = QuizAnswerResult.model_validate(self._ANSWER)

        assert answer.source is None

    def test_出典の記録がない回答結果はsourceにnullを明示できる(self):
        answer = QuizAnswerResult.model_validate({**self._ANSWER, "source": None})

        assert answer.source is None

    def test_回答結果の出典は教材と言語版とrevisionと箇所を固定して開ける(self):
        answer = QuizAnswerResult.model_validate(
            {
                **self._ANSWER,
                "source": {
                    "material_id": MATERIAL_ID,
                    "document_id": DOCUMENT_ID,
                    "revision_id": REVISION_ID,
                    "page_number": 3,
                    "title": "Lecture 1 slides",
                    "excerpt": "A neural network is …",
                },
            }
        )

        assert answer.source is not None
        assert str(answer.source.material_id) == MATERIAL_ID
        assert str(answer.source.document_id) == DOCUMENT_ID

    def test_言語版を削除した出典は教材も言語版も記録なしでスナップショットだけ残す(self):
        answer = QuizAnswerResult.model_validate(
            {
                **self._ANSWER,
                "source": {
                    "material_id": None,
                    "document_id": None,
                    "title": "Lecture 1 slides",
                    "excerpt": "A neural network is …",
                },
            }
        )

        assert answer.source is not None
        assert answer.source.material_id is None
        assert answer.source.document_id is None
        assert answer.source.title == "Lecture 1 slides"
