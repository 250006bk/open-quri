# datamodel-codegen が openapi/desktop.yaml から生成する（手で編集しない）

from __future__ import annotations

from enum import StrEnum
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field, RootModel


class AcceptProjectProposalRequest(BaseModel):
    title: Annotated[
        str,
        Field(
            description="タイトル。前後の空白は除き、改行は空白に替える。空白だけにはできない",
            examples=["短歌の生成"],
            max_length=100,
            pattern="\\S",
        ),
    ]
    goal: Annotated[
        str | None,
        Field(
            description="学ぶ人が到達したい状態。前後の空白は除く。まだ決まっていなければ null で、空白だけなら null として扱う",
            examples=["自分の短歌を学習させて、短歌を 10 首作る"],
            max_length=500,
        ),
    ]
    description: Annotated[
        str | None,
        Field(
            description="この取り組みに固有の背景、前提知識、制約、方針などを書いた Markdown。前後の空白は除く。なければ null で、空白だけなら null として扱う",
            examples=["## 学習の背景\n\n- 線形代数は履修済み"],
            max_length=2000,
        ),
    ]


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


class CreateProjectThreadRequest(BaseModel):
    message: Annotated[
        str,
        Field(
            description="この会話で最初に送る質問。会話の題名に使うだけで、質問としては保存しない",
            examples=["言語モデルのしくみの教材を作って"],
            max_length=10000,
            min_length=1,
        ),
    ]


class CreateProjectThreadResponse(BaseModel):
    id: Annotated[
        UUID,
        Field(
            description="作った会話（スレッド）の ID。最初の質問は、これを thread_id にして /v1/chat に送る"
        ),
    ]


class ErrorResponse(BaseModel):
    detail: Annotated[str, Field(description="エラーメッセージ")]
    error_code: Annotated[
        str | None,
        Field(
            description="機械可読のエラー識別子。`active_job_exists` / `material_not_indexed` / `material_not_attached_to_lecture` / `no_topic_attached` / `lambda_invoke_failed` / `invalid_explanation` / `quiz_disabled` / `document_not_found` / `reference_document_required` / `annotation_limit_reached` / `annotation_id_conflict` のいずれか。\n既存エラーは error_code 未設定で互換。\n"
        ),
    ] = None


class ProjectThread(BaseModel):
    id: Annotated[UUID, Field(description="会話（スレッド）の ID")]
    title: Annotated[
        str,
        Field(description="会話の題名", examples=["言語モデルのしくみの教材を作って"]),
    ]


class Status(StrEnum):
    accepted = "accepted"


class Status1(StrEnum):
    open = "open"
    dismissed = "dismissed"
    closed = "closed"


class ProjectProposalBase(BaseModel):
    id: Annotated[UUID, Field(description="提案の ID")]
    title: Annotated[
        str,
        Field(
            description="提案したタイトル。受け入れた後は、プロジェクトを作ったときのタイトル",
            examples=["短歌の生成"],
        ),
    ]
    goal: Annotated[
        str | None,
        Field(
            description="提案したゴール。受け入れた後は、プロジェクトを作ったときのゴール。まだ決まっていなければ null",
            examples=["自分の短歌を学習させて、短歌を 10 首作る"],
        ),
    ]
    description: Annotated[
        str | None,
        Field(
            description="提案した説明（Markdown）。受け入れた後は、プロジェクトを作ったときの説明。なければ null",
            examples=["## 学習の背景\n\n- 線形代数は履修済み"],
        ),
    ]


class ProjectListItem(BaseModel):
    id: Annotated[UUID, Field(description="プロジェクトの ID")]
    title: Annotated[str, Field(description="タイトル", examples=["短歌の生成"])]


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


class Project(BaseModel):
    id: Annotated[UUID, Field(description="プロジェクトの ID")]
    title: Annotated[str, Field(description="タイトル", examples=["短歌の生成"])]
    goal: Annotated[
        str | None,
        Field(
            description="学ぶ人が到達したい状態。まだ決まっていなければ null",
            examples=["自分の短歌を学習させて、短歌を 10 首作る"],
        ),
    ]
    description: Annotated[
        str | None,
        Field(
            description="この取り組みに固有の背景、前提知識、制約、方針などを書いた Markdown。なければ null",
            examples=["## 学習の背景\n\n- 線形代数は履修済み"],
        ),
    ]
    threads: Annotated[
        list[ProjectThread],
        Field(description="プロジェクトに属する会話の一覧（最後に話した順）"),
    ]


class AcceptedProjectProposal(ProjectProposalBase):
    status: Literal["accepted"]
    project_id: Annotated[
        UUID, Field(description="この提案から作ったプロジェクトの ID")
    ]


class UnacceptedProjectProposal(ProjectProposalBase):
    status: Annotated[
        Literal["open", "dismissed", "closed"],
        Field(
            description="open は返事を待っている。dismissed は学ぶ人が見送った（後から受け入れられる）。closed は同じ会話の別の提案からプロジェクトを作ったので、もう受け入れられない"
        ),
    ]


class ProjectListResponse(BaseModel):
    items: Annotated[
        list[ProjectListItem], Field(description="プロジェクトの一覧（新しく作った順）")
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


class ProjectProposal(RootModel[UnacceptedProjectProposal | AcceptedProjectProposal]):
    root: Annotated[
        UnacceptedProjectProposal | AcceptedProjectProposal,
        Field(discriminator="status"),
    ]


class Artifact(RootModel[SlidesArtifact | HtmlArtifact | MarkdownArtifact]):
    root: Annotated[
        SlidesArtifact | HtmlArtifact | MarkdownArtifact, Field(discriminator="kind")
    ]
