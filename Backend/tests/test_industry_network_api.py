"""Regression tests for Industry Network persistence and moderation."""
import os
import tempfile

import pytest

import database
from industry_network_api import (
    TopicCreate,
    ReplyCreate,
    ReportCreate,
    ReportStatusUpdate,
    ModerationUpdate,
    initialize_industry_network,
    create_topic,
    list_topics,
    create_reply,
    report_topic,
    list_moderation_reports,
    update_report_status,
    update_organization_verification,
    OrganizationVerificationUpdate,
    moderate_topic,
    moderate_reply,
    list_pending_content,
)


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


def test_topic_reply_report_and_moderation_workflow(isolated_network_database):
    created = create_topic(
        TopicCreate(
            title="Vibration trend investigation",
            category="Reliability & maintenance",
            body="What is a good method to separate load variation from bearing degradation?",
            organization_claim="Example Plant",
        ),
        current_user=MEMBER,
    )
    topic_id = created["id"]
    assert topic_id
    moderate_topic(topic_id, ModerationUpdate(status="PUBLISHED"), current_user=ADMIN)

    topics = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    assert len(topics) == 1
    assert topics[0]["organization_status"] == "UNVERIFIED"

    create_reply(
        topic_id,
        ReplyCreate(body="Compare against a stable operating-speed baseline."),
        current_user=ADMIN,
    )
    visible_topics = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    reply_id = visible_topics[0]["replies"][0]["id"]
    topics = list_topics(category=None, limit=30, current_user=MEMBER)["topics"]
    assert len(topics[0]["replies"]) == 1

    report_topic(
        topic_id,
        ReportCreate(reason="Please review this technical claim."),
        current_user=MEMBER,
    )
    reports = list_moderation_reports(current_user=ADMIN)["reports"]
    assert len(reports) == 1
    assert reports[0]["status"] == "OPEN"

    update_report_status(
        reports[0]["id"],
        ReportStatusUpdate(status="REVIEWED"),
        current_user=ADMIN,
    )
    verification = update_organization_verification(
        topic_id,
        OrganizationVerificationUpdate(
            status="VERIFIED",
            evidence_url="https://example.org/company",
        ),
        current_user=ADMIN,
    )
    assert verification["organization_status"] == "VERIFIED_BY_ADMIN"
    with pytest.raises(Exception):
        update_organization_verification(
            topic_id,
            OrganizationVerificationUpdate(
                status="VERIFIED",
                evidence_url="http://untrusted.example",
            ),
            current_user=ADMIN,
        )
    moderate_topic(
        topic_id,
        ModerationUpdate(status="HIDDEN"),
        current_user=ADMIN,
    )
    assert list_topics(category=None, limit=30, current_user=MEMBER)["topics"] == []


def test_topic_input_limits_reject_short_or_oversized_content():
    with pytest.raises(Exception):
        TopicCreate(title="short", category="Reliability", body="too short")
    with pytest.raises(Exception):
        ReplyCreate(body="")
    with pytest.raises(Exception):
        ModerationUpdate(status="ACTUATE")

@pytest.mark.parametrize("payload", [
    {
        "title": "        ",
        "category": "Reliability",
        "body": "A sufficiently long technical description.",
    },
    {
        "title": "Vibration trend investigation",
        "category": "   ",
        "body": "A sufficiently long technical description.",
    },
    {
        "title": "Vibration trend investigation",
        "category": "Reliability",
        "body": " " * 30,
    },
])
def test_whitespace_only_topic_fields_are_rejected(payload):
    with pytest.raises(Exception):
        TopicCreate(**payload)


def test_blank_optional_organization_claim_normalizes_to_none():
    topic = TopicCreate(
        title="Vibration trend investigation",
        category="Reliability",
        body="A sufficiently long technical description.",
        organization_claim="   ",
    )
    assert topic.organization_claim is None


def test_whitespace_only_reply_and_report_are_rejected():
    with pytest.raises(Exception):
        ReplyCreate(body="   ")
    with pytest.raises(Exception):
        ReportCreate(reason="      ")

def test_others_is_an_accepted_topic_category():
    topic = TopicCreate(
        title="General industrial engineering question",
        category="Others",
        body="A sufficiently detailed technical discussion for the community.",
    )
    assert topic.category == "Others"
