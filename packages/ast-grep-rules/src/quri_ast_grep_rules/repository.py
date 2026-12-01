"""リポジトリの中のファイルを探して読む。コマンドに渡されたパスで、リポジトリの外のファイルを読ませない"""

import os
import subprocess
from pathlib import Path

# argparse が引数の誤りで終わるときと同じ値
USAGE_ERROR = 2


def root() -> Path:
    return Path(_git("rev-parse", "--show-toplevel").strip()).resolve()


def is_named_file_in(path: Path, name: str, repository: Path) -> bool:
    resolved = path.resolve()
    return resolved.name == name and resolved.is_relative_to(repository)


def tracked_files(name: str, repository: Path) -> list[Path]:
    """追跡している name のファイルを返す。annotation のパスをルートからの相対にするため、ルートに移って探す"""
    os.chdir(repository)
    names = _git("ls-files", "-z", "--", f":(glob)**/{name}").split("\0")
    return [Path(entry) for entry in names if entry]


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout
