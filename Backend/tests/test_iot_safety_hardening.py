"""Regression tests for fail-safe GPIO reporting and desired-state queue replay."""
import os
import tempfile
from types import SimpleNamespace

import pytest

import database
import iot_layer
import lcd_relay_module


@pytest.fixture
def isolated_database():
    with tempfile.TemporaryDirectory() as temp:
        original_path = database.DATABASE_PATH
        original_legacy = getattr(database, "_DB_PATH", None)
        database.DATABASE_PATH = database.Path(os.path.join(temp, "iot-safety.db"))
        if original_legacy is not None:
            database._DB_PATH = str(database.DATABASE_PATH)
        database.initialize_database()
        try:
            yield
        finally:
            database.DATABASE_PATH = original_path
            if original_legacy is not None:
                database._DB_PATH = original_legacy


def test_queue_keeps_only_latest_undelivered_desired_state(isolated_database):
    database.save_edge_device("device-1", "HTTP")
    database.queue_control_signal("device-1", "RUN", 1)
    database.queue_control_signal("device-1", "DE_RATE", 2)
    database.queue_control_signal("device-1", "SHUTDOWN", 3)

    queued = database.get_queued_signals("device-1")
    assert [item["intent"] for item in queued] == ["SHUTDOWN"]


def test_successful_new_state_clears_pending_queue(isolated_database):
    database.save_edge_device("device-1", "HTTP")
    database.queue_control_signal("device-1", "RUN", 1)
    database.queue_control_signal("device-1", "SHUTDOWN", 3)

    pending = database.get_queued_signals("device-1")
    assert len(pending) == 1
    assert database.delete_queued_signal(pending[0]["id"]) is True
    assert database.get_queued_signals("device-1") == []


def test_ack_classifier_requires_explicit_success():
    make_ack = lambda state: iot_layer.Ack("device-1", "RUN", "now", state)

    assert not iot_layer.IoTIntegrationLayer._ack_was_delivered(make_ack("SENT"))
    assert iot_layer.IoTIntegrationLayer._ack_was_delivered(make_ack("GPIO_COMMAND_ISSUED:RUN"))
    assert iot_layer.IoTIntegrationLayer._ack_was_delivered(make_ack("ACKNOWLEDGED"))
    for state in ("", "SHADOW_ONLY", "UNKNOWN", "DISCONNECTED", "ERROR: bad", "FAILED", "REJECTED", "ACTUATED:RUN"):
        assert not iot_layer.IoTIntegrationLayer._ack_was_delivered(make_ack(state))


def test_shadow_only_relay_is_not_queued_as_a_transient_delivery(monkeypatch):
    layer = iot_layer.IoTIntegrationLayer()

    class ShadowDevice:
        def send_command(self, intent):
            return iot_layer.Ack("device-1", intent, "now", "SHADOW_ONLY")

    layer._devices["device-1"] = ShadowDevice()
    layer._credentials["device-1"] = "credential"
    layer._authenticated["device-1"] = True

    deleted = []
    queued = []
    monkeypatch.setattr(iot_layer, "get_queued_signals", lambda *a, **k: [])
    monkeypatch.setattr(
        iot_layer,
        "delete_queued_signal",
        lambda queue_id: deleted.append(queue_id) or True,
    )
    monkeypatch.setattr(
        layer,
        "_queue_signal",
        lambda device_id, intent: queued.append((device_id, intent)),
    )

    assert layer.relay("SHUTDOWN", device_id="device-1") is False
    assert queued == []
    assert deleted == []


def test_flush_queue_sends_only_newest_legacy_pending_state(monkeypatch):
    layer = iot_layer.IoTIntegrationLayer()
    sent = []

    class Device:
        def send_command(self, intent):
            sent.append(intent)
            return iot_layer.Ack("device-1", intent, "now", "GPIO_COMMAND_ISSUED:" + intent)

    layer._devices["device-1"] = Device()
    layer._credentials["device-1"] = "credential"
    layer._authenticated["device-1"] = True

    monkeypatch.setattr(
        iot_layer,
        "get_queued_signals",
        lambda *args, **kwargs: [
            {"id": 2, "intent": "SHUTDOWN", "queued_at": None},
            {"id": 1, "intent": "RUN", "queued_at": None},
        ],
    )
    acknowledged = []
    monkeypatch.setattr(
        iot_layer,
        "acknowledge_control_signal_and_supersede_older",
        lambda device_id, queue_id: acknowledged.append((device_id, queue_id)) or True,
    )

    layer._flush_queue("device-1")

    assert sent == ["SHUTDOWN"]
    assert acknowledged == [("device-1", 2)]


