import hashlib
from datetime import datetime, timezone, timedelta

from database import (
    get_connection,
    _exec,
    _fetchone,
    _lastrowid,
    _begin_transaction,
    _USE_POSTGRES,
)


TOKEN_TYPES = {"PASSWORD_RESET", "ADMIN_INVITE"}


# =========================================================
# SHARED HELPERS
# =========================================================

def _now():
    return datetime.now(timezone.utc)


def _timestamp(value=None):
    if value is None:
        value = _now()

    if not isinstance(value, datetime):
        raise ValueError("A valid datetime is required.")

    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("Datetime values must include a timezone.")

    return value.astimezone(timezone.utc).isoformat()


def _hash_identifier(value):
    if not isinstance(value, str) or not value:
        raise ValueError("A valid identifier is required.")

    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _validate_token_type(token_type):
    if token_type not in TOKEN_TYPES:
        raise ValueError("Invalid security token type.")


def _validate_rate_limit_settings(max_attempts, window_seconds, block_seconds):
    for value in (max_attempts, window_seconds, block_seconds):
        if isinstance(value, bool) or not isinstance(value, int) or value < 1:
            raise ValueError("Rate-limit settings must be positive integers.")


def _security_connection():
    return get_connection()


def _begin(connection):
    _begin_transaction(connection)


def _locked_rate_limit_row(connection, scope, subject_hash):
    suffix = " FOR UPDATE" if _USE_POSTGRES else ""
    return _fetchone(
        connection,
        """
        SELECT *
        FROM auth_rate_limits
        WHERE scope = %s AND subject_hash = %s
        """ + suffix,
        (scope, subject_hash),
    )


# =========================================================
# DATABASE INITIALIZATION
# =========================================================

