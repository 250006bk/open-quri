# datamodel-codegen が openapi/desktop.yaml から生成する（手で編集しない）

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field


class ErrorResponse(BaseModel):
    detail: Annotated[str, Field(description="エラーメッセージ")]
    error_code: Annotated[
        str | None,
        Field(
            description="機械可読のエラー識別子。`active_job_exists` / `material_not_indexed` / `material_not_attached_to_lecture` / `no_topic_attached` / `lambda_invoke_failed` / `invalid_explanation` / `quiz_disabled` / `document_not_found` / `reference_document_required` / `annotation_limit_reached` / `annotation_id_conflict` のいずれか。\n既存エラーは error_code 未設定で互換。\n"
        ),
    ] = None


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


class HtmlArtifactCheckpoint(BaseModel):
    checkpoint: Annotated[
        int, Field(description="チェックポイントの番号", examples=[1], ge=1)
    ]
    html: Annotated[str, Field(description="このチェックポイントの原稿")]


class MarkdownArtifact(BaseModel):
    id: Annotated[UUID, Field(description="テキストの教材の ID")]
    title: Annotated[str, Field(description="教材の題", examples=["二分探索のしくみ"])]
    current_checkpoint: Annotated[
        int, Field(description="最新のチェックポイントの番号", examples=[2], ge=1)
    ]
    markdown: Annotated[
        str,
        Field(
            description="最新のチェックポイントの Markdown の原稿（生の HTML は描かない。外の画像は読み込まない）"
        ),
    ]
    checkpoints: Annotated[
        list[ArtifactCheckpointSummary],
        Field(description="チェックポイントの一覧（古い順）"),
    ]


class MarkdownArtifactCheckpoint(BaseModel):
    checkpoint: Annotated[
        int, Field(description="チェックポイントの番号", examples=[1], ge=1)
    ]
    markdown: Annotated[str, Field(description="このチェックポイントの原稿")]


class SlideArtifact(BaseModel):
    id: Annotated[UUID, Field(description="スライドの ID")]
    title: Annotated[
        str,
        Field(
            description="スライドの題", examples=["第1週｜プロパティによる仕様の記述"]
        ),
    ]
    current_checkpoint: Annotated[
        int, Field(description="最新のチェックポイントの番号", examples=[2], ge=1)
    ]
    markdown: Annotated[
        str,
        Field(
            description="最新のチェックポイントの Marp の原稿（生の HTML は描かない。図は quri-figure のコードブロック）"
        ),
    ]
    checkpoints: Annotated[
        list[ArtifactCheckpointSummary],
        Field(description="チェックポイントの一覧（古い順）"),
    ]


class SlideArtifactCheckpoint(BaseModel):
    checkpoint: Annotated[
        int, Field(description="チェックポイントの番号", examples=[1], ge=1)
    ]
    markdown: Annotated[str, Field(description="このチェックポイントの Marp の原稿")]


class HtmlArtifact(BaseModel):
    id: Annotated[UUID, Field(description="HTML の教材の ID")]
    title: Annotated[
        str, Field(description="教材の題", examples=["二分探索を手で動かす"])
    ]
    current_checkpoint: Annotated[
        int, Field(description="最新のチェックポイントの番号", examples=[2], ge=1)
    ]
    html: Annotated[
        str,
        Field(
            description="最新のチェックポイントの原稿（1 つのファイルに収めた HTML・CSS・JS。表示する側が囲って描く）"
        ),
    ]
    checkpoints: Annotated[
        list[ArtifactCheckpointSummary],
        Field(description="チェックポイントの一覧（古い順）"),
    ]
