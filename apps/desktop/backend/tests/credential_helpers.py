"""ChatGPT を呼ばないテストで渡す、資格情報の置き場所"""

from quri_desktop_backend.credentials import ChatGPTCredentialStore


def empty_credentials() -> ChatGPTCredentialStore:
    """接続していないときと同じく、何も持っていない"""

    async def read() -> None:
        return None

    return ChatGPTCredentialStore(read=read, write=lambda _value: None)
