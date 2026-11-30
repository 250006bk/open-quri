#!/usr/bin/env bash
# 配布用のアプリに同梱する Python を build/python に作る。
#
# 単体で動く Python（python-build-standalone。uv が取得する）に、バックエンドのロックファイルどおりの
# 依存と、open-quri のパッケージ・バックエンドを入れる。リポジトリの外の Python には頼らない。
# アプリには使わないもの（tkinter、標準ライブラリのテスト、pip など）は削る。
set -euo pipefail

DESKTOP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_DIR="$(cd "$DESKTOP_DIR/../.." && pwd)"
BACKEND_DIR="$DESKTOP_DIR/backend"
BUILD_DIR="$DESKTOP_DIR/build"
PYTHON_DIR="$BUILD_DIR/python"
PYTHON_VERSION="$(cat "$BACKEND_DIR/.python-version")"

rm -rf "$PYTHON_DIR" "$BUILD_DIR/python-runtime"
mkdir -p "$BUILD_DIR"

# 単体で動く Python を取得し、作業用の場所から同梱する場所へ写す
# --no-bin: 利用者の ~/.local/bin に python のコマンドを作らない
UV_PYTHON_INSTALL_DIR="$BUILD_DIR/python-runtime" uv python install --no-bin "$PYTHON_VERSION"
cp -R "$(find "$BUILD_DIR/python-runtime" -maxdepth 1 -type d -name "cpython-$PYTHON_VERSION-*" | head -1)" "$PYTHON_DIR"
rm -rf "$BUILD_DIR/python-runtime"
PYTHON="$PYTHON_DIR/bin/python3"

# 外部の依存はロックファイルどおりに入れる（リポジトリの中のパッケージは後で入れる）
REQUIREMENTS="$BUILD_DIR/requirements.txt"
(cd "$BACKEND_DIR" && uv export --frozen --no-dev --no-hashes --no-emit-workspace --quiet) \
  | grep -v -E '^(\.\./|\./|-e )' >"$REQUIREMENTS"
uv pip install --python "$PYTHON" --break-system-packages --quiet -r "$REQUIREMENTS"

# open-quri のパッケージとバックエンド（依存は上で入れたものを使う）
uv pip install --python "$PYTHON" --break-system-packages --quiet --no-deps \
  "$REPO_DIR/packages/primitives" \
  "$REPO_DIR/packages/chat-core" \
  "$REPO_DIR/packages/chat-presentation-adapters" \
  "$REPO_DIR/packages/contracts" \
  "$BACKEND_DIR"
rm -f "$REQUIREMENTS"

# アプリには使わないものを削る
LIB="$PYTHON_DIR/lib/python${PYTHON_VERSION%.*}"
rm -rf "$LIB"/{test,idlelib,tkinter,turtledemo,ensurepip} "$LIB"/site-packages/pip "$LIB"/site-packages/pip-*
rm -rf "$PYTHON_DIR"/lib/{tcl,tk,itcl,thread}* "$PYTHON_DIR/include" "$PYTHON_DIR/share"
find "$PYTHON_DIR" -name "__pycache__" -prune -exec rm -rf {} +

# 同梱物だけで読み込めるか確かめる（demo-api はアプリが同梱する場所を環境変数で渡す）
QURI_DESKTOP_DEMO_API_DIR="$REPO_DIR/apps/demo-api" QURI_DESKTOP_FIGURE_CONTRACT_DIR="$REPO_DIR/packages/contracts/figure" "$PYTHON" -I -B -c "import quri_desktop_backend.server" && echo "build/python を作りました（$(du -sh "$PYTHON_DIR" | cut -f1)）"
