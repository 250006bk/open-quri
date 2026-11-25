"""このパッケージの ast-grep のルールでの走査"""

import json
import subprocess
from pathlib import Path

from quri_ast_grep_rules.findings import Finding, LineRange

# uv の editable install で src を直接読むので、ソースの位置からパッケージの根を辿れる
SGCONFIG = Path(__file__).resolve().parents[2] / "sgconfig.yml"
# ast-grep は error の違反が見つかると 1 で終わる。それ以外の 0 でない値は走査の失敗
FOUND_ERRORS = 1


def scan(paths: list[str]) -> list[Finding]:
    if not paths:
        return []
    result = subprocess.run(
        ["ast-grep", "scan", "--config", str(SGCONFIG), "--json=stream", "--", *paths],
        capture_output=True,
        text=True,
    )
    if result.returncode not in (0, FOUND_ERRORS):
        raise subprocess.CalledProcessError(
            result.returncode, result.args, result.stdout, result.stderr
        )
    return [_to_finding(json.loads(line)) for line in result.stdout.splitlines()]


def _to_finding(match: dict) -> Finding:
    span = match["range"]
    return Finding(
        path=match["file"],
        lines=LineRange(span["start"]["line"] + 1, span["end"]["line"] + 1),
        rule_id=match["ruleId"],
        message=match["message"],
    )