def test_shadow_only_ack_is_not_reported_as_delivery(monkeypatch):
    class ShadowActuator:
        def actuate(self, intent):
            return {
                "intent": intent,
                "hardware_ready": False,
                "gpio_command_issued": False,
            }

        def emergency_stop(self):
            return {}

        def close(self):
            pass

    adapter = lcd_relay_module.LCDRelayEdgeAdapter("lcd-relay-01", ShadowActuator())
    assert adapter.connect().success
    ack = adapter.send_command("SHUTDOWN")
    assert ack.equipment_state == "SHADOW_ONLY"
    assert not iot_layer.IoTIntegrationLayer._ack_was_delivered(ack)


class FakeGPIO:
    BCM = 11
    OUT = 1
    HIGH = 1
    LOW = 0

    def __init__(self, fail_setup_pin=None, fail_output_pin=None):
        self.fail_setup_pin = fail_setup_pin
        self.fail_output_pin = fail_output_pin
        self.setup_pins = []
        self.outputs = []
        self.cleaned = []

    def setmode(self, mode):
        pass

    def setwarnings(self, enabled):
        pass

    def setup(self, pin, mode, initial=None):
        if pin == self.fail_setup_pin:
            raise RuntimeError("setup failure")
        self.setup_pins.append(pin)

    def output(self, pin, level):
        self.outputs.append((pin, level))
        if pin == self.fail_output_pin:
            raise RuntimeError("output failure")

    def cleanup(self, pins=None):
        self.cleaned.append(pins)


def test_partial_gpio_setup_disables_physical_actuation(monkeypatch):
    gpio = FakeGPIO(fail_setup_pin=2)
    monkeypatch.setattr(lcd_relay_module, "RELAY_AVAILABLE", True)
    monkeypatch.setattr(lcd_relay_module, "_GPIO", gpio)

    relay = lcd_relay_module.RelayModule(
        pins=[1, 2],
        channel_names=["MAIN", "DERATE"],
    )

    assert relay.hardware_ready is False
    before = len(gpio.outputs)
    assert relay.apply_state({"MAIN": True}) is False
    assert len(gpio.outputs) == before
    relay.close()
    assert gpio.cleaned


def test_gpio_command_success_survives_lcd_failure(monkeypatch):
    gpio = FakeGPIO()
    monkeypatch.setattr(lcd_relay_module, "RELAY_AVAILABLE", True)
    monkeypatch.setattr(lcd_relay_module, "_GPIO", gpio)

    relay = lcd_relay_module.RelayModule(
        pins=[1, 2],
        channel_names=["MAIN", "DERATE"],
    )

    class BrokenLCD:
        fail = False

        def show_status(self, *args):
            if self.fail:
                raise OSError("LCD disconnected")

        def render(self):
            return []

        def close(self):
            pass

    broken_lcd = BrokenLCD()
    actuator = lcd_relay_module.LCDRelayActuator(
        lcd=broken_lcd,
        relay=relay,
    )
    broken_lcd.fail = True
    result = actuator.actuate("SHUTDOWN")

    assert result["hardware_ready"] is True
    assert result["gpio_command_issued"] is True
    assert result["lcd_updated"] is False
    assert result["physical_outcome_verified"] is False

    adapter = lcd_relay_module.LCDRelayEdgeAdapter("lcd-relay-01", actuator)
    adapter.connect()
    ack = adapter.send_command("SHUTDOWN")
    assert ack.equipment_state == "GPIO_COMMAND_ISSUED:SHUTDOWN"
    assert iot_layer.IoTIntegrationLayer._ack_was_delivered(ack)
    actuator.close()


