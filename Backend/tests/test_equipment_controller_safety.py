"""Safety dispatch regression tests: delivery truth, priority and reset latch."""
import os
import tempfile

import pytest

import database
from equipment_controller import EquipmentController, PermissionDenied


class RecordingIoT:
    def __init__(self, results=None):
        self.results = list(results or [True])
        self.intents = []

    def relay(self, intent):
        self.intents.append(intent)
        return self.results.pop(0) if self.results else False


@pytest.fixture
def isolated_database():
    with tempfile.TemporaryDirectory() as temp:
        original = getattr(database, "_DB_PATH", None)
        original_path = database.DATABASE_PATH
        database._DB_PATH = os.path.join(temp, "safety.db")
        database.DATABASE_PATH = database.Path(database._DB_PATH)
        database.initialize_database()
        try:
            yield
        finally:
            database.DATABASE_PATH = original_path
            if original is not None:
                database._DB_PATH = original


def test_automatic_warning_and_critical_do_not_require_fake_admin(isolated_database):
    layer = RecordingIoT([True, True])
    controller = EquipmentController(iot_layer=layer)

    warning = controller.on_status("WARNING")
    critical = controller.on_status("CRITICAL")

    assert warning["intent"] == "DE_RATE" and warning["delivered"] is True
    assert critical["intent"] == "SHUTDOWN" and critical["delivered"] is True
    assert layer.intents == ["DE_RATE", "SHUTDOWN"]


def test_false_delivery_is_not_reported_as_success(isolated_database):
    layer = RecordingIoT([False, False, False])
    controller = EquipmentController(iot_layer=layer, max_retries=3, retry_delay_s=0)

    result = controller.dispatch("SHUTDOWN", status="CRITICAL", session={"role": "ADMIN", "username": "test"})

    assert result["delivered"] is False
    assert layer.intents == ["SHUTDOWN", "SHUTDOWN", "SHUTDOWN"]


def test_missing_iot_layer_is_not_reported_as_delivered(isolated_database):
    controller = EquipmentController(iot_layer=None)
    result = controller.dispatch("SHUTDOWN", status="CRITICAL", session={"role": "ADMIN", "username": "test"})
    assert result["delivered"] is False


def test_critical_latch_rejects_warning_and_requires_authorized_reset(isolated_database):
    layer = RecordingIoT([True, True])
    controller = EquipmentController(iot_layer=layer)
    controller.on_status("CRITICAL")
    controller.on_status("WARNING")
    assert layer.intents == ["SHUTDOWN"]
    assert controller.latched_intent == "SHUTDOWN"

    with pytest.raises(PermissionDenied):
        controller.reset_critical_latch({"role": "OPERATOR", "username": "operator"})

    controller.on_status("NORMAL")
    result = controller.reset_critical_latch({"role": "MAINTENANCE_ENGINEER", "username": "engineer"})
    assert result["reset"] is True
    assert layer.intents == ["SHUTDOWN", "RUN"]
    assert controller.latched_intent == "RUN"


def test_failed_manual_reset_keeps_critical_latch(isolated_database):
    layer = RecordingIoT([True, False, False, False])
    controller = EquipmentController(iot_layer=layer, max_retries=3, retry_delay_s=0)
    controller.on_status("CRITICAL")
    controller.on_status("NORMAL")

    result = controller.reset_critical_latch({"role": "ADMIN", "username": "admin"})
    assert result["reset"] is False
    assert result["reason"] == "run_command_not_delivered"
    assert controller.latched_intent == "SHUTDOWN"
    assert controller.latched_status == "CRITICAL"


def test_control_signal_insert_uses_postgres_compatible_database_adapter(monkeypatch):
    class FakeCursor:
        def fetchone(self):
            return {"id": 73}

    class FakeConnection:
        def commit(self):
            pass
        def rollback(self):
            pass
        def close(self):
            pass

    captured = {}
    monkeypatch.setattr(database, "_USE_POSTGRES", True)
    monkeypatch.setattr(database, "get_connection", lambda: FakeConnection())
    monkeypatch.setattr(
        database,
        "_exec",
        lambda conn, query, params: (captured.update(query=query, params=params) or FakeCursor()),
    )
    controller = EquipmentController()
    control_id = controller._save_control_signal(
        "SHUTDOWN", "CRITICAL", 3, "default", {}, None,
    )
    assert control_id == 73
    assert "RETURNING id" in captured["query"]
    assert "%s" in captured["query"]


def test_unknown_status_fails_toward_warning(isolated_database):
    layer = RecordingIoT([True])
    controller = EquipmentController(iot_layer=layer)
    result = controller.on_status("UNAVAILABLE")
    assert result["intent"] == "DE_RATE"
    assert result["status"] == "WARNING"
    assert controller.observed_status == "WARNING"
