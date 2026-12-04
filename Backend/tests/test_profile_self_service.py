import asyncio
import sys
from pathlib import Path

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

BACKEND_DIR = str(Path(__file__).resolve().parents[1])
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import auth
import database


@pytest.fixture
def isolated_db(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "_USE_POSTGRES", False)
    monkeypatch.setattr(
        database,
        "DATABASE_PATH",
        str(tmp_path / "profile_test.db"),
    )
    database.initialize_database()
    return database


def create_user(username="profile_user"):
    database.create_user(
        username,
        "Original Name",
        auth.hash_password("StrongPassword123!"),
        "OPERATOR",
    )

    conn = database.get_connection()
    try:
        row = conn.execute(
            "SELECT id FROM users WHERE username = ?",
            (username,),
        ).fetchone()
        return row["id"]
    finally:
        conn.close()


def call(coro):
    return asyncio.run(coro)


def test_user_can_update_own_full_name(isolated_db, monkeypatch):
    user_id = create_user()
    monkeypatch.setattr(auth, "_audit_event", lambda *args, **kwargs: None)

    result = call(
        auth.update_my_profile(
            auth.ProfileUpdateRequest(full_name="  Updated Name  "),
            current_user={"id": user_id},
        )
    )

    assert result == {
        "success": True,
        "full_name": "Updated Name",
    }
    assert isolated_db.get_user_by_id(user_id)["full_name"] == "Updated Name"


@pytest.mark.parametrize("name", ["", "A", "X" * 101])
def test_pydantic_rejects_invalid_name_lengths(isolated_db, name):
    with pytest.raises(ValidationError):
        auth.ProfileUpdateRequest(full_name=name)


def test_whitespace_only_name_is_rejected(isolated_db):
    user_id = create_user()

    with pytest.raises(HTTPException) as exc:
        call(
            auth.update_my_profile(
                auth.ProfileUpdateRequest(full_name="   "),
                current_user={"id": user_id},
            )
        )

    assert exc.value.status_code == 400


def test_profile_update_changes_only_authenticated_account(
    isolated_db,
    monkeypatch,
):
    first_id = create_user("first_user")
    second_id = create_user("second_user")
    monkeypatch.setattr(auth, "_audit_event", lambda *args, **kwargs: None)

    call(
        auth.update_my_profile(
            auth.ProfileUpdateRequest(full_name="First Updated"),
            current_user={"id": first_id},
        )
    )

    assert isolated_db.get_user_by_id(first_id)["full_name"] == "First Updated"
    assert isolated_db.get_user_by_id(second_id)["full_name"] == "Original Name"


def test_audit_failure_does_not_undo_profile_update(
    isolated_db,
    monkeypatch,
):
    user_id = create_user()

    def fail_audit(*args, **kwargs):
        raise RuntimeError("audit unavailable")

    monkeypatch.setattr(auth, "_audit_event", fail_audit)

    result = call(
        auth.update_my_profile(
            auth.ProfileUpdateRequest(full_name="Saved Despite Audit"),
            current_user={"id": user_id},
        )
    )

    assert result["success"] is True
    assert isolated_db.get_user_by_id(user_id)["full_name"] == "Saved Despite Audit"