def test_partial_gpio_output_failure_attempts_all_off(monkeypatch):
    gpio = FakeGPIO(fail_output_pin=2)
    monkeypatch.setattr(lcd_relay_module, "RELAY_AVAILABLE", True)
    monkeypatch.setattr(lcd_relay_module, "_GPIO", gpio)

    relay = lcd_relay_module.RelayModule(
        pins=[1, 2],
        channel_names=["MAIN", "DERATE"],
    )
    assert relay.hardware_ready is True

    with pytest.raises(RuntimeError):
        relay.apply_state({"MAIN": True, "DERATE": True})

    # The failure handler attempts to de-energize every configured channel.
    assert (1, gpio.HIGH) in gpio.outputs
    assert (2, gpio.HIGH) in gpio.outputs
    assert relay.hardware_ready is False
    output_count = len(gpio.outputs)
    assert relay.apply_state({"MAIN": True}) is False
    assert len(gpio.outputs) == output_count
    relay.close()


def test_startup_all_off_failure_keeps_adapter_in_shadow_mode(monkeypatch):
    gpio = FakeGPIO(fail_output_pin=1)
    monkeypatch.setattr(lcd_relay_module, "RELAY_AVAILABLE", True)
    monkeypatch.setattr(lcd_relay_module, "_GPIO", gpio)

    relay = lcd_relay_module.RelayModule(
        pins=[1, 2],
        channel_names=["MAIN", "DERATE"],
    )

    class LCD:
        def show_status(self, *args):
            pass

        def render(self):
            return []

        def close(self):
            pass

    actuator = lcd_relay_module.LCDRelayActuator(lcd=LCD(), relay=relay)
    assert relay.hardware_ready is False

    adapter = lcd_relay_module.LCDRelayEdgeAdapter("lcd-relay-01", actuator)
    assert adapter.connect().success
    assert adapter.send_command("SHUTDOWN").equipment_state == "SHADOW_ONLY"
    actuator.close()


def test_actuator_close_cleans_relay_even_if_emergency_stop_fails():
    class BrokenRelay:
        hardware_ready = True

        def __init__(self):
            self.calls = 0

        def all_off(self):
            self.calls += 1
            if self.calls > 1:
                raise RuntimeError("relay failure")

        def close(self):
            self.closed = True

        def get_state(self):
            return {}

    class LCD:
        def show_status(self, *args):
            pass

        def render(self):
            return []

        def close(self):
            self.closed = True

    relay = BrokenRelay()
    lcd = LCD()
    actuator = lcd_relay_module.LCDRelayActuator(lcd=lcd, relay=relay)
    actuator.close()
    assert getattr(relay, "closed", False)
    assert getattr(lcd, "closed", False)



def test_marking_delivered_row_preserves_newer_pending_desired_state(isolated_database):
    database.save_edge_device("device-1", "HTTP")
    old_id = database.queue_control_signal("device-1", "RUN", 1)
    assert database.mark_signal_delivered(old_id) is True
    new_id = database.queue_control_signal("device-1", "SHUTDOWN", 3)

    pending = database.get_queued_signals("device-1")
    assert [row["id"] for row in pending] == [new_id]
    assert [row["intent"] for row in pending] == ["SHUTDOWN"]


def test_replay_acknowledges_only_selected_row_when_newer_command_arrives(isolated_database):
    database.save_edge_device("device-1", "HTTP")
    old_id = database.queue_control_signal("device-1", "RUN", 1)
    sent = []

    class Device:
        def send_command(self, intent):
            sent.append(intent)
            # Simulate a different worker adding a newer desired state while
            # the older replay is in flight.
            database.queue_control_signal("device-1", "SHUTDOWN", 3)
            return iot_layer.Ack(
                "device-1", intent, "now",
                "GPIO_COMMAND_ISSUED:" + intent,
            )

    layer = iot_layer.IoTIntegrationLayer()
    layer._devices["device-1"] = Device()
    layer._credentials["device-1"] = "credential"
    layer._authenticated["device-1"] = True

    layer._flush_queue("device-1")

    assert sent == ["RUN"]
    pending = database.get_queued_signals("device-1")
    assert len(pending) == 1
    assert pending[0]["intent"] == "SHUTDOWN"
    assert pending[0]["id"] != old_id

