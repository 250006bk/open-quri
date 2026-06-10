"""UserId 値オブジェクトの単体テスト"""

import pytest

from quri_primitives.user_id import UserId


def test_有効な値でUserId生成できる() -> None:
    uid = UserId(value="auth0|abc123")
    assert uid.value == "auth0|abc123"


def test_空文字はValueError() -> None:
    with pytest.raises(ValueError, match="UserId cannot be empty"):
        UserId(value="")


def test_空白のみはValueError() -> None:
    with pytest.raises(ValueError, match="UserId cannot be empty"):
        UserId(value="   ")


def test_frozenであること() -> None:
    uid = UserId(value="auth0|abc123")
    with pytest.raises(AttributeError):
        uid.value = "other"  # type: ignore[misc]


def test_同値のUserIdは等値() -> None:
    uid1 = UserId(value="auth0|abc123")
    uid2 = UserId(value="auth0|abc123")
    assert uid1 == uid2


def test_異なる値のUserIdは非等値() -> None:
    uid1 = UserId(value="auth0|abc123")
    uid2 = UserId(value="auth0|xyz999")
    assert uid1 != uid2
