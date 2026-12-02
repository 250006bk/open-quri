"""ツールが数えるスライドの番号が、描画（marp-core）の枚数と合うことを、無作為な原稿で確かめる"""

import json
from pathlib import Path

from quri_desktop_backend.slides.deck_text import split_slides

# 正解の枚数は、scripts/generate_marp_slide_counts.py が marp-core で数えて書いたもの
CASES = json.loads(
    (Path(__file__).parent / "fixtures" / "marp_slide_counts.json").read_text(encoding="utf-8")
)


def test_無作為な原稿でも_スライドの枚数が描画と合う() -> None:
    mismatches = [
        (case["markdown"], len(split_slides(case["markdown"])[1]), case["slides"])
        for case in CASES
        if len(split_slides(case["markdown"])[1]) != case["slides"]
    ]

    assert len(CASES) >= 1000
    assert mismatches[:5] == [], f"{len(mismatches)} 件ずれている"
