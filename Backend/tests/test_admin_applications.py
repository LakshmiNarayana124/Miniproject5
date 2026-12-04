import asyncio
import sys

from pathlib import Path

import pytest
from fastapi import HTTPException

BACKEND_DIR = str(Path(__file__).resolve().parents[1])
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import database
import auth


ADMIN = {"id": 900, "username": "review_admin", "role": "ADMIN"}
TOKEN = "T" * 150


@pytest.fixture
def isolated_db(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "_USE_POSTGRES", False)
    monkeypatch.setattr(database, "DATABASE_PATH", str(tmp_path / "admin_test.db"))
    database.initialize_database()
    return database


@pytest.fixture
def auth_stubs(monkeypatch):
    payload = {
        "user_id": "firebase-test-uid",
        "sub": "firebase-test-uid",
        "firebase": {"sign_in_provider": "google.com"},
        "email_verified": True,
        "email": "applicant@example.com",
    }

    monkeypatch.setattr(auth, "_verify_firebase_token", lambda token: dict(payload))
    monkeypatch.setattr(auth, "_enforce_rate_limit", lambda *args, **kwargs: "test-key")
    monkeypatch.setattr(auth, "_clear_failures", lambda *args, **kwargs: None)

    return payload


def call(coro):
    return asyncio.run(coro)


def submit(uid="firebase-test-uid", username="applicant1", full_name="Applicant One"):
    request = auth.AdminAccountApplicationRequest(
        id_token=TOKEN,
        username=username,
        full_name=full_name,
    )
    return call(auth.submit_admin_application(request, None))


def application_rows(db):
    conn = db.get_connection()
    try:
        return db._fetchall(
            conn,
            "SELECT * FROM admin_account_applications ORDER BY id",
        )
    finally:
        conn.close()


def audit_rows(db):
    conn = db.get_connection()
    try:
        return db._fetchall(conn, "SELECT * FROM audit_entries ORDER BY id")
    finally:
        conn.close()


def test_submission_creates_pending_application_and_audit(
    isolated_db, auth_stubs
):
    result = submit()

    assert result["submitted"] is True
    assert result["status"] == "PENDING"

    rows = application_rows(isolated_db)
    assert len(rows) == 1
    assert rows[0]["firebase_uid"] == "firebase-test-uid"
    assert rows[0]["username"] == "applicant1"
    assert rows[0]["status"] == "PENDING"

    entries = audit_rows(isolated_db)
    assert any(e["category"] == "ADMIN_APPLICATION_SUBMITTED" for e in entries)


def test_duplicate_application_for_same_uid_is_rejected(
    isolated_db, auth_stubs
):
    submit()

    with pytest.raises(HTTPException) as exc:
        submit(username="applicant2")

    assert exc.value.status_code == 409
    assert len(application_rows(isolated_db)) == 1


def test_unverified_google_identity_is_rejected(
    isolated_db, auth_stubs
):
    auth_stubs["email_verified"] = False

    with pytest.raises(HTTPException) as exc:
        submit()

    assert exc.value.status_code == 403
    assert application_rows(isolated_db) == []


def test_unsupported_firebase_provider_is_rejected(
    isolated_db, auth_stubs
):
    auth_stubs["firebase"]["sign_in_provider"] = "password"

    with pytest.raises(HTTPException) as exc:
        submit()

    assert exc.value.status_code == 403
    assert application_rows(isolated_db) == []


def test_pending_list_contains_only_pending_applications(
    isolated_db, auth_stubs
):
    submit()

    result = call(auth.list_admin_applications(current_user=ADMIN))

    assert len(result["applications"]) == 1
    assert result["applications"][0]["username"] == "applicant1"


def test_approval_creates_admin_and_links_identity(
    isolated_db, auth_stubs
):
    submit()

    result = call(
        auth.approve_admin_application(
            application_id=1,
            current_user=ADMIN,
        )
    )

    assert result["approved"] is True

    conn = isolated_db.get_connection()
    try:
        user = isolated_db._fetchone(
            conn,
            "SELECT * FROM users WHERE username = %s",
            ("applicant1",),
        )
        identity = isolated_db._fetchone(
            conn,
            "SELECT * FROM firebase_identities WHERE firebase_uid = %s",
            ("firebase-test-uid",),
        )
        application = isolated_db._fetchone(
            conn,
            "SELECT * FROM admin_account_applications WHERE id = %s",
            (1,),
        )

        assert user is not None
        assert user["role"] == "ADMIN"
        assert identity is not None
        assert identity["user_id"] == user["id"]
        assert application["status"] == "APPROVED"
        assert application["reviewed_by"] == "review_admin"
    finally:
        conn.close()

    entries = audit_rows(isolated_db)
    assert any(e["category"] == "ADMIN_APPLICATION_APPROVED" for e in entries)


