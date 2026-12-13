"""Regression tests for Industry Network moderation and Community-only sanctions."""
import os
import tempfile
import pytest
import database
from industry_network_api import (
    TopicCreate, ReplyCreate, ReportCreate, ReportStatusUpdate, ModerationUpdate,
    OrganizationVerificationUpdate, SanctionCreate, initialize_industry_network,
    create_topic, list_topics, create_reply, report_topic, report_reply,
    list_moderation_reports, update_report_status, update_organization_verification,
    moderate_topic, moderate_reply, list_pending_content, create_community_sanction,
    revoke_community_sanction, _community_user,
)
from fastapi import HTTPException


@pytest.fixture
def isolated_network_database():
    with tempfile.TemporaryDirectory() as temp:
        original_path = database.DATABASE_PATH
        original_legacy = getattr(database, "_DB_PATH", None)
        database.DATABASE_PATH = database.Path(os.path.join(temp, "industry-network.db"))
        if original_legacy is not None:
            database._DB_PATH = str(database.DATABASE_PATH)
        database.initialize_database()
        initialize_industry_network()
        try:
            yield
        finally:
            database.DATABASE_PATH = original_path
            if original_legacy is not None:
                database._DB_PATH = original_legacy


MEMBER = {"id": 7, "username": "engineer7", "full_name": "Engineer Seven", "role": "OPERATOR"}
ADMIN = {"id": 1, "username": "admin", "full_name": "Admin", "role": "ADMIN"}


def _topic():
    return TopicCreate(title="Vibration trend investigation", category="Reliability & maintenance",
        body="What is a good method to separate load variation from bearing degradation?",
        organization_claim="Example Plant")


def test_topic_reply_reports_and_moderation_workflow(isolated_network_database):
    created = create_topic(_topic(), current_user=MEMBER)
    topic_id = created["id"]
    assert created["status"] == "PUBLISHED"
    visible_topics = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    assert len(visible_topics) == 1
    assert len(list_pending_content(current_user=ADMIN)["topics"]) == 0

    create_reply(topic_id, ReplyCreate(body="Compare against a stable operating-speed baseline."), current_user=MEMBER)
    visible_topics = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    assert len(visible_topics[0]["replies"]) == 1
    reply_id = visible_topics[0]["replies"][0]["id"]
    assert len(list_pending_content(current_user=ADMIN)["replies"]) == 0
    report_topic(topic_id, ReportCreate(reason="Please review this technical claim."), current_user=MEMBER)
    report_reply(topic_id, reply_id, ReportCreate(reason="Please review this reply."), current_user=MEMBER)
    reports = list_moderation_reports(current_user=ADMIN)["reports"]
    assert len(reports) == 2
    assert {r["target_type"] for r in reports} == {"TOPIC", "REPLY"}
    update_report_status(reports[0]["id"], ReportStatusUpdate(status="REVIEWED"), current_user=ADMIN)
    verification = update_organization_verification(topic_id,
        OrganizationVerificationUpdate(status="VERIFIED", evidence_url="https://example.org/company"),
        current_user=ADMIN)
    assert verification["organization_status"] == "VERIFIED_BY_ADMIN"
    with pytest.raises(Exception):
        update_organization_verification(topic_id,
            OrganizationVerificationUpdate(status="VERIFIED", evidence_url="http://untrusted.example"),
            current_user=ADMIN)
    assert len(list_topics(category=None, limit=30, current_user=MEMBER)["topics"][0]["replies"]) == 1
    moderate_topic(topic_id, ModerationUpdate(status="HIDDEN"), current_user=ADMIN)
    assert list_topics(category=None, limit=30, current_user=MEMBER)["topics"] == []


