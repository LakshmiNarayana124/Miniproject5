import asyncio
import sys
from pathlib import Path

import pytest
from fastapi import HTTPException

BACKEND_DIR = str(Path(__file__).resolve().parents[1])
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import auth
import database


@pytest.fixture
def isolated_db(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "_USE_POSTGRES", False)
    monkeypatch.setattr(database, "DATABASE_PATH", str(tmp_path / "admin_protection.db"))
    database.initialize_database()
    return database


def create_account(role, username):
    database.create_user(
        username,
        username.title(),
        auth.hash_password("StrongPassword123!"),
        role,
    )
    conn = database.get_connection()
    try:
        row = conn.execute(
            "SELECT id FROM users WHERE username = ?", (username,)
        ).fetchone()
        return row["id"]
    finally:
        conn.close()


def call(coro):
    return asyncio.run(coro)


def test_admin_status_cannot_be_changed(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")

    with pytest.raises(ValueError, match="Administrator accounts"):
        auth._change_user_status(admin_id, False, admin_id)


def test_admin_role_cannot_be_changed(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")

    with pytest.raises(ValueError, match="Administrator accounts"):
        auth._change_user_role(admin_id, "OPERATOR", admin_id)


def test_admin_cannot_promote_through_generic_role_change(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")
    operator_id = create_account("OPERATOR", "operator_one")

    with pytest.raises(ValueError, match="approved promotion request"):
        auth._change_user_role(operator_id, "ADMIN", admin_id)


def test_admin_cannot_change_another_admin_permissions(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")
    other_admin_id = create_account("ADMIN", "admin_two")

    request = auth.UserPermissionRequest(is_granted=True)

    with pytest.raises(HTTPException) as exc:
        call(auth.update_user_permission(
            other_admin_id, "users.manage", request,
            current_admin={"id": admin_id, "username": "admin_one", "role": "ADMIN"},
        ))

    assert exc.value.status_code == 403


def test_admin_cannot_reset_another_admin_permissions(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")
    other_admin_id = create_account("ADMIN", "admin_two")

    with pytest.raises(HTTPException) as exc:
        call(auth.reset_user_permission(
            other_admin_id, "users.manage",
            current_admin={"id": admin_id, "username": "admin_one", "role": "ADMIN"},
        ))

    assert exc.value.status_code == 403


def test_admin_can_inspect_own_permissions(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")

    result = call(auth.get_user_permissions(
        admin_id,
        current_admin={"id": admin_id, "username": "admin_one", "role": "ADMIN"},
    ))

    assert result["success"] is True
    assert result["role"] == "ADMIN"


def test_admin_cannot_inspect_another_admin_permissions(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")
    other_admin_id = create_account("ADMIN", "admin_two")

    with pytest.raises(HTTPException) as exc:
        call(auth.get_user_permissions(
            other_admin_id,
            current_admin={"id": admin_id, "username": "admin_one", "role": "ADMIN"},
        ))

    assert exc.value.status_code == 403


def test_deleted_admin_cannot_create_recovery_request(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")

    conn = database.get_connection()
    try:
        conn.execute(
            "UPDATE users SET is_deleted = 1 WHERE id = ?", (admin_id,)
        )
        conn.commit()
    finally:
        conn.close()

    assert auth._create_recovery_request("admin_one", "Test recovery") is False


def test_recovery_listing_excludes_admin_accounts(isolated_db):
    admin_id = create_account("ADMIN", "admin_one")
    operator_id = create_account("OPERATOR", "operator_one")

    conn = database.get_connection()
    try:
        conn.execute(
            "INSERT INTO account_recovery_requests "
            "(user_id, recovery_reason, requested_at) VALUES (?, ?, ?)",
            (admin_id, "Admin test", auth._now()),
        )
        conn.execute(
            "UPDATE users SET is_deleted = 1 WHERE id = ?", (operator_id,)
        )
        conn.commit()
    finally:
        conn.close()

    auth._create_recovery_request("operator_one", "Operator recovery")

    requests = auth._get_recovery_requests("ALL")
    assert requests
    assert all(item["role"] != "ADMIN" for item in requests)
