"""無作為な原稿と marp-core で描いた枚数の組を tests/fixtures に書く（marp-core を上げたら uv run python scripts/generate_marp_slide_counts.py で作り直す。Node と learning-app の依存が要る）"""

import json
import random
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parent / "tests" / "fixtures" / "marp_slide_counts.json"
FRONT = "---\nmarp: true\ntheme: meridian\n---\n\n"
# 区切りの数え方に関わる行（段落・見出し・リスト・引用・表・HTML のコメント・字下げ・フェンス・数式・区切り）。引用とリストの項目の行で始まる数式（「> $$」「- $$」）は描画と合わせていないので入れない
PIECES = [
    "本文",
    "$$",
    "x^2 $$",
    "$$ x $$",
    "**太字**",
    "## 見出し",
    "- 項目",
    "1. 番号",
    "> 引用",
    "<!-- _class: dense -->",
    "    字下げ",
    "  二字下げ",
    "| a | b |",
    "|---|---|",
    "```",
    "~~~",
    "---",
    "",
]
COUNT = 2000
SEED = 20261130


def markdowns() -> list[str]:
    rng = random.Random(SEED)
    return [
        FRONT + "\n".join(rng.choice(PIECES) for _ in range(rng.randint(1, 12))) + "\n"
        for _ in range(COUNT)
    ]


def main() -> None:
    docs = markdowns()
    counts = json.loads(
        subprocess.run(
            ["node", str(HERE / "count_marp_slides.mjs")],
            input=json.dumps(docs),
            capture_output=True,
            text=True,
            check=True,
        ).stdout
    )
    cases = [{"markdown": d, "slides": c} for d, c in zip(docs, counts, strict=True)]
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(cases, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
