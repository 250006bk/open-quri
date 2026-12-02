"""コマンド

quri-desktop-backend serve    デスクトップアプリのメインプロセスと標準入出力でやり取りする（メインプロセスが起動する）
quri-desktop-backend login    ChatGPT にサインインし、プランの利用を許可してもらう（アプリを起動せずに試すとき）
"""

import argparse
import asyncio
import webbrowser

from quri_desktop_backend.credentials import default_data_dir
from quri_desktop_backend.engine import create_login_flow, credential_store
from quri_desktop_backend.server import serve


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
    await asyncio.to_thread(store.write, credentials)
    granted = "許可" if credentials.plan_usage_granted else "未許可"
    print(f"サインインしました。プランの利用: {granted}")
    print(f"保存先: {default_data_dir()}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="quri-desktop-backend")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("serve")
    sub.add_parser("login")
    args = parser.parse_args()
    match args.command:
        case "serve":
            asyncio.run(serve())
        case "login":
            asyncio.run(_login())


if __name__ == "__main__":
    main()
