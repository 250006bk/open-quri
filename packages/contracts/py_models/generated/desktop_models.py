# datamodel-codegen が openapi/desktop.yaml から生成する（手で編集しない）

from __future__ import annotations

from enum import StrEnum
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field, RootModel


class Kind(StrEnum):
    html = "html"


class Kind1(StrEnum):
    markdown = "markdown"


class Kind2(StrEnum):
    slides = "slides"


class ArtifactCheckpointSummary(BaseModel):
    checkpoint: Annotated[
        int,
        Field(
            description="チェックポイントの番号（1 から。編集するたびに自動で積み上がり、後から戻れる）",
            examples=[2],
            ge=1,
        ),
    ]
    created_at: Annotated[
        AwareDatetime, Field(description="このチェックポイントを保存した日時")
    ]


class Kind3(StrEnum):
    html = "html"


class HtmlArtifactCheckpoint(BaseModel):
    kind: Literal["html"]
    checkpoint: Annotated[
        int, Field(description="チェックポイントの番号", examples=[1], ge=1)
    ]
    html: Annotated[str, Field(description="このチェックポイントの原稿（HTML教材）")]


class Kind4(StrEnum):
    markdown = "markdown"


class MarkdownArtifactCheckpoint(BaseModel):
    kind: Literal["markdown"]
    checkpoint: Annotated[
        int, Field(description="チェックポイントの番号", examples=[1], ge=1)
    ]
    markdown: Annotated[
        str, Field(description="このチェックポイントの原稿（テキスト教材）")
    ]


class Kind5(StrEnum):
    slides = "slides"


class SlidesArtifactCheckpoint(BaseModel):
    kind: Literal["slides"]
    checkpoint: Annotated[
        int, Field(description="チェックポイントの番号", examples=[1], ge=1)
    ]
    markdown: Annotated[
        str, Field(description="このチェックポイントの原稿（スライド）")
    ]


class ArtifactKind(StrEnum):
    slides = "slides"
    html = "html"
    markdown = "markdown"


class ErrorResponse(BaseModel):
    detail: Annotated[str, Field(description="エラーメッセージ")]
    error_code: Annotated[
        str | None,
        Field(
            description="機械可読のエラー識別子。`active_job_exists` / `material_not_indexed` / `material_not_attached_to_lecture` / `no_topic_attached` / `lambda_invoke_failed` / `invalid_explanation` / `quiz_disabled` / `document_not_found` / `reference_document_required` / `annotation_limit_reached` / `annotation_id_conflict` のいずれか。\n既存エラーは error_code 未設定で互換。\n"
        ),
    ] = None


class ArtifactBase(BaseModel):
    id: Annotated[UUID, Field(description="教材の ID")]
    title: Annotated[str, Field(description="教材の題", examples=["二分探索のしくみ"])]
    current_checkpoint: Annotated[
        int, Field(description="最新のチェックポイントの番号", examples=[2], ge=1)
    ]
    checkpoints: Annotated[
        list[ArtifactCheckpointSummary],
        Field(description="チェックポイントの一覧（古い順）"),
    ]


class ArtifactCheckpoint(
    RootModel[
        SlidesArtifactCheckpoint | HtmlArtifactCheckpoint | MarkdownArtifactCheckpoint
    ]
):
    root: Annotated[
        SlidesArtifactCheckpoint | HtmlArtifactCheckpoint | MarkdownArtifactCheckpoint,
        Field(discriminator="kind"),
    ]


class ArtifactListItem(BaseModel):
    id: Annotated[UUID, Field(description="教材の ID")]
    kind: ArtifactKind
    title: Annotated[str, Field(description="教材の題", examples=["二分探索のしくみ"])]
    updated_at: Annotated[
        AwareDatetime, Field(description="最新のチェックポイントを保存した日時")
    ]


class HtmlArtifact(ArtifactBase):
    kind: Literal["html"]
    html: Annotated[
        str,
        Field(
            description="最新のチェックポイントの原稿。1 つのファイルに収めた HTML・CSS・JS（表示する側が囲って描く）"
        ),
    ]


class MarkdownArtifact(ArtifactBase):
    kind: Literal["markdown"]
    markdown: Annotated[
        str,
        Field(
            description="最新のチェックポイントの原稿。Markdown（生の HTML は描かない。外の画像は読み込まない）"
        ),
    ]


class SlidesArtifact(ArtifactBase):
    kind: Literal["slides"]
    markdown: Annotated[
        str,
        Field(
            description="最新のチェックポイントの原稿。Marp の Markdown（生の HTML は描かない。図は quri-figure のコードブロック）"
        ),
    ]


class ArtifactListResponse(BaseModel):
    items: Annotated[
        list[ArtifactListItem],
        Field(description="教材の一覧（新しく作った・直した順）"),
    ]


class Artifact(RootModel[SlidesArtifact | HtmlArtifact | MarkdownArtifact]):
    root: Annotated[
        SlidesArtifact | HtmlArtifact | MarkdownArtifact, Field(discriminator="kind")
    ]
