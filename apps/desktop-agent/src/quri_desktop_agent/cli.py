"""検証用のコマンド

quri-desktop-agent login           ChatGPT にサインインし、プランの利用を許可してもらう
quri-desktop-agent ask "質問"       chat-core のエージェントで回答する（教材検索は StubRetriever）
quri-desktop-agent serve           デスクトップアプリの外殻と標準入出力でやり取りする
"""

import argparse
import asyncio
import sys
import time
import webbrowser

from quri_chat_core.application.chat_engine_event import (
    TextDelta,
    TokenUsage,
    ToolCallStarted,
    ToolOutputAvailable,
)
from quri_chat_core.domain.value_objects.source_document import SourceDocument

from quri_desktop_agent.credentials import default_data_dir
from quri_desktop_agent.engine import (
    STUB_SCOPE,
    create_engine,
    create_login_flow,
    credential_store,
    model_name,
)
from quri_desktop_agent.server import serve


async def _login() -> None:
    store = credential_store()
    flow = create_login_flow(store)
    url = flow.authorization_url()
    print(
        "ブラウザで ChatGPT のサインイン画面を開きます。開かない場合は次の URL を開いてください。"
    )
    print(url)
    webbrowser.open(url)
    credentials = await flow.exchange_code_from_callback()
    store.write(credentials)
    print(
        f"サインインしました。プランの利用: {'許可' if credentials.plan_usage_granted else '未許可'}"
    )
    print(f"保存先: {default_data_dir()}")


async def _ask(question: str) -> None:
    store = credential_store()
    if not store.exists():
        sys.exit("先に login を実行してください。")
    engine = create_engine(store)
    started = time.monotonic()
    first_text_at: float | None = None
    async for event in engine.stream_response(question, history=(), resolved_scope=STUB_SCOPE):
        match event:
            case TextDelta():
                if first_text_at is None:
                    first_text_at = time.monotonic()
                print(event.content, end="", flush=True)
            case ToolCallStarted():
                print(f"\n[道具の呼び出し] {event.tool_name}", flush=True)
            case ToolOutputAvailable():
                print("[道具の結果を受け取りました]", flush=True)
            case SourceDocument():
                print(f"\n[出典] {event.title} p.{event.page_number}")
            case TokenUsage():
                print(f"\n[トークン] 入力 {event.input_tokens} / 出力 {event.output_tokens}")
    elapsed = time.monotonic() - started
    first = f"{first_text_at - started:.1f}s" if first_text_at else "なし"
    print(f"[時間] 最初の文字まで {first} / 全体 {elapsed:.1f}s（モデル {model_name()}）")


def main() -> None:
    parser = argparse.ArgumentParser(prog="quri-desktop-agent")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("login")
    ask = sub.add_parser("ask")
    ask.add_argument("question")
    sub.add_parser("serve")
    args = parser.parse_args()
    match args.command:
        case "login":
            asyncio.run(_login())
        case "ask":
            asyncio.run(_ask(args.question))
        case "serve":
            asyncio.run(serve())


if __name__ == "__main__":
    main()