def test_queue_inspection_failure_blocks_non_shutdown_command(monkeypatch):
    layer = iot_layer.IoTIntegrationLayer()
    sent = []

    class Device:
        def send_command(self, intent):
            sent.append(intent)
            return iot_layer.Ack("device-1", intent, "now", "GPIO_COMMAND_ISSUED:" + intent)

    layer._devices["device-1"] = Device()
    layer._credentials["device-1"] = "credential"
    layer._authenticated["device-1"] = True

    def fail_queue_read(*args, **kwargs):
        raise RuntimeError("database read unavailable")

    queued = []
    monkeypatch.setattr(iot_layer, "get_queued_signals", fail_queue_read)
    monkeypatch.setattr(
        layer,
        "_queue_signal",
        lambda device_id, intent: queued.append((device_id, intent)),
    )

    assert layer.relay("RUN", device_id="device-1") is False
    assert sent == []
    assert queued == []


def test_queue_inspection_failure_still_issues_and_persists_shutdown(monkeypatch):
    layer = iot_layer.IoTIntegrationLayer()
    sent = []

    class Device:
        def send_command(self, intent):
            sent.append(intent)
            return iot_layer.Ack("device-1", intent, "now", "GPIO_COMMAND_ISSUED:" + intent)

    layer._devices["device-1"] = Device()
    layer._credentials["device-1"] = "credential"
    layer._authenticated["device-1"] = True

    def fail_queue_read(*args, **kwargs):
        raise RuntimeError("database read unavailable")

    queued = []
    monkeypatch.setattr(iot_layer, "get_queued_signals", fail_queue_read)
    monkeypatch.setattr(
        layer,
        "_queue_signal",
        lambda device_id, intent: queued.append((device_id, intent)),
    )

    assert layer.relay("SHUTDOWN", device_id="device-1") is True
    assert sent == ["SHUTDOWN"]
    assert queued == [("device-1", "SHUTDOWN")]



def _insert_legacy_queue_row(device_id, intent, priority):
    conn = database.get_connection()
    try:
        cur = database._exec(conn, """
            INSERT INTO control_signal_queue (
                device_id, intent, priority, queued_at
            ) VALUES (%s, %s, %s, %s)
        """, (device_id, intent, priority, database.current_timestamp()))
        row_id = cur.lastrowid if not database._USE_POSTGRES else database._lastrowid(conn, cur)
        conn.commit()
        return row_id
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def test_replay_success_retires_legacy_older_rows_and_preserves_newer(isolated_database, monkeypatch):
    database.save_edge_device("device-1", "HTTP")
    old_run = _insert_legacy_queue_row("device-1", "RUN", 1)
    selected_shutdown = _insert_legacy_queue_row("device-1", "SHUTDOWN", 3)

    layer = iot_layer.IoTIntegrationLayer()
    sent = []

    class Device:
        def send_command(self, intent):
            sent.append(intent)
            # A newer desired state arriving during send must survive cleanup.
            _insert_legacy_queue_row("device-1", "DE_RATE", 2)
            return iot_layer.Ack("device-1", intent, "now", "GPIO_COMMAND_ISSUED:" + intent)

    layer._devices["device-1"] = Device()
    layer._credentials["device-1"] = "credential"
    layer._authenticated["device-1"] = True

    layer._flush_queue("device-1")

    pending = database.get_queued_signals("device-1")
    assert sent == ["SHUTDOWN"]
    assert [row["intent"] for row in pending] == ["DE_RATE"]
    assert pending[0]["id"] > selected_shutdown > old_run


def test_expired_newest_replay_retires_older_legacy_rows(isolated_database):
    database.save_edge_device("device-1", "HTTP")
    _insert_legacy_queue_row("device-1", "RUN", 1)
    newest = _insert_legacy_queue_row("device-1", "SHUTDOWN", 3)
    conn = database.get_connection()
    try:
        database._exec(conn, "UPDATE control_signal_queue SET queued_at = %s WHERE id = %s", ("2000-01-01T00:00:00+00:00", newest))
        conn.commit()
    finally:
        conn.close()

    layer = iot_layer.IoTIntegrationLayer()
    sent = []

    class Device:
        def send_command(self, intent):
            sent.append(intent)
            return iot_layer.Ack("device-1", intent, "now", "GPIO_COMMAND_ISSUED:" + intent)

    layer._devices["device-1"] = Device()
    layer._credentials["device-1"] = "credential"
    layer._authenticated["device-1"] = True
    layer._flush_queue("device-1")

    assert sent == []
    assert database.get_queued_signals("device-1") == []
