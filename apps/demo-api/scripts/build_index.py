"""教材索引（index.sqlite）ビルド CLI

使い方（apps/demo-api から）:

    OPENAI_API_KEY=sk-... uv run python scripts/build_index.py \\
        --materials-dir data/materials --output data/index.sqlite

教材ディレクトリの形式は apps/demo-api/README.md を参照。
"""

import argparse
import asyncio
import os
import sys
from pathlib import Path

# scripts/ から直接実行できるよう、apps/demo-api をパスに追加する
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from openai import AsyncOpenAI  # noqa: E402

from src.infrastructure.embeddings import OpenAIEmbedder  # noqa: E402
from src.infrastructure.index_builder import ManifestError, build_index  # noqa: E402
from src.infrastructure.index_db import EMBEDDING_DIMENSIONS, EMBEDDING_MODEL  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="教材ディレクトリから index.sqlite を生成する")
    parser.add_argument(
        "--materials-dir",
        type=Path,
        required=True,
        help="manifest.json と教材ファイル（.txt / .md）を含むディレクトリ",
    )
    parser.add_argument(
        "--output",
        type=Path,
        required=True,
        help="生成する index.sqlite のパス",
    )
    args = parser.parse_args()

    api_key = os.environ.get("OPENAI_API_KEY", "")
    if not api_key:
        print(
            "エラー: OPENAI_API_KEY が未設定です。\n"
            "チャンク埋め込みの生成（text-embedding-3-large）に OpenAI 鍵が必要です。\n"
            "例: OPENAI_API_KEY=sk-... uv run python scripts/build_index.py ...",
            file=sys.stderr,
        )
        return 1

    embedder = OpenAIEmbedder(AsyncOpenAI(api_key=api_key))
    try:
        summary = asyncio.run(
            build_index(
                args.materials_dir,
                args.output,
                embedder,
                embedding_model=EMBEDDING_MODEL,
                embedding_dimensions=EMBEDDING_DIMENSIONS,
            )
        )
    except ManifestError as e:
        print(f"エラー: {e}", file=sys.stderr)
        return 1

    print(
        f"索引を生成しました: {args.output}\n"
        f"  materials: {summary['materials']}\n"
        f"  blocks:    {summary['blocks']}\n"
        f"  chunks:    {summary['chunks']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