def test_community_suspension_does_not_change_global_user_status(isolated_network_database):
    conn = database.get_connection()
    try:
        database._exec(conn, "INSERT INTO users (id,username,full_name,password_hash,role,is_active,created_at,is_deleted) VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                       (7, "engineer7", "Engineer Seven", "test-hash", "OPERATOR", 1, "2026-12-13T00:00:00+00:00", 0))
        conn.commit()
    finally:
        conn.close()
    created = create_community_sanction(7,
        SanctionCreate(action="SUSPEND", reason="Repeated abusive conduct.", duration_hours=24),
        current_user=ADMIN)
    assert created["action"] == "SUSPEND"
    with pytest.raises(HTTPException) as exc:
        _community_user(current_user=MEMBER)
    assert exc.value.status_code == 403
    conn = database.get_connection()
    try:
        row = database._fetchone(conn, "SELECT is_active FROM users WHERE id=%s", (7,))
        assert row["is_active"] == 1
    finally:
        conn.close()
    revoke_community_sanction(created["id"], current_user=ADMIN)
    assert _community_user(current_user=MEMBER)["id"] == 7


def test_ban_is_permanent_and_admin_is_not_blocked(isolated_network_database):
    conn = database.get_connection()
    try:
        database._exec(conn, "INSERT INTO users (id,username,full_name,password_hash,role,is_active,created_at,is_deleted) VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                       (7, "engineer7", "Engineer Seven", "test-hash", "OPERATOR", 1, "2026-12-13T00:00:00+00:00", 0))
        conn.commit()
    finally:
        conn.close()

    create_community_sanction(
        7,
        SanctionCreate(action="BAN", reason="Severe repeated violations."),
        current_user=ADMIN,
    )

    with pytest.raises(HTTPException) as exc:
        _community_user(current_user=MEMBER)
    assert exc.value.status_code == 403
    assert _community_user(current_user=ADMIN)["role"] == "ADMIN"

    conn = database.get_connection()
    try:
        row = database._fetchone(
            conn,
            "SELECT is_active, is_deleted FROM users WHERE id=%s",
            (7,),
        )
        assert row["is_active"] == 1
        assert row["is_deleted"] == 0
    finally:
        conn.close()


def test_input_validation_and_blank_fields():
    with pytest.raises(Exception):
        TopicCreate(title="short", category="Reliability", body="too short")
    with pytest.raises(Exception):
        ReplyCreate(body="   ")
    with pytest.raises(Exception):
        ReportCreate(reason=" ")
    with pytest.raises(Exception):
        ModerationUpdate(status="ACTUATE")
    with pytest.raises(HTTPException) as exc:
        create_community_sanction(
            99,
            SanctionCreate(action="SUSPEND", reason="A valid reason"),
            current_user=ADMIN,
        )
    assert exc.value.status_code == 422


# COMMUNITY_BOARD_ANNOUNCEMENT_PIN_ARCHIVE_TESTS
from industry_network_api import (
    AnnouncementCreate,
    BooleanUpdate,
    TopicEdit,
    create_official_announcement,
    update_topic_pin,
    update_topic_archive,
    list_archived_topics,
    edit_own_topic,
)


def test_admin_announcement_is_published_and_pinned(isolated_network_database):
    created = create_official_announcement(
        AnnouncementCreate(
            title="Important platform maintenance notice",
            body="The IntelliWatch community platform will undergo scheduled maintenance.",
        ),
        current_user=ADMIN,
    )

    topic_id = created["id"]
    feed = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]

    announcement = next(topic for topic in feed if topic["id"] == topic_id)
    assert announcement["category"] == "IntelliWatch Announcements"
    assert announcement["id"] == topic_id  # Feed contains published topics only.
    assert announcement["is_pinned"] == 1
    assert announcement["is_archived"] == 0


def test_regular_users_cannot_create_or_edit_official_announcements(isolated_network_database):
    with pytest.raises(HTTPException) as create_error:
        create_topic(
            TopicCreate(
                title="Attempted official announcement",
                category="IntelliWatch Announcements",
                body="This announcement must only be published by an administrator.",
            ),
            current_user=MEMBER,
        )
    assert create_error.value.status_code == 403

    own_topic = create_topic(_topic(), current_user=MEMBER)

    with pytest.raises(HTTPException) as edit_error:
        edit_own_topic(
            own_topic["id"],
            TopicEdit(
                title="Attempted official announcement",
                category="IntelliWatch Announcements",
                body="This edit must not convert a member post into an official announcement.",
            ),
            current_user=MEMBER,
        )
    assert edit_error.value.status_code == 403


def test_admin_can_pin_unpin_archive_and_unarchive_topic(isolated_network_database):
    created = create_topic(_topic(), current_user=MEMBER)
    topic_id = created["id"]

    update_topic_pin(topic_id, BooleanUpdate(enabled=True), current_user=ADMIN)
    feed = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    pinned_topic = next(topic for topic in feed if topic["id"] == topic_id)
    assert pinned_topic["is_pinned"] == 1

    update_topic_pin(topic_id, BooleanUpdate(enabled=False), current_user=ADMIN)
    feed = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    unpinned_topic = next(topic for topic in feed if topic["id"] == topic_id)
    assert unpinned_topic["is_pinned"] == 0

    update_topic_archive(topic_id, BooleanUpdate(enabled=True), current_user=ADMIN)
    feed = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    assert all(topic["id"] != topic_id for topic in feed)

    archived = list_archived_topics(current_user=ADMIN)["topics"]
    archived_topic = next(topic for topic in archived if topic["id"] == topic_id)
    assert archived_topic["is_archived"] == 1

    update_topic_archive(topic_id, BooleanUpdate(enabled=False), current_user=ADMIN)
    feed = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    restored_topic = next(topic for topic in feed if topic["id"] == topic_id)
    assert restored_topic["is_archived"] == 0
# COMMUNITY_BOARD_HTTP_AUTH_TESTS
from fastapi import FastAPI
from fastapi.testclient import TestClient
from auth import get_current_user
from industry_network_api import router as industry_network_router


@pytest.fixture
def community_http_client_factory(isolated_network_database):
    def build(user):
        app = FastAPI()
        app.include_router(industry_network_router)
        app.dependency_overrides[get_current_user] = lambda: user
        return TestClient(app)

    return build


def test_community_admin_routes_reject_regular_members(
    community_http_client_factory,
    isolated_network_database,
):
    created = create_topic(_topic(), current_user=MEMBER)
    topic_id = created["id"]

    with community_http_client_factory(MEMBER) as client:
        announcement = client.post(
            "/industry-network/moderation/announcements",
            json={
                "title": "Unauthorized announcement attempt",
                "body": "A regular member must not publish official announcements.",
            },
        )
        pin = client.patch(
            f"/industry-network/moderation/topics/{topic_id}/pin",
            json={"enabled": True},
        )
        archive = client.patch(
            f"/industry-network/moderation/topics/{topic_id}/archive",
            json={"enabled": True},
        )
        archived = client.get("/industry-network/moderation/archived")

    assert announcement.status_code == 403
    assert pin.status_code == 403
    assert archive.status_code == 403
    assert archived.status_code == 403


def test_community_admin_routes_work_over_http(
    community_http_client_factory,
    isolated_network_database,
):
    created = create_topic(_topic(), current_user=MEMBER)
    topic_id = created["id"]

    with community_http_client_factory(ADMIN) as client:
        announcement = client.post(
            "/industry-network/moderation/announcements",
            json={
                "title": "Important platform maintenance notice",
                "body": "The IntelliWatch community platform will undergo scheduled maintenance.",
            },
        )
        assert announcement.status_code == 201
        announcement_id = announcement.json()["id"]

        pin = client.patch(
            f"/industry-network/moderation/topics/{topic_id}/pin",
            json={"enabled": True},
        )
        assert pin.status_code == 200
        assert pin.json()["is_pinned"] is True

        archive = client.patch(
            f"/industry-network/moderation/topics/{topic_id}/archive",
            json={"enabled": True},
        )
        assert archive.status_code == 200
        assert archive.json()["is_archived"] is True

        archived = client.get("/industry-network/moderation/archived")
        assert archived.status_code == 200
        archived_ids = [item["id"] for item in archived.json()["topics"]]
        assert topic_id in archived_ids

        restore = client.patch(
            f"/industry-network/moderation/topics/{topic_id}/archive",
            json={"enabled": False},
        )
        assert restore.status_code == 200
        assert restore.json()["is_archived"] is False

        unpin = client.patch(
            f"/industry-network/moderation/topics/{topic_id}/pin",
            json={"enabled": False},
        )
        assert unpin.status_code == 200
        assert unpin.json()["is_pinned"] is False

    feed = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    assert any(item["id"] == topic_id for item in feed)
    assert any(item["id"] == announcement_id for item in feed)


def test_community_policy_and_announcement_http_lifecycle(
    community_http_client_factory,
    isolated_network_database,
):
    with community_http_client_factory(ADMIN) as client:
        policy = client.get("/industry-network/policy")
        assert policy.status_code == 200
        assert policy.json()["policy"]["title"]

        updated_policy = client.put(
            "/industry-network/moderation/policy",
            json={
                "title": "Updated Community Conduct Policy",
                "body": "This updated policy explains respectful professional conduct, "
                        "reporting procedures, moderation review, and proportionate "
                        "community restrictions for all members.",
            },
        )
        assert updated_policy.status_code == 200
        assert updated_policy.json()["policy"]["title"] == "Updated Community Conduct Policy"

        created = client.post(
            "/industry-network/announcements",
            json={
                "title": "Community update",
                "body": "The IntelliWatch community has a new official announcement.",
            },
        )
        assert created.status_code == 201
        announcement_id = created.json()["id"]

        feed = client.get("/industry-network/announcements")
        assert feed.status_code == 200
        assert any(item["id"] == announcement_id for item in feed.json()["announcements"])

        edited = client.patch(
            f"/industry-network/announcements/{announcement_id}",
            json={
                "title": "Updated community update",
                "body": "The official IntelliWatch community announcement has been updated.",
            },
        )
        assert edited.status_code == 200

        deleted = client.delete(
            f"/industry-network/announcements/{announcement_id}"
        )
        assert deleted.status_code == 200

        feed_after_delete = client.get("/industry-network/announcements")
        assert all(
            item["id"] != announcement_id
            for item in feed_after_delete.json()["announcements"]
        )


def test_regular_member_cannot_manage_community_policy_or_announcements(
    community_http_client_factory,
    isolated_network_database,
):
    with community_http_client_factory(ADMIN) as admin:
        created = admin.post(
            "/industry-network/announcements",
            json={
                "title": "Admin announcement",
                "body": "Only administrators can manage this announcement.",
            },
        )
        assert created.status_code == 201
        announcement_id = created.json()["id"]

    with community_http_client_factory(MEMBER) as member:
        assert member.get("/industry-network/policy").status_code == 200
        assert member.get("/industry-network/announcements").status_code == 200

        assert member.put(
            "/industry-network/moderation/policy",
            json={
                "title": "Unauthorized policy change",
                "body": "This unauthorized policy change must be rejected by the server.",
            },
        ).status_code == 403

        assert member.post(
            "/industry-network/announcements",
            json={
                "title": "Unauthorized announcement",
                "body": "A regular member must not publish official announcements.",
            },
        ).status_code == 403

        assert member.patch(
            f"/industry-network/announcements/{announcement_id}",
            json={
                "title": "Unauthorized edit",
                "body": "A regular member must not edit official announcements.",
            },
        ).status_code == 403

        assert member.delete(
            f"/industry-network/announcements/{announcement_id}"
        ).status_code == 403
