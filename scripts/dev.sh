#!/usr/bin/env bash
# pnpm dev のエントリポイント。
#
# agent の前提（uv / OPENAI_API_KEY / ANSWER_AGENT_MODEL_NAME / 教材索引）が
# 揃っていれば agent + learning-app を同時起動し、揃っていなければ案内を表示して
# MSW モックモード（Phase 1 と同じ）で learning-app のみを起動する。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AGENT_DIR="$ROOT/apps/agent"
AGENT_PORT="${AGENT_PORT:-8001}"
INDEX_DB_PATH="${INDEX_DB_PATH:-$AGENT_DIR/data/index.sqlite}"

# apps/agent/.env があれば参照する（環境変数が優先）
env_file_has() {
  local key="$1"
  [ -f "$AGENT_DIR/.env" ] && grep -Eq "^${key}=." "$AGENT_DIR/.env"
}

missing=()

if ! command -v uv >/dev/null 2>&1; then
  missing+=("uv がインストールされていません（https://docs.astral.sh/uv/ 参照）")
fi
if [ -z "${OPENAI_API_KEY:-}" ] && ! env_file_has OPENAI_API_KEY; then
  missing+=("OPENAI_API_KEY が未設定です（環境変数または apps/agent/.env に設定）")
fi
if [ -z "${ANSWER_AGENT_MODEL_NAME:-}" ] && ! env_file_has ANSWER_AGENT_MODEL_NAME; then
  missing+=("ANSWER_AGENT_MODEL_NAME が未設定です（環境変数または apps/agent/.env に設定。例: gpt-5.4）")
fi
if [ ! -f "$INDEX_DB_PATH" ]; then
  missing+=("教材索引が見つかりません: $INDEX_DB_PATH（apps/agent/README.md の手順で生成）")
fi

if [ ${#missing[@]} -gt 0 ]; then
  echo "──────────────────────────────────────────────────────────"
  echo "agent の前提が揃っていないため、MSW モックモードで起動します。"
  echo "RAG agent つきで起動するには以下を解消してください:"
  for m in "${missing[@]}"; do
    echo "  - $m"
  done
  echo "──────────────────────────────────────────────────────────"
  exec pnpm --filter learning-app dev
fi

echo "agent (http://localhost:$AGENT_PORT) と learning-app を起動します..."

cleanup() {
  if [ -n "${AGENT_PID:-}" ] && kill -0 "$AGENT_PID" 2>/dev/null; then
    kill "$AGENT_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

(
  cd "$AGENT_DIR"
  INDEX_DB_PATH="$INDEX_DB_PATH" exec uv run uvicorn "src.main:create_app" --factory --port "$AGENT_PORT"
) &
AGENT_PID=$!

# learning-app をローカル agent モードで起動
# 注意: apps/learning-app/.env.local に VITE_AUTH0_* が設定されていると
# Auth0 モードになるため、ローカル agent モードでは空にしておくこと。
VITE_API_BASE_URL="http://localhost:$AGENT_PORT" pnpm --filter learning-app dev
