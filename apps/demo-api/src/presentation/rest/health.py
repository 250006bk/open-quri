"""ヘルスチェック API ルート"""

from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check() -> dict[str, str]:
    """サービスの稼働状態を確認する"""
    return {"status": "healthy", "service": "quri-demo-api"}
