"""Authenticated, moderated industrial knowledge exchange for IntelliWatch."""
from datetime import datetime, timezone, timedelta
import json
from urllib.parse import urlparse
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

import database
from auth import get_current_user, require_roles

router = APIRouter(prefix="/industry-network", tags=["Industry Network"])
MODERATOR = require_roles("ADMIN")


def _now():
    return datetime.now(timezone.utc).isoformat()


def _audit(action, actor, target, details):
    try:
        database.record_audit_entry(
            "INDUSTRY_NETWORK_MODERATION",
            json.dumps({"action": action, **details}, ensure_ascii=False),
            actor=str(actor.get("id", "")), target=str(target),
        )
    except Exception:
        import logging
        logging.getLogger("intelliwatch.industry_network").exception("Moderation audit write failed")


def _ensure_column(conn, table, column, definition):
    if database._USE_POSTGRES:
        database._exec(conn, f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {column} {definition}")
    else:
        cols = {row["name"] for row in database._fetchall(conn, f"PRAGMA table_info({table})")}
        if column not in cols:
            database._exec(conn, f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def initialize_industry_network():
    conn = database.get_connection()
    serial = "SERIAL PRIMARY KEY" if database._USE_POSTGRES else "INTEGER PRIMARY KEY AUTOINCREMENT"
    try:
        database._exec(conn, f"""CREATE TABLE IF NOT EXISTS industry_topics (
            id {serial}, title TEXT NOT NULL, category TEXT NOT NULL, body TEXT NOT NULL,
            author_id INTEGER NOT NULL, author_name TEXT NOT NULL, organization_claim TEXT,
            organization_status TEXT NOT NULL DEFAULT 'UNVERIFIED', organization_evidence_url TEXT,
            status TEXT NOT NULL DEFAULT 'PUBLISHED', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        )""")
        database._exec(conn, f"""CREATE TABLE IF NOT EXISTS industry_replies (
            id {serial}, topic_id INTEGER NOT NULL, author_id INTEGER NOT NULL,
            author_name TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PUBLISHED',
            created_at TEXT NOT NULL, FOREIGN KEY(topic_id) REFERENCES industry_topics(id)
        )""")
        database._exec(conn, f"""CREATE TABLE IF NOT EXISTS industry_reports (
            id {serial}, topic_id INTEGER NOT NULL, reporter_id INTEGER NOT NULL,
            reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'OPEN', created_at TEXT NOT NULL,
            FOREIGN KEY(topic_id) REFERENCES industry_topics(id)
        )""")
        _ensure_column(conn, "industry_reports", "target_type", "TEXT NOT NULL DEFAULT 'TOPIC'")
        _ensure_column(conn, "industry_reports", "reply_id", "INTEGER")
        _ensure_column(conn, "industry_topics", "is_pinned", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "industry_topics", "is_archived", "INTEGER NOT NULL DEFAULT 0")
        database._exec(conn, f"""CREATE TABLE IF NOT EXISTS industry_community_sanctions (
            id {serial}, user_id INTEGER NOT NULL, action TEXT NOT NULL,
            reason TEXT NOT NULL, created_by INTEGER NOT NULL, created_at TEXT NOT NULL,
            ends_at TEXT, revoked_at TEXT, revoked_by INTEGER
        )""")
        database._exec(conn, """
            CREATE TABLE IF NOT EXISTS industry_community_policy (
                policy_id INTEGER PRIMARY KEY,
                title TEXT NOT NULL,
                body TEXT NOT NULL,
                updated_by INTEGER NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)
        database._exec(conn, f"""CREATE TABLE IF NOT EXISTS industry_announcements (
            id {serial},
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'PUBLISHED',
            created_by INTEGER NOT NULL,
            created_by_name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            published_at TEXT NOT NULL
        )""")

        existing_policy = database._fetchone(
            conn,
            "SELECT policy_id FROM industry_community_policy WHERE policy_id = %s",
            (1,),
        )
        if not existing_policy:
            database._exec(conn, """
                INSERT INTO industry_community_policy
                    (policy_id, title, body, updated_by, updated_at)
                VALUES (%s, %s, %s, %s, %s)
            """, (
                1,
                "Industry Network Community Conduct Policy",
                "EXPECTED CONDUCT\nTreat every member with respect and maintain professional, evidence-led discussion. Critique technical ideas, not people. Keep contributions relevant to industrial engineering, reliability, maintenance, condition monitoring and Industrial IoT.\n\nPROHIBITED BEHAVIOUR\nHarassment, bullying, threats, hate speech, discriminatory language and personal attacks; spam, scams, phishing, malicious links and unsolicited promotions; sharing credentials, personal information or confidential plant, customer or employer data without authorization; impersonation, plagiarism, fabricated evidence and misuse of intellectual property; and repeated disruptive or deliberately misleading contributions.\n\nREPORTING AND REVIEW\nUse the report control to flag content for moderator review. Reports are reviewed on their merits; an unverified report alone does not establish a violation. Do not retaliate against people who raise concerns in good faith.\n\nPOSSIBLE CONSEQUENCES\nDepending on severity, context and repetition, moderators may issue a reminder or warning, remove or hide content, restrict posting temporarily, suspend Community access, or impose a permanent Community restriction. Serious threats, fraud, security risks or privacy breaches may require immediate protective action.\n\nFAIRNESS\nModeration decisions should be proportionate and based on available evidence. Where practical, the member will be informed of the action and reason. Community access restrictions do not automatically affect the member's IntelliWatch account or other application features.",
                0,
                _now(),
            ))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


class TopicCreate(BaseModel):
    title: str = Field(min_length=5, max_length=160)
    category: str = Field(min_length=2, max_length=40)
    body: str = Field(min_length=10, max_length=6000)
    organization_claim: Optional[str] = Field(default=None, max_length=160)

    @field_validator("title", "category", "body", mode="before")
    @classmethod
    def clean_required(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("must not be blank")
        return value

    @field_validator("organization_claim", mode="before")
    @classmethod
    def clean_claim(cls, value):
        return value.strip() or None if isinstance(value, str) else value


class TopicEdit(BaseModel):
    title: str = Field(min_length=5, max_length=160)
    category: str = Field(min_length=2, max_length=40)
    body: str = Field(min_length=10, max_length=6000)


class ReplyCreate(BaseModel):
    body: str = Field(min_length=2, max_length=4000)

    @field_validator("body", mode="before")
    @classmethod
    def clean_body(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("must not be blank")
        return value


class ReportCreate(BaseModel):
    reason: str = Field(min_length=5, max_length=500)

    @field_validator("reason", mode="before")
    @classmethod
    def clean_reason(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("must not be blank")
        return value


class ModerationUpdate(BaseModel):
    status: str = Field(pattern="^(PENDING|PUBLISHED|HIDDEN|REMOVED)$")


class ReportStatusUpdate(BaseModel):
    status: str = Field(pattern="^(OPEN|REVIEWED|DISMISSED)$")


class OrganizationVerificationUpdate(BaseModel):
    status: str = Field(pattern="^(VERIFIED|UNVERIFIED)$")
    evidence_url: Optional[str] = Field(default=None, max_length=1000)


class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=5, max_length=160)
    body: str = Field(min_length=10, max_length=6000)

    @field_validator("title", "body", mode="before")
    @classmethod
    def clean_required(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("must not be blank")
        return value


class CommunityPolicyUpdate(BaseModel):
    title: str = Field(min_length=8, max_length=160)
    body: str = Field(min_length=100, max_length=12000)


class AnnouncementUpdate(BaseModel):
    title: str = Field(min_length=5, max_length=160)
    body: str = Field(min_length=10, max_length=6000)

class BooleanUpdate(BaseModel):
    enabled: bool


class SanctionCreate(BaseModel):
    action: str = Field(pattern="^(WARNING|SUSPEND|BAN)$")
    reason: str = Field(min_length=5, max_length=500)
    duration_hours: Optional[int] = Field(default=None, ge=1, le=8760)

    @field_validator("reason", mode="before")
    @classmethod
    def clean_reason(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("must not be blank")
        return value


def _community_user(current_user=Depends(get_current_user)):
    if current_user.get("role") == "ADMIN":
        return current_user
    conn = database.get_connection()
    try:
        sanction = database._fetchone(conn, """
            SELECT action, reason, ends_at FROM industry_community_sanctions
            WHERE user_id = %s AND revoked_at IS NULL
              AND action IN ('SUSPEND','BAN')
              AND (ends_at IS NULL OR ends_at > %s)
            ORDER BY created_at DESC, id DESC LIMIT 1
        """, (current_user["id"], _now()))
    finally:
        conn.close()
    if sanction:
        detail = "Community access is suspended."
        if sanction["action"] == "BAN":
            detail = "Community access is permanently restricted."
        elif sanction.get("ends_at"):
            detail += f" Access is restricted until {sanction['ends_at']}."
        raise HTTPException(403, detail)
    return current_user


def _member_name(user):
    return user.get("full_name") or user.get("username") or "Member"


@router.get("/topics")
def list_topics(category: Optional[str] = Query(default=None, max_length=40),
                limit: int = Query(default=30, ge=1, le=100),
                current_user=Depends(_community_user)):
    conn = database.get_connection()
    try:
        where, params = "WHERE status = 'PUBLISHED' AND is_archived = 0", []
        if category:
            where += " AND category = %s"
            params.append(category)
        params.append(limit)
        rows = database._fetchall(conn, f"""
            SELECT id,title,category,body,author_id,author_name,organization_claim,
                   organization_status,organization_evidence_url,created_at,
                   is_pinned,is_archived
            FROM industry_topics {where}
            ORDER BY is_pinned DESC,created_at DESC,id DESC LIMIT %s
        """, tuple(params))
        for row in rows:
            row["replies"] = database._fetchall(conn, """
                SELECT id,author_id,author_name,body,created_at FROM industry_replies
                WHERE topic_id=%s AND status='PUBLISHED' ORDER BY created_at ASC LIMIT 50
            """, (row["id"],))
        return {"topics": rows}
    finally:
        conn.close()


@router.post("/topics", status_code=201)
def create_topic(payload: TopicCreate, current_user=Depends(_community_user)):
    if payload.category.strip().casefold() == "intelliwatch announcements".casefold():
        raise HTTPException(403, "Only administrators can publish official announcements.")

    now = _now()
    conn = database.get_connection()
    try:
        sql = """INSERT INTO industry_topics
            (title,category,body,author_id,author_name,organization_claim,
             organization_status,status,created_at,updated_at)
            VALUES (%s,%s,%s,%s,%s,%s,'UNVERIFIED','PUBLISHED',%s,%s)"""
        if database._USE_POSTGRES:
            sql += " RETURNING id"
        cur = database._exec(conn, sql, (
            payload.title, payload.category, payload.body, current_user["id"],
            _member_name(current_user), payload.organization_claim, now, now,
        ))
        topic_id = database._lastrowid(conn, cur, "industry_topics")
        conn.commit()
        return {"created": True, "id": topic_id, "status": "PUBLISHED"}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@router.patch("/topics/{topic_id}")
def edit_own_topic(topic_id: int, payload: TopicEdit,
                   current_user=Depends(_community_user)):
    if payload.category.strip().casefold() == "intelliwatch announcements".casefold():
        raise HTTPException(403, "Only administrators can publish official announcements.")

    conn = database.get_connection()
    try:
        topic = database._fetchone(conn, """
            SELECT id,author_id FROM industry_topics
            WHERE id=%s AND status='PUBLISHED'
              AND category <> 'IntelliWatch Announcements'
        """, (topic_id,))
        if not topic:
            raise HTTPException(404, "Post not found.")
        if int(topic["author_id"]) != int(current_user["id"]):
            raise HTTPException(403, "You can only edit your own posts.")

        database._exec(conn, """
            UPDATE industry_topics
            SET title=%s,category=%s,body=%s,updated_at=%s
            WHERE id=%s
        """, (payload.title.strip(), payload.category.strip(),
              payload.body.strip(), _now(), topic_id))
        conn.commit()
        return {"updated": True}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@router.delete("/topics/{topic_id}")
def delete_own_topic(topic_id: int, current_user=Depends(_community_user)):
    conn = database.get_connection()
    try:
        topic = database._fetchone(conn, """
            SELECT id,author_id FROM industry_topics
            WHERE id=%s AND status='PUBLISHED'
              AND category <> 'IntelliWatch Announcements'
        """, (topic_id,))
        if not topic:
            raise HTTPException(404, "Post not found.")
        if int(topic["author_id"]) != int(current_user["id"]):
            raise HTTPException(403, "You can only delete your own posts.")

        database._exec(conn, """
            UPDATE industry_topics SET status='REMOVED',updated_at=%s
            WHERE id=%s
        """, (_now(), topic_id))
        conn.commit()
        return {"deleted": True}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@router.post("/topics/{topic_id}/replies", status_code=201)
def create_reply(topic_id: int, payload: ReplyCreate, current_user=Depends(_community_user)):
    conn = database.get_connection()
    try:
        if not database._fetchone(conn, "SELECT id FROM industry_topics WHERE id=%s AND status='PUBLISHED'", (topic_id,)):
            raise HTTPException(404, "Topic not found.")
        database._exec(conn, """INSERT INTO industry_replies
            (topic_id,author_id,author_name,body,status,created_at)
            VALUES (%s,%s,%s,%s,'PUBLISHED',%s)""",
            (topic_id, current_user["id"], _member_name(current_user), payload.body, _now()))
        conn.commit()
        return {"created": True, "status": "PUBLISHED"}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _insert_report(conn, topic_id, reply_id, target_type, payload, user):
    database._exec(conn, """INSERT INTO industry_reports
        (topic_id,reply_id,target_type,reporter_id,reason,status,created_at)
        VALUES (%s,%s,%s,%s,%s,'OPEN',%s)""",
        (topic_id, reply_id, target_type, user["id"], payload.reason, _now()))


@router.post("/topics/{topic_id}/reports", status_code=201)
def report_topic(topic_id: int, payload: ReportCreate, current_user=Depends(_community_user)):
    conn = database.get_connection()
    try:
        if not database._fetchone(conn, "SELECT id FROM industry_topics WHERE id=%s AND status='PUBLISHED'", (topic_id,)):
            raise HTTPException(404, "Topic not found.")
        _insert_report(conn, topic_id, None, "TOPIC", payload, current_user)
        conn.commit()
        return {"reported": True}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@router.post("/topics/{topic_id}/replies/{reply_id}/reports", status_code=201)
def report_reply(topic_id: int, reply_id: int, payload: ReportCreate, current_user=Depends(_community_user)):
    conn = database.get_connection()
    try:
        reply = database._fetchone(conn, """SELECT id FROM industry_replies
            WHERE id=%s AND topic_id=%s AND status='PUBLISHED'""", (reply_id, topic_id))
        if not reply:
            raise HTTPException(404, "Reply not found.")
        _insert_report(conn, topic_id, reply_id, "REPLY", payload, current_user)
        conn.commit()
        return {"reported": True}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@router.get("/moderation/content")
def list_pending_content(current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        topics = database._fetchall(conn, """SELECT id,title,category,body,author_id,author_name,created_at
            FROM industry_topics WHERE status='PENDING' ORDER BY created_at,id LIMIT 200""")
        replies = database._fetchall(conn, """SELECT r.id,r.topic_id,r.body,r.author_id,r.author_name,r.created_at,
            t.title AS topic_title FROM industry_replies r JOIN industry_topics t ON t.id=r.topic_id
            WHERE r.status='PENDING' ORDER BY r.created_at,r.id LIMIT 300""")
        return {"topics": topics, "replies": replies}
    finally:
        conn.close()


@router.patch("/moderation/topics/{topic_id}")
def moderate_topic(topic_id: int, payload: ModerationUpdate, current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        cur = database._exec(conn, "UPDATE industry_topics SET status=%s,updated_at=%s WHERE id=%s",
                             (payload.status, _now(), topic_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Topic not found.")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    _audit("TOPIC_STATUS", current_user, f"industry_topic:{topic_id}", {"status": payload.status})
    return {"updated": True, "status": payload.status}


@router.patch("/moderation/replies/{reply_id}")
def moderate_reply(reply_id: int, payload: ModerationUpdate, current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        cur = database._exec(conn, "UPDATE industry_replies SET status=%s WHERE id=%s",
                             (payload.status, reply_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Reply not found.")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    _audit("REPLY_STATUS", current_user, f"industry_reply:{reply_id}", {"status": payload.status})
    return {"updated": True, "status": payload.status}


@router.patch("/moderation/topics/{topic_id}/organization")
def update_organization_verification(topic_id: int, payload: OrganizationVerificationUpdate,
                                     current_user=Depends(MODERATOR)):
    evidence_url, status_value = None, "UNVERIFIED"
    if payload.status == "VERIFIED":
        parsed = urlparse((payload.evidence_url or "").strip())
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            raise HTTPException(422, "Verification requires a public HTTPS evidence URL.")
        evidence_url, status_value = payload.evidence_url.strip(), "VERIFIED_BY_ADMIN"
    conn = database.get_connection()
    try:
        cur = database._exec(conn, """UPDATE industry_topics SET organization_status=%s,
            organization_evidence_url=%s,updated_at=%s WHERE id=%s AND organization_claim IS NOT NULL""",
            (status_value, evidence_url, _now(), topic_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Topic or organization claim not found.")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    _audit("ORGANIZATION_VERIFICATION", current_user, f"industry_topic:{topic_id}",
           {"verification_status": status_value, "evidence_url": evidence_url})
    return {"updated": True, "organization_status": status_value, "evidence_url": evidence_url}


@router.get("/moderation/reports")
def list_moderation_reports(current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        return {"reports": database._fetchall(conn, """SELECT r.id,r.topic_id,r.reply_id,
            r.target_type,r.reporter_id,r.reason,r.status,r.created_at,t.title AS topic_title,
            q.body AS reply_body FROM industry_reports r
            LEFT JOIN industry_topics t ON t.id=r.topic_id
            LEFT JOIN industry_replies q ON q.id=r.reply_id
            ORDER BY r.created_at,r.id LIMIT 300""")}
    finally:
        conn.close()


@router.patch("/moderation/reports/{report_id}")
def update_report_status(report_id: int, payload: ReportStatusUpdate,
                         current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        cur = database._exec(conn, "UPDATE industry_reports SET status=%s WHERE id=%s",
                             (payload.status, report_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Report not found.")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    _audit("REPORT_STATUS", current_user, f"industry_report:{report_id}", {"status": payload.status})
    return {"updated": True, "status": payload.status}


@router.post("/moderation/users/{user_id}/sanctions", status_code=201)
def create_community_sanction(user_id: int, payload: SanctionCreate, current_user=Depends(MODERATOR)):
    if user_id == int(current_user["id"]):
        raise HTTPException(400, "Moderators cannot sanction their own account.")
    if payload.action == "SUSPEND" and not payload.duration_hours:
        raise HTTPException(422, "A suspension requires duration_hours.")
    if payload.action != "SUSPEND" and payload.duration_hours is not None:
        raise HTTPException(422, "duration_hours is only valid for a suspension.")
    conn = database.get_connection()
    try:
        target = database._fetchone(conn, "SELECT id FROM users WHERE id=%s", (user_id,))
        if not target:
            raise HTTPException(404, "User not found.")
        ends_at = (_now_dt() + timedelta(hours=payload.duration_hours)).isoformat() if payload.action == "SUSPEND" else None
        sql = """INSERT INTO industry_community_sanctions
            (user_id,action,reason,created_by,created_at,ends_at)
            VALUES (%s,%s,%s,%s,%s,%s)"""
        if database._USE_POSTGRES:
            sql += " RETURNING id"
        cur = database._exec(conn, sql, (user_id, payload.action, payload.reason,
                                         current_user["id"], _now(), ends_at))
        sanction_id = database._lastrowid(conn, cur, "industry_community_sanctions")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    _audit("COMMUNITY_SANCTION", current_user, f"user:{user_id}",
           {"sanction_id": sanction_id, "action": payload.action, "reason": payload.reason, "ends_at": ends_at})
    return {"created": True, "id": sanction_id, "action": payload.action, "ends_at": ends_at}


def _now_dt():
    return datetime.now(timezone.utc)


@router.get("/moderation/sanctions")
def list_community_sanctions(current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        return {"sanctions": database._fetchall(conn, """SELECT id,user_id,action,reason,
            created_by,created_at,ends_at,revoked_at,revoked_by
            FROM industry_community_sanctions ORDER BY created_at DESC,id DESC LIMIT 300""")}
    finally:
        conn.close()


@router.patch("/moderation/sanctions/{sanction_id}/revoke")
def revoke_community_sanction(sanction_id: int, current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        cur = database._exec(conn, """UPDATE industry_community_sanctions
            SET revoked_at=%s,revoked_by=%s WHERE id=%s AND revoked_at IS NULL""",
            (_now(), current_user["id"], sanction_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Active sanction not found.")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    _audit("COMMUNITY_SANCTION_REVOKED", current_user, f"sanction:{sanction_id}", {})
    return {"revoked": True}


# ============================================================
# OFFICIAL COMMUNITY ANNOUNCEMENTS
# ============================================================

@router.post("/moderation/announcements", status_code=201)
def create_official_announcement(
    payload: AnnouncementCreate,
    current_user=Depends(MODERATOR)
):
    now = _now()
    conn = database.get_connection()

    try:
        sql = """INSERT INTO industry_topics
            (title,category,body,author_id,author_name,organization_claim,
             organization_status,status,created_at,updated_at,is_pinned,is_archived)
            VALUES (%s,%s,%s,%s,%s,NULL,'UNVERIFIED','PUBLISHED',%s,%s,1,0)"""

        if database._USE_POSTGRES:
            sql += " RETURNING id"

        cur = database._exec(conn, sql, (
            payload.title,
            "IntelliWatch Announcements",
            payload.body,
            current_user["id"],
            _member_name(current_user),
            now,
            now,
        ))

        topic_id = database._lastrowid(conn, cur, "industry_topics")
        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()

    _audit(
        "OFFICIAL_ANNOUNCEMENT_CREATED",
        current_user,
        f"industry_topic:{topic_id}",
        {"title": payload.title}
    )

    return {
        "created": True,
        "id": topic_id,
        "status": "PUBLISHED",
        "is_pinned": True
    }


# ============================================================
# ADMIN PIN / UNPIN
# ============================================================

@router.patch("/moderation/topics/{topic_id}/pin")
def update_topic_pin(
    topic_id: int,
    payload: BooleanUpdate,
    current_user=Depends(MODERATOR)
):
    conn = database.get_connection()

    try:
        cur = database._exec(conn, """
            UPDATE industry_topics
            SET is_pinned=%s,updated_at=%s
            WHERE id=%s AND status='PUBLISHED' AND is_archived=0
        """, (
            1 if payload.enabled else 0,
            _now(),
            topic_id
        ))

        if cur.rowcount == 0:
            raise HTTPException(404, "Published topic not found.")

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()

    _audit(
        "TOPIC_PIN_UPDATED",
        current_user,
        f"industry_topic:{topic_id}",
        {"is_pinned": payload.enabled}
    )

    return {"updated": True, "is_pinned": payload.enabled}


# ============================================================
# ADMIN ARCHIVE / UNARCHIVE
# ============================================================

@router.patch("/moderation/topics/{topic_id}/archive")
def update_topic_archive(
    topic_id: int,
    payload: BooleanUpdate,
    current_user=Depends(MODERATOR)
):
    conn = database.get_connection()

    try:
        cur = database._exec(conn, """
            UPDATE industry_topics
            SET is_archived=%s,updated_at=%s
            WHERE id=%s AND status='PUBLISHED'
        """, (
            1 if payload.enabled else 0,
            _now(),
            topic_id
        ))

        if cur.rowcount == 0:
            raise HTTPException(404, "Published topic not found.")

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()

    _audit(
        "TOPIC_ARCHIVE_UPDATED",
        current_user,
        f"industry_topic:{topic_id}",
        {"is_archived": payload.enabled}
    )

    return {"updated": True, "is_archived": payload.enabled}


# ============================================================
# ADMIN ARCHIVED TOPICS VIEW
# ============================================================

@router.get("/moderation/archived")
def list_archived_topics(current_user=Depends(MODERATOR)):
    conn = database.get_connection()

    try:
        rows = database._fetchall(conn, """
            SELECT id,title,category,body,author_id,author_name,
                   organization_claim,organization_status,
                   organization_evidence_url,created_at,updated_at,
                   is_pinned,is_archived
            FROM industry_topics
            WHERE status='PUBLISHED' AND is_archived=1
            ORDER BY updated_at DESC,id DESC
            LIMIT 300
        """)

        return {"topics": rows}

    finally:
        conn.close()


# ============================================================
# COMMUNITY ANNOUNCEMENTS
# ============================================================

@router.get("/announcements")
def list_announcements(current_user=Depends(get_current_user)):
    conn = database.get_connection()
    try:
        rows = database._fetchall(conn, """
            SELECT id, title, body, created_by_name,
                   created_at, updated_at, published_at
            FROM industry_announcements
            WHERE status = 'PUBLISHED'
            ORDER BY published_at DESC, id DESC
            LIMIT 100
        """)
        return {"announcements": rows}
    finally:
        conn.close()


@router.post("/announcements", status_code=201)
def create_announcement(payload: AnnouncementCreate, current_user=Depends(MODERATOR)):
    title = payload.title.strip()
    body = payload.body.strip()
    if len(title) < 5 or len(body) < 10:
        raise HTTPException(422, "Provide an announcement title and message.")

    now = _now()
    conn = database.get_connection()
    try:
        sql = """
            INSERT INTO industry_announcements
                (title, body, status, created_by, created_by_name,
                 created_at, updated_at, published_at)
            VALUES (%s, %s, 'PUBLISHED', %s, %s, %s, %s, %s)
        """
        if database._USE_POSTGRES:
            sql += " RETURNING id"

        cur = database._exec(conn, sql, (
            title, body, current_user["id"],
            current_user.get("full_name") or current_user.get("username") or "Administrator",
            now, now, now,
        ))
        announcement_id = database._lastrowid(conn, cur, "industry_announcements")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    _audit(
        "ANNOUNCEMENT_CREATED", current_user,
        f"industry_announcement:{announcement_id}",
        {"title": title, "published_at": now},
    )
    return {"created": True, "id": announcement_id}


@router.patch("/announcements/{announcement_id}")
def update_announcement(
    announcement_id: int,
    payload: AnnouncementUpdate,
    current_user=Depends(MODERATOR),
):
    title = payload.title.strip()
    body = payload.body.strip()
    if len(title) < 5 or len(body) < 10:
        raise HTTPException(422, "Provide an announcement title and message.")

    updated_at = _now()
    conn = database.get_connection()
    try:
        cur = database._exec(conn, """
            UPDATE industry_announcements
            SET title = %s, body = %s, updated_at = %s
            WHERE id = %s AND status = 'PUBLISHED'
        """, (title, body, updated_at, announcement_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Published announcement not found.")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    _audit(
        "ANNOUNCEMENT_UPDATED", current_user,
        f"industry_announcement:{announcement_id}",
        {"title": title, "updated_at": updated_at},
    )
    return {"updated": True}


@router.delete("/announcements/{announcement_id}")
def delete_announcement(announcement_id: int, current_user=Depends(MODERATOR)):
    conn = database.get_connection()
    try:
        cur = database._exec(conn, """
            DELETE FROM industry_announcements
            WHERE id = %s AND status = 'PUBLISHED'
        """, (announcement_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "Published announcement not found.")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    _audit(
        "ANNOUNCEMENT_DELETED", current_user,
        f"industry_announcement:{announcement_id}", {},
    )
    return {"deleted": True}


# ============================================================
# COMMUNITY POLICY
# ============================================================

@router.get("/policy")
def get_community_policy(current_user=Depends(get_current_user)):
    conn = database.get_connection()
    try:
        policy = database._fetchone(conn, """
            SELECT title, body, updated_by, updated_at
            FROM industry_community_policy
            WHERE policy_id = %s
        """, (1,))
        if not policy:
            raise HTTPException(404, "Community policy has not been initialized.")
        return {"policy": policy}
    finally:
        conn.close()


@router.put("/moderation/policy")
def update_community_policy(
    payload: CommunityPolicyUpdate,
    current_user=Depends(MODERATOR),
):
    title = payload.title.strip()
    body = payload.body.strip()
    if len(title) < 8 or len(body) < 100:
        raise HTTPException(422, "Provide a valid policy title and complete policy text.")

    updated_at = _now()
    conn = database.get_connection()
    try:
        cur = database._exec(conn, """
            UPDATE industry_community_policy
            SET title = %s, body = %s, updated_by = %s, updated_at = %s
            WHERE policy_id = %s
        """, (title, body, current_user["id"], updated_at, 1))
        if cur.rowcount == 0:
            raise HTTPException(404, "Community policy has not been initialized.")

        policy = database._fetchone(conn, """
            SELECT title, body, updated_by, updated_at
            FROM industry_community_policy
            WHERE policy_id = %s
        """, (1,))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    _audit(
        "COMMUNITY_POLICY_UPDATED",
        current_user,
        "industry_community_policy:1",
        {"title": title, "updated_at": updated_at},
    )
    return {"updated": True, "policy": policy}