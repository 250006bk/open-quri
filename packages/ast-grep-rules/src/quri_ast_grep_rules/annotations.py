"""違反を GitHub Actions の annotation の形で書く"""

from quri_ast_grep_rules.findings import Finding


def format_annotation(finding: Finding) -> str:
    properties = ",".join(
        [
            f"file={_escape_property(finding.path)}",
            f"line={finding.lines.start}",
            f"endLine={finding.lines.end}",
            f"title={_escape_property(finding.rule_id)}",
        ]
    )
    return f"::error {properties}::{_escape_data(finding.message)}"


def _escape_data(value: str) -> str:
    return value.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def _escape_property(value: str) -> str:
    return _escape_data(value).replace(":", "%3A").replace(",", "%2C")