def initialize_security_storage():
    connection = _security_connection()

    if _USE_POSTGRES:
        token_id = "SERIAL PRIMARY KEY"
        rate_id = "SERIAL PRIMARY KEY"
    else:
        token_id = "INTEGER PRIMARY KEY AUTOINCREMENT"
        rate_id = "INTEGER PRIMARY KEY AUTOINCREMENT"

    try:
        _begin(connection)

        _exec(connection, f"""
            CREATE TABLE IF NOT EXISTS auth_security_tokens (
                id {token_id},
                token_hash TEXT NOT NULL UNIQUE,
                token_type TEXT NOT NULL
                    CHECK (token_type IN ('PASSWORD_RESET', 'ADMIN_INVITE')),
                user_id INTEGER,
                created_by_user_id INTEGER,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                consumed_at TEXT,
                revoked_at TEXT,
                metadata_json TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        _exec(connection, f"""
            CREATE TABLE IF NOT EXISTS auth_rate_limits (
                id {rate_id},
                scope TEXT NOT NULL,
                subject_hash TEXT NOT NULL,
                window_started_at TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
                blocked_until TEXT,
                updated_at TEXT NOT NULL,
                UNIQUE (scope, subject_hash)
            )
        """)

        # session_version is owned by database.initialize_database().
        # Do not perform SQLite-only PRAGMA inspection or duplicate migration here.

        _exec(connection, """
            CREATE INDEX IF NOT EXISTS idx_auth_tokens_type_expiry
            ON auth_security_tokens(token_type, expires_at)
        """)
        _exec(connection, """
            CREATE INDEX IF NOT EXISTS idx_auth_tokens_user
            ON auth_security_tokens(user_id)
        """)
        _exec(connection, """
            CREATE INDEX IF NOT EXISTS idx_auth_rate_blocked
            ON auth_rate_limits(blocked_until)
        """)

        connection.commit()

    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


# =========================================================
# SECURITY TOKEN STORAGE
# =========================================================

def store_token(
    token,
    token_type,
    expires_at,
    user_id=None,
    created_by_user_id=None,
    metadata_json=None,
):
    _validate_token_type(token_type)
    token_hash = _hash_identifier(token)
    expiry = _timestamp(expires_at)

    if metadata_json is not None and not isinstance(metadata_json, str):
        raise ValueError("metadata_json must be a string or None.")

    connection = _security_connection()
    try:
        _begin(connection)
        query = """
            INSERT INTO auth_security_tokens (
                token_hash, token_type, user_id, created_by_user_id,
                created_at, expires_at, metadata_json
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """
        if _USE_POSTGRES:
            query += " RETURNING id"

        cursor = _exec(connection, query, (
            token_hash,
            token_type,
            user_id,
            created_by_user_id,
            _timestamp(),
            expiry,
            metadata_json,
        ))
        token_id = _lastrowid(connection, cursor, "auth_security_tokens")
        connection.commit()
        return token_id
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def consume_token(token, token_type):
    _validate_token_type(token_type)
    token_hash = _hash_identifier(token)
    now = _timestamp()
    connection = _security_connection()

    try:
        _begin(connection)
        row = _fetchone(connection, """
            SELECT *
            FROM auth_security_tokens
            WHERE token_hash = %s
              AND token_type = %s
              AND consumed_at IS NULL
              AND revoked_at IS NULL
              AND expires_at > %s
        """, (token_hash, token_type, now))

        if row is None:
            connection.rollback()
            return None

        cursor = _exec(connection, """
            UPDATE auth_security_tokens
            SET consumed_at = %s
            WHERE id = %s
              AND consumed_at IS NULL
              AND revoked_at IS NULL
              AND expires_at > %s
        """, (now, row["id"], now))

        if cursor.rowcount != 1:
            connection.rollback()
            return None

        connection.commit()
        return dict(row)
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def revoke_token(token, token_type):
    _validate_token_type(token_type)
    token_hash = _hash_identifier(token)
    connection = _security_connection()

    try:
        _begin(connection)
        cursor = _exec(connection, """
            UPDATE auth_security_tokens
            SET revoked_at = %s
            WHERE token_hash = %s
              AND token_type = %s
              AND consumed_at IS NULL
              AND revoked_at IS NULL
        """, (_timestamp(), token_hash, token_type))
        connection.commit()
        return cursor.rowcount == 1
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def revoke_user_tokens(user_id, token_type=None):
    if token_type is not None:
        _validate_token_type(token_type)

    connection = _security_connection()
    try:
        _begin(connection)
        if token_type is None:
            cursor = _exec(connection, """
                UPDATE auth_security_tokens
                SET revoked_at = %s
                WHERE user_id = %s
                  AND consumed_at IS NULL
                  AND revoked_at IS NULL
            """, (_timestamp(), user_id))
        else:
            cursor = _exec(connection, """
                UPDATE auth_security_tokens
                SET revoked_at = %s
                WHERE user_id = %s
                  AND token_type = %s
                  AND consumed_at IS NULL
                  AND revoked_at IS NULL
            """, (_timestamp(), user_id, token_type))

        connection.commit()
        return cursor.rowcount
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


# =========================================================
# SESSION VERSION MANAGEMENT
# Preserve the existing shared-database implementation.
# =========================================================

def increment_session_version(user_id):
    connection = get_connection()
    try:
        cursor = _exec(connection, """
            UPDATE users
            SET session_version = COALESCE(session_version, 0) + 1
            WHERE id = %s
              AND is_active = 1
              AND is_deleted = 0
        """, (user_id,))

        if cursor.rowcount != 1:
            connection.rollback()
            return None

        row = _fetchone(connection, """
            SELECT session_version
            FROM users
            WHERE id = %s
        """, (user_id,))

        connection.commit()
        return int(row["session_version"] or 0) if row else None
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def get_session_version(user_id):
    connection = get_connection()
    try:
        row = _fetchone(connection, """
            SELECT COALESCE(session_version, 0) AS session_version
            FROM users
            WHERE id = %s
        """, (user_id,))
        return int(row["session_version"] or 0) if row else None
    finally:
        connection.close()


# =========================================================
# RATE LIMIT CHECKING
# =========================================================

def check_rate_limit(
    scope,
    subject,
    max_attempts=5,
    window_seconds=900,
    block_seconds=900,
):
    if not isinstance(scope, str) or not scope.strip():
        raise ValueError("A valid rate-limit scope is required.")
    _validate_rate_limit_settings(max_attempts, window_seconds, block_seconds)

    subject_hash = _hash_identifier(subject)
    now = _now()
    now_text = now.isoformat()
    connection = _security_connection()

    try:
        _begin(connection)

        # Ensure the row exists. The unique key handles concurrent first requests.
        _exec(connection, """
            INSERT INTO auth_rate_limits (
                scope, subject_hash, window_started_at, attempts,
                blocked_until, updated_at
            )
            VALUES (%s, %s, %s, 0, NULL, %s)
            ON CONFLICT (scope, subject_hash) DO NOTHING
        """, (scope, subject_hash, now_text, now_text))

        row = _locked_rate_limit_row(connection, scope, subject_hash)
        if row is None:
            raise RuntimeError("Unable to initialize rate-limit record.")

        if row["blocked_until"]:
            blocked_until = datetime.fromisoformat(row["blocked_until"])
            if blocked_until > now:
                connection.commit()
                return {
                    "allowed": False,
                    "retry_after_seconds": max(
                        1, int((blocked_until - now).total_seconds())
                    ),
                }

        window_started = datetime.fromisoformat(row["window_started_at"])
        attempts = int(row["attempts"])

        if (now - window_started).total_seconds() >= window_seconds:
            attempts = 0
            window_started = now
            _exec(connection, """
                UPDATE auth_rate_limits
                SET attempts = 0,
                    window_started_at = %s,
                    blocked_until = NULL,
                    updated_at = %s
                WHERE scope = %s AND subject_hash = %s
            """, (now_text, now_text, scope, subject_hash))

        if attempts >= max_attempts:
            blocked_until = now + timedelta(seconds=block_seconds)
            _exec(connection, """
                UPDATE auth_rate_limits
                SET blocked_until = %s, updated_at = %s
                WHERE scope = %s AND subject_hash = %s
            """, (blocked_until.isoformat(), now_text, scope, subject_hash))
            connection.commit()
            return {
                "allowed": False,
                "retry_after_seconds": block_seconds,
            }

        connection.commit()
        return {"allowed": True, "retry_after_seconds": 0}
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


# =========================================================
# RATE LIMIT FAILURE RECORDING
# =========================================================

def record_rate_limit_failure(
    scope,
    subject,
    max_attempts=5,
    window_seconds=900,
    block_seconds=900,
):
    if not isinstance(scope, str) or not scope.strip():
        raise ValueError("A valid rate-limit scope is required.")
    _validate_rate_limit_settings(max_attempts, window_seconds, block_seconds)

    subject_hash = _hash_identifier(subject)
    now = _now()
    now_text = now.isoformat()
    connection = _security_connection()

    try:
        _begin(connection)

        # Insert-if-absent followed by a row lock prevents lost increments
        # when multiple requests fail for the same subject concurrently.
        _exec(connection, """
            INSERT INTO auth_rate_limits (
                scope, subject_hash, window_started_at, attempts,
                blocked_until, updated_at
            )
            VALUES (%s, %s, %s, 0, NULL, %s)
            ON CONFLICT (scope, subject_hash) DO NOTHING
        """, (scope, subject_hash, now_text, now_text))

        row = _locked_rate_limit_row(connection, scope, subject_hash)
        if row is None:
            raise RuntimeError("Unable to initialize rate-limit record.")

        window_started = datetime.fromisoformat(row["window_started_at"])
        if (now - window_started).total_seconds() >= window_seconds:
            attempts = 1
            window_started = now
        else:
            attempts = int(row["attempts"]) + 1

        blocked_until = None
        if attempts >= max_attempts:
            blocked_until = (now + timedelta(seconds=block_seconds)).isoformat()

        _exec(connection, """
            UPDATE auth_rate_limits
            SET window_started_at = %s,
                attempts = %s,
                blocked_until = %s,
                updated_at = %s
            WHERE scope = %s AND subject_hash = %s
        """, (
            window_started.isoformat(),
            attempts,
            blocked_until,
            now_text,
            scope,
            subject_hash,
        ))

        connection.commit()
        return {
            "attempts": attempts,
            "blocked": blocked_until is not None,
        }
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


# =========================================================
# RATE LIMIT RESET
# =========================================================

def clear_rate_limit(scope, subject):
    if not isinstance(scope, str) or not scope.strip():
        raise ValueError("A valid rate-limit scope is required.")

    subject_hash = _hash_identifier(subject)
    connection = _security_connection()
    try:
        _begin(connection)
        cursor = _exec(connection, """
            DELETE FROM auth_rate_limits
            WHERE scope = %s AND subject_hash = %s
        """, (scope, subject_hash))
        connection.commit()
        return cursor.rowcount > 0
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


# =========================================================
# EXPIRED RECORD CLEANUP
# =========================================================

def cleanup_expired_security_records():
    now = _timestamp()
    old_rate_limit_cutoff = _timestamp(_now() - timedelta(days=2))
    connection = _security_connection()

    try:
        _begin(connection)
        token_cursor = _exec(connection, """
            DELETE FROM auth_security_tokens
            WHERE expires_at < %s
               OR consumed_at IS NOT NULL
               OR revoked_at IS NOT NULL
        """, (now,))

        rate_cursor = _exec(connection, """
            DELETE FROM auth_rate_limits
            WHERE blocked_until IS NOT NULL
              AND blocked_until < %s
              AND updated_at < %s
        """, (now, old_rate_limit_cutoff))

        connection.commit()
        return {
            "security_tokens_removed": token_cursor.rowcount,
            "rate_limit_records_removed": rate_cursor.rowcount,
        }
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