def test_approved_application_cannot_be_approved_twice(
    isolated_db, auth_stubs
):
    submit()

    call(auth.approve_admin_application(1, current_user=ADMIN))

    with pytest.raises(HTTPException) as exc:
        call(auth.approve_admin_application(1, current_user=ADMIN))

    assert exc.value.status_code == 409

    conn = isolated_db.get_connection()
    try:
        users = isolated_db._fetchall(
            conn,
            "SELECT * FROM users WHERE username = %s",
            ("applicant1",),
        )
        identities = isolated_db._fetchall(
            conn,
            "SELECT * FROM firebase_identities WHERE firebase_uid = %s",
            ("firebase-test-uid",),
        )
        assert len(users) == 1
        assert len(identities) == 1
    finally:
        conn.close()


def test_rejection_records_reason_and_audit(
    isolated_db, auth_stubs
):
    submit()

    request = auth.AdminApplicationRejectRequest(
        reason="Insufficient verification."
    )

    result = call(
        auth.reject_admin_application(
            application_id=1,
            request=request,
            current_user=ADMIN,
        )
    )

    assert result["rejected"] is True

    rows = application_rows(isolated_db)
    assert rows[0]["status"] == "REJECTED"
    assert rows[0]["review_reason"] == "Insufficient verification."
    assert rows[0]["reviewed_by"] == "review_admin"

    entries = audit_rows(isolated_db)
    assert any(e["category"] == "ADMIN_APPLICATION_REJECTED" for e in entries)


def test_rejected_application_cannot_be_approved(
    isolated_db, auth_stubs
):
    submit()

    call(
        auth.reject_admin_application(
            1,
            auth.AdminApplicationRejectRequest(reason="Rejected."),
            current_user=ADMIN,
        )
    )

    with pytest.raises(HTTPException) as exc:
        call(auth.approve_admin_application(1, current_user=ADMIN))

    assert exc.value.status_code == 409

    conn = isolated_db.get_connection()
    try:
        users = isolated_db._fetchall(
            conn,
            "SELECT * FROM users WHERE username = %s",
            ("applicant1",),
        )
        identities = isolated_db._fetchall(
            conn,
            "SELECT * FROM firebase_identities WHERE firebase_uid = %s",
            ("firebase-test-uid",),
        )
        assert users == []
        assert identities == []
    finally:
        conn.close()


def test_rejected_application_cannot_be_rejected_twice(
    isolated_db, auth_stubs
):
    submit()

    call(
        auth.reject_admin_application(
            1,
            auth.AdminApplicationRejectRequest(reason="Rejected."),
            current_user=ADMIN,
        )
    )

    with pytest.raises(HTTPException) as exc:
        call(
            auth.reject_admin_application(
                1,
                auth.AdminApplicationRejectRequest(reason="Second attempt."),
                current_user=ADMIN,
            )
        )

    assert exc.value.status_code == 409


def test_submission_username_conflict(
    isolated_db, auth_stubs
):
    database.create_user(
        "applicant1",
        "Existing User",
        auth.hash_password("StrongPassword123!"),
        "OPERATOR",
    )

    with pytest.raises(HTTPException) as exc:
        submit()

    assert exc.value.status_code == 409
    assert application_rows(isolated_db) == []

@pytest.mark.parametrize("reason", [None, "", "   ", "\t  "])
def test_rejection_requires_nonblank_reason(
    isolated_db, auth_stubs, reason
):
    submit()

    request = auth.AdminApplicationRejectRequest(reason=reason)

    with pytest.raises(HTTPException) as exc:
        call(
            auth.reject_admin_application(
                application_id=1,
                request=request,
                current_user=ADMIN,
            )
        )

    assert exc.value.status_code == 422
    rows = application_rows(isolated_db)
    assert rows[0]["status"] == "PENDING"
    assert rows[0]["review_reason"] is None