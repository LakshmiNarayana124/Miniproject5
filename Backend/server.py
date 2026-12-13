
# -*- coding: utf-8 -*-
"""
INTELLIWATCH — FastAPI Server

Handles:
- Authentication and role-protected sensor endpoints
- Hardware IoT ingestion and sensor streaming
- Control signals and status streaming
- ML and learning endpoints
- 3D explorer and history
- Equipment vision and object detection
- Calibration and audit
- Feedback and leaderboard

Hardware readings are accepted only through the validated IoT layer.
Simulation and Offline Demo remain separate frontend environments.
"""

import asyncio
import json
import logging
import os
import random as _random
import threading
import time

from copy import deepcopy
from typing import Optional, List

from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    WebSocket,
    WebSocketDisconnect,
    status,
    UploadFile,
    File,
    Form,
    Header,
    Query,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field

from auth import (
    auth_router,
    require_roles,
    get_current_user,
    initialize_auth_security,
)

from chatbot_api import router as chatbot_router
from industry_network_api import router as industry_network_router, initialize_industry_network

import database
import obs_service

from vision_service import (
    analyse_equipment_image_async,
    MAX_IMAGE_SIZE,
)

from equipment_detection_service import (
    detect_objects_async,
    MAX_FRAME_SIZE,
)


logger = logging.getLogger("intelliwatch.server")

# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="IntelliWatch – Real-Time Anomaly Detection",
    version="2.0.0",
)

_raw_origins = os.environ.get(
    "INTELLIWATCH_CORS_ORIGINS",
    "",
)

_extra_origins = [
    origin.strip()
    for origin in _raw_origins.split(",")
    if origin.strip()
]

_allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://localhost:5173",
    "https://127.0.0.1:5173",
    "https://localhost:4173",
    "https://127.0.0.1:4173",
] + _extra_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(chatbot_router)
app.include_router(industry_network_router)


# ============================================================
# GLOBAL SINGLETONS
# ============================================================

_controller = None
_iot_layer = None
_lcd_relay_adapter = None
_learning_system = None
_brain = None
_app_loop = None

_status_clients: set = set()
_sensor_clients: list = []

_brain_lock = threading.Lock()

_assessment_lock = threading.Lock()
_latest_assessments = {}

# Non-critical web delivery cadence only. Physical sensor acquisition,
# edge inference, device polling, and critical event handling are unchanged.
RESOURCE_PROFILES = {
    "light": {"status_stream_seconds": 10, "dashboard_poll_ms": 5000},
    "medium": {"status_stream_seconds": 5, "dashboard_poll_ms": 3000},
}
_active_resource_profile = "light"

try:
    SENSOR_STALE_SECONDS = max(
        3.0,
        float(
            os.environ.get(
                "INTELLIWATCH_SENSOR_STALE_SECONDS",
                "10",
            )
        ),
    )
except (TypeError, ValueError):
    SENSOR_STALE_SECONDS = 10.0


EXPECTED_SENSORS = (
    "vibration",
    "temperature",
    "current",
)

DEFAULT_SENSOR_UNITS = {
    "vibration": "g",
    "temperature": "°C",
    "current": "A",
}

VALID_SENSOR_QUALITIES = {
    "GOOD",
    "VALID",
    "WARNING",
    "DEGRADED",
}


# ============================================================
# HARDWARE SENSOR HELPERS
# ============================================================

def _unavailable_sensor_record(unit):
    return {
        "value": None,
        "unit": unit,
        "quality": "UNAVAILABLE",
        "metadata": {
            "source": "hardware",
        },
        "source": "hardware",
    }


def _get_hardware_snapshot():
    """
    Return the latest validated IoT hardware snapshot.

    A stale reading is not treated as a current reading.
    No synthetic or fallback values are generated here.
    """

    if _iot_layer is None:
        return None

    try:
        return _iot_layer.get_latest_sensor_snapshot(
            max_age_seconds=SENSOR_STALE_SECONDS,
        )
    except Exception:
        return None


def _get_snapshot_record(snapshot, sensor_key):
    """
    Return a sensor record while preserving its real value and unit.

    Missing, invalid, stale, or unavailable measurements are returned
    as None rather than being substituted with artificial values.
    """

    unit = DEFAULT_SENSOR_UNITS[sensor_key]

    if not isinstance(snapshot, dict):
        return _unavailable_sensor_record(unit)

    record = snapshot.get(sensor_key)

    if not isinstance(record, dict):
        return _unavailable_sensor_record(unit)

    value = record.get("value")
    quality = str(
        record.get("quality", "UNAVAILABLE")
    ).upper()

    if (
        value is None
        or quality not in VALID_SENSOR_QUALITIES
    ):
        result = _unavailable_sensor_record(
            record.get("unit") or unit
        )

        if quality in {"ERROR", "UNAVAILABLE"}:
            result["quality"] = quality

        return result

    metadata = record.get("metadata", {})

    if not isinstance(metadata, dict):
        metadata = {}

    result = deepcopy(record)

    result["value"] = float(value)
    result["unit"] = record.get("unit") or unit
    result["quality"] = quality
    result["metadata"] = deepcopy(metadata)
    result["metadata"]["source"] = "hardware"
    result["source"] = "hardware"

    return result


def _build_sensor_stream_payload(snapshot):
    """Build the frontend-compatible sensor streaming payload."""

    now_ms = int(time.time() * 1000)

    if snapshot:
        try:
            timestamp_ms = int(
                float(snapshot.get("timestamp", time.time())) * 1000
            )
        except (TypeError, ValueError):
            timestamp_ms = now_ms

        device_id = snapshot.get("device_id")
        status_value = "ok"
    else:
        timestamp_ms = now_ms
        device_id = None
        status_value = "unavailable"

    records = {
        key: _get_snapshot_record(snapshot, key)
        for key in EXPECTED_SENSORS
    }

    if not any(
        record.get("value") is not None
        for record in records.values()
    ):
        status_value = "unavailable"

    payload = {
        "ts": timestamp_ms,
        "timestamp": timestamp_ms / 1000,
        "source": "hardware",
        "device_id": device_id,
        "status": status_value,
        "vibration": records["vibration"],
        "temperature": records["temperature"],
        "current": records["current"],
    }

    return payload


def _unavailable_assessment(message=None):
    """Structured unavailable response when no assessment exists."""

    return {
        "success": False,
        "message": message or (
            "Awaiting valid hardware sensor readings. "
            "No synthetic values were substituted."
        ),
        "sensor_readings_saved": 0,
        "sensor_statuses": {
            "vibration": "UNAVAILABLE",
            "temperature": "UNAVAILABLE",
            "current": "UNAVAILABLE",
        },
        "overall_system_status": "UNAVAILABLE",
    }


# ============================================================
# IOT-TO-BRAIN INFERENCE CALLBACK
# ============================================================

def _handle_iot_inference_payload(device_id, raw_payload):
    """
    Process a validated hardware payload exactly once after ingestion.
    """

    if _brain is None:
        return

    try:
        if not isinstance(raw_payload, bytes):
            raise ValueError(
                "IoT payload must be bytes."
            )

        decoded = json.loads(
            raw_payload.decode("utf-8")
        )

        if not isinstance(decoded, dict):
            raise ValueError(
                "IoT payload must contain a JSON object."
            )

        source_readings = decoded.get(
            "readings",
            decoded,
        )

        if not isinstance(source_readings, dict):
            raise ValueError(
                "Sensor readings must be a JSON object."
            )

        readings = {}

        for sensor_key in EXPECTED_SENSORS:
            record = source_readings.get(sensor_key)

            if not isinstance(record, dict):
                continue

            clean_record = deepcopy(record)

            metadata = clean_record.get(
                "metadata",
                {},
            )

            if not isinstance(metadata, dict):
                metadata = {}

            metadata["source"] = "hardware"

            clean_record["metadata"] = metadata
            clean_record["source"] = "hardware"

            readings[sensor_key] = clean_record

        if not readings:
            raise ValueError(
                "No recognised sensor records were received."
            )

        with _brain_lock:
            result = _brain.run_cycle(
                mode="automatic",
                readings=readings,
            )

        with _assessment_lock:
            _latest_assessments[device_id] = {
                "processed_at": time.time(),
                "result": result,
            }

        logger_message = (
            result.get("overall_system_status", "UNKNOWN")
            if isinstance(result, dict)
            else "UNKNOWN"
        )

        print(
            f"[IoT] Brain processed hardware snapshot "
            f"from '{device_id}': {logger_message}"
        )

        # Act on the detected anomaly, not merely read it: map the brain's
        # system status to a control signal and dispatch it so the relays and
        # LCD respond automatically. Deduplicate against the latest observed
        # status, not the CRITICAL latch (which intentionally remains latched
        # after a NORMAL reading until an authorized manual reset).
        raw_status = str(logger_message or "UNKNOWN").strip().upper()
        safety_status = raw_status if raw_status in ("NORMAL", "WARNING", "CRITICAL") else "WARNING"
        if safety_status != raw_status:
            print(
                f"[IoT] Non-actionable inference status '{raw_status}' mapped to WARNING safety response."
            )

        if (
            _controller is not None
            and safety_status != _controller.observed_status
        ):
            try:
                _controller.on_status(
                    safety_status,
                    trace=result,
                )
                obs_service.set_current_status(
                    safety_status,
                    _controller.latched_intent,
                )
                if _app_loop is not None and _app_loop.is_running():
                    asyncio.run_coroutine_threadsafe(
                        _push_status_update(),
                        _app_loop,
                    )
            except Exception as act_error:
                print(
                    f"[IoT] Auto-actuation failed for "
                    f"'{device_id}': {act_error}"
                )

    except Exception as error:
        print(
            f"[IoT] Brain processing failed for "
            f"'{device_id}': {error}"
        )
        # A failed inference cycle must not be interpreted as NORMAL. Request
        # the warning response; a latched CRITICAL state still dominates it.
        if _controller is not None and _controller.observed_status != "WARNING":
            try:
                _controller.on_status("WARNING", trace={"reason": "inference_pipeline_error"})
                obs_service.set_current_status("WARNING", _controller.latched_intent)
                if _app_loop is not None and _app_loop.is_running():
                    asyncio.run_coroutine_threadsafe(_push_status_update(), _app_loop)
            except Exception as act_error:
                print(f"[IoT] Warning safety response failed for '{device_id}': {act_error}")


# ============================================================
# WEBSOCKET AUTHENTICATION
# ============================================================

WEBSOCKET_ALLOWED_ROLES = {
    "ADMIN",
    "OPERATOR",
    "MAINTENANCE_ENGINEER",
}


async def _authenticate_websocket(websocket):
    token = websocket.query_params.get("token")

    if not token:
        await websocket.close(
            code=1008,
            reason="Authentication required",
        )
        return None

    credentials = HTTPAuthorizationCredentials(
        scheme="Bearer",
        credentials=token,
    )

    try:
        user = await get_current_user(credentials)

    except HTTPException:
        await websocket.close(
            code=1008,
            reason="Invalid or expired authentication token",
        )
        return None

    except Exception:
        await websocket.close(
            code=1011,
            reason="Authentication service unavailable",
        )
        return None

    if user.get("role") not in WEBSOCKET_ALLOWED_ROLES:
        await websocket.close(
            code=1008,
            reason="Insufficient permissions",
        )
        return None

    return user


# ============================================================
# STARTUP / SHUTDOWN
# ============================================================

@app.on_event("startup")
async def startup():
    global _controller
    global _iot_layer
    global _lcd_relay_adapter
    global _learning_system
    global _brain
    global _app_loop

    _app_loop = asyncio.get_running_loop()
    database.initialize_database()
    initialize_industry_network()
    initialize_auth_security()

    global _active_resource_profile
    saved_profile = database.get_machine_config("web_iot_resource_profile")
    _active_resource_profile = (
        saved_profile if saved_profile in RESOURCE_PROFILES else "light"
    )

    print(
        "[startup] Authentication security storage ready"
    )

    try:
        from intelliwatch_brain import IntelliWatchBrain

        _brain = IntelliWatchBrain(
            auto_calibrate=False,
        )

        print("[startup] IntelliWatchBrain ready")

    except Exception as error:
        print(
            f"[startup] IntelliWatchBrain init warning: {error}"
        )

    try:
        from iot_layer import IoTIntegrationLayer

        _iot_layer = IoTIntegrationLayer(
            inference_callback=_handle_iot_inference_payload,
        )

        _iot_layer.start_heartbeat()

        print(
            "[startup] IoTIntegrationLayer ready "
            "with hardware inference callback"
        )

    except Exception as error:
        print(
            f"[startup] IoT layer init warning: {error}"
        )

    try:
        from equipment_controller import EquipmentController

        _controller = EquipmentController(
            iot_layer=_iot_layer
        )

        _controller.add_alert_listener(
            _broadcast_alert
        )

    except Exception as error:
        print(
            f"[startup] EquipmentController init warning: {error}"
        )

    try:
        from lcd_relay_module import (
            LCDRelayEdgeAdapter,
            create_lcd_relay_actuator,
        )

        # Flow 2 (app -> actuator): retain the local LCD + relay adapter in
        # the standard IoT registration path. The adapter reports SHADOW_ONLY
        # unless every configured GPIO output is ready.
        _lcd_relay_adapter = LCDRelayEdgeAdapter(
            device_id="lcd-relay-01",
            actuator=create_lcd_relay_actuator(),
        )

        _lcd_handshake = _iot_layer.register_device(
            _lcd_relay_adapter
        )

        if not _lcd_handshake.success:
            print(
                f"[startup] LCD+relay actuator registration failed: "
                f"{_lcd_handshake.reason}"
            )
        else:
            _iot_layer.authenticate(
                _lcd_handshake.device_id,
                _lcd_handshake.device_credential,
            )
            if _lcd_relay_adapter.actuator.relay.hardware_ready:
                print(
                    "[startup] LCD+relay adapter registered/authenticated; "
                    "GPIO outputs configured (physical load feedback unavailable)"
                )
            else:
                print(
                    "[startup] LCD+relay adapter registered/authenticated in "
                    "SHADOW_ONLY mode; physical GPIO actuation disabled"
                )
    except Exception as error:
        print(
            f"[startup] LCD+relay actuator init warning: {error}"
        )

    try:
        from learning_system import LearningSystem

        _learning_system = LearningSystem()

    except Exception as error:
        print(
            f"[startup] LearningSystem init warning: {error}"
        )

    try:
        from explorer_ml import train_explorer_model
        from model_registry import registry

        if registry.active_model("explorer") is None:
            train_explorer_model()

    except Exception as error:
        print(
            f"[startup] Explorer model init warning: {error}"
        )

    try:
        obs_service.check_model_degradation()
    except Exception as error:
        print(
            f"[startup] Model degradation check warning: {error}"
        )


@app.on_event("shutdown")
async def shutdown():
    if _iot_layer:
        try:
            _iot_layer.stop_heartbeat()
        except Exception:
            print("[shutdown] IoT heartbeat shutdown failed.")

    if _lcd_relay_adapter is not None:
        try:
            _lcd_relay_adapter.close()
        except Exception:
            print("[shutdown] LCD/relay actuator cleanup failed.")

    for ws in list(_sensor_clients):
        try:
            await ws.close()
        except Exception:
            pass

    for ws in list(_status_clients):
        try:
            await ws.close()
        except Exception:
            pass


# ============================================================
# STATUS BROADCAST
# ============================================================

def _broadcast_alert(alert):
    msg = json.dumps(
        alert,
        default=str,
    )

    async def _send_all():
        for ws in list(_status_clients):
            try:
                await ws.send_text(msg)
            except Exception:
                _status_clients.discard(ws)

    try:
        loop = asyncio.get_event_loop()

        if loop.is_running():
            asyncio.run_coroutine_threadsafe(
                _send_all(),
                loop,
            )

    except Exception:
        pass


# ============================================================
# PERMISSIONS
# ============================================================

sensor_access = require_roles(
    "ADMIN",
    "OPERATOR",
    "MAINTENANCE_ENGINEER",
)

admin_access = require_roles("ADMIN")

actuation_access = require_roles(
    "ADMIN",
    "MAINTENANCE_ENGINEER",
)

operator_access = require_roles(
    "OPERATOR",
    "MAINTENANCE_ENGINEER",
)

label_access = require_roles(
    "ADMIN",
    "OPERATOR",
    "MAINTENANCE_ENGINEER",
)


# ============================================================
# EQUIPMENT VISION — IMAGE ANALYSIS
# ============================================================

@app.post(
    "/vision/analyse",
    tags=["Vision"],
)
async def analyse_equipment(
    image: UploadFile = File(...),
    language: str = Form(default="en"),
    user=Depends(sensor_access),
):
    """
    Analyse one manually captured equipment image.

    Supported languages:
        en - English
        hi - Hindi
        kn - Kannada
        ta - Tamil
        te - Telugu
    """

    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp",
    }

    supported_languages = {
        "en",
        "hi",
        "kn",
        "ta",
        "te",
    }

    language = str(language).strip().lower()

    if language not in supported_languages:
        await image.close()

        raise HTTPException(
            status_code=422,
            detail=(
                "Unsupported language. "
                "Use en, hi, kn, ta or te."
            ),
        )

    if image.content_type not in allowed_types:
        await image.close()

        raise HTTPException(
            status_code=415,
            detail="Only JPEG, PNG and WEBP images are supported.",
        )

    try:
        image_bytes = await image.read(
            MAX_IMAGE_SIZE + 1
        )

        if not image_bytes:
            raise HTTPException(
                status_code=400,
                detail="The uploaded image is empty.",
            )

        if len(image_bytes) > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Image exceeds the 8 MB limit.",
            )

        result = await analyse_equipment_image_async(
            image_bytes,
            image.content_type,
            language,
        )

        return {
            "success": True,
            "analysis": result,
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except RuntimeError as exc:
        provider_status = None
        cause_type = "none"
        current = exc
        seen = set()

        while current is not None and id(current) not in seen:
            seen.add(id(current))
            current = current.__cause__ or current.__context__

            if current is None:
                break

            cause_type = type(current).__name__
            status_code = getattr(current, "code", None)

            if isinstance(status_code, int):
                provider_status = status_code
                break

        logger.error(
            "Equipment vision unavailable; error_type=%s cause_type=%s provider_status=%s gemini_key_configured=%s",
            type(exc).__name__,
            cause_type,
            provider_status if provider_status is not None else "unknown",
            bool(os.getenv("GEMINI_API_KEY")),
        )

        raise HTTPException(
            status_code=503,
            detail="Equipment analysis service is unavailable.",
        )

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Equipment image analysis failed. Please try again.",
        )

    finally:
        await image.close()


# ============================================================
# EQUIPMENT VISION — LIVE OBJECT DETECTION
# ============================================================

@app.post(
    "/vision/detect",
    tags=["Vision"],
)
async def detect_equipment_frame(
    image: UploadFile = File(...),
    user=Depends(sensor_access),
):
    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp",
    }

    if image.content_type not in allowed_types:
        await image.close()

        raise HTTPException(
            status_code=415,
            detail="Only JPEG, PNG and WEBP images are supported.",
        )

    try:
        image_bytes = await image.read(
            MAX_FRAME_SIZE + 1
        )

        if not image_bytes:
            raise HTTPException(
                status_code=400,
                detail="The uploaded frame is empty.",
            )

        if len(image_bytes) > MAX_FRAME_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Frame exceeds the 2 MB limit.",
            )

        result = await detect_objects_async(
            image_bytes,
            image.content_type,
        )

        return {
            "success": True,
            "detection": result,
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except RuntimeError:
        raise HTTPException(
            status_code=503,
            detail="Equipment detection service is unavailable.",
        )

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Equipment detection failed. Please try again.",
        )

    finally:
        await image.close()


# ============================================================
# SENSOR RESPONSE MODELS
# ============================================================

class VibrationData(BaseModel):
    x_g: Optional[float] = None
    y_g: Optional[float] = None
    z_g: Optional[float] = None
    magnitude_g: Optional[float] = None
    quality: str = "UNAVAILABLE"


class TemperatureData(BaseModel):
    celsius: Optional[float] = None
    fahrenheit: Optional[float] = None
    quality: str = "UNAVAILABLE"


class CurrentData(BaseModel):
    rms_current_a: Optional[float] = None
    dc_current_a: Optional[float] = None
    raw_voltage_v: Optional[float] = None
    quality: str = "UNAVAILABLE"


# ============================================================
# HEALTH
# ============================================================

@app.get("/", tags=["Health"])
async def root():
    return {
        "project": "IntelliWatch",
        "status": "running",
        "version": "2.0.0",
    }


@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "ok",
        "timestamp": time.time(),
    }


# ============================================================
# SENSOR ENDPOINTS
# ============================================================

@app.get(
    "/sensors/vibration",
    response_model=VibrationData,
    tags=["Sensors"],
    dependencies=[Depends(sensor_access)],
)
async def get_vibration():
    snapshot = _get_hardware_snapshot()

    record = _get_snapshot_record(
        snapshot,
        "vibration",
    )

    metadata = record.get("metadata", {})

    return VibrationData(
        x_g=metadata.get("x"),
        y_g=metadata.get("y"),
        z_g=metadata.get("z"),
        magnitude_g=record.get("value"),
        quality=record.get("quality", "UNAVAILABLE"),
    )


@app.get(
    "/sensors/temperature",
    response_model=TemperatureData,
    tags=["Sensors"],
    dependencies=[Depends(sensor_access)],
)
async def get_temperature():
    snapshot = _get_hardware_snapshot()

    record = _get_snapshot_record(
        snapshot,
        "temperature",
    )

    celsius = record.get("value")

    fahrenheit = (
        celsius * 9 / 5 + 32
        if celsius is not None
        else None
    )

    return TemperatureData(
        celsius=celsius,
        fahrenheit=fahrenheit,
        quality=record.get("quality", "UNAVAILABLE"),
    )


@app.get(
    "/sensors/current",
    response_model=CurrentData,
    tags=["Sensors"],
    dependencies=[Depends(sensor_access)],
)
async def get_current():
    snapshot = _get_hardware_snapshot()

    record = _get_snapshot_record(
        snapshot,
        "current",
    )

    metadata = record.get("metadata", {})

    dc_current = metadata.get("dc_current_a")
    raw_voltage = metadata.get("raw_voltage_v")

    return CurrentData(
        rms_current_a=record.get("value"),
        dc_current_a=dc_current,
        raw_voltage_v=raw_voltage,
        quality=record.get("quality", "UNAVAILABLE"),
    )



@app.get(
    "/sensors/history",
    tags=["Sensors"],
    dependencies=[Depends(sensor_access)],
)
async def get_sensor_history_endpoint(
    sensor: Optional[str] = Query(None),
    start: Optional[str] = Query(None),
    end: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    allowed_sensors = {"vibration", "temperature", "current"}

    if sensor and sensor not in allowed_sensors:
        raise HTTPException(
            status_code=400,
            detail="Unsupported sensor name.",
        )

    from datetime import datetime

    parsed_dates = {}

    for label, value in (("start", start), ("end", end)):
        if value:
            try:
                parsed_dates[label] = datetime.fromisoformat(
                    value.replace("Z", "+00:00")
                )
            except (TypeError, ValueError):
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid {label} date/time. Use ISO 8601.",
                )

    if start and end:
        start_value = parsed_dates["start"]
        end_value = parsed_dates["end"]

        if start_value.tzinfo != end_value.tzinfo:
            start_value = start_value.replace(tzinfo=None)
            end_value = end_value.replace(tzinfo=None)

        if start_value >= end_value:
            raise HTTPException(
                status_code=400,
                detail="The end date must be later than the start date.",
            )

    result = database.get_sensor_history(
        sensor_name=sensor,
        start=start,
        end=end,
        limit=limit,
        offset=offset,
    )

    items = []

    for row in result.get("items", []):
        metadata = row.get("metadata_json") or {}

        if isinstance(metadata, str):
            try:
                metadata = json.loads(metadata)
            except (TypeError, ValueError):
                metadata = {}

        if not isinstance(metadata, dict):
            metadata = {}

        raw_source = str(
            metadata.get("source", "")
        ).strip().lower()

        measurement_type = str(
            metadata.get("measurement_type", "")
        ).strip().lower()

        if raw_source == "hardware":
            source_label = "hardware"
        elif raw_source == "simulation" or "simulated" in measurement_type:
            source_label = "simulation"
        else:
            source_label = "persisted-unclassified"

        items.append({
            "id": row.get("id"),
            "timestamp": row.get("timestamp"),
            "sensor_name": row.get("sensor_name"),
            "value": row.get("value"),
            "unit": row.get("unit"),
            "axis": row.get("axis"),
            "quality": row.get("quality"),
            "source": source_label,
        })

    return {
        "items": items,
        "total": result.get("total", 0),
        "limit": limit,
        "offset": offset,
    }
@app.get(
    "/sensors/all",
    tags=["Sensors"],
    dependencies=[Depends(sensor_access)],
)
async def get_all_sensors():
    snapshot = _get_hardware_snapshot()

    records = {
        key: _get_snapshot_record(snapshot, key)
        for key in EXPECTED_SENSORS
    }

    assessment = None

    if snapshot:
        device_id = snapshot.get("device_id")

        with _assessment_lock:
            cached = _latest_assessments.get(device_id)

            if cached:
                assessment = deepcopy(
                    cached.get("result")
                )

    if assessment is None:
        assessment = _unavailable_assessment()

    any_valid_reading = any(
        record.get("value") is not None
        for record in records.values()
    )

    return {
        "timestamp": (
            snapshot.get("timestamp")
            if snapshot
            else time.time()
        ),
        "source": "hardware",
        "device_id": (
            snapshot.get("device_id")
            if snapshot
            else None
        ),
        "status": (
            "ok"
            if any_valid_reading
            else "unavailable"
        ),
        "vibration": records["vibration"],
        "temperature": records["temperature"],
        "current": records["current"],
        "assessment": assessment,
    }


# ============================================================
# WEB / IOT DELIVERY RESOURCE PROFILE
# ============================================================

class ResourceProfileRequest(BaseModel):
    profile: str = Field(pattern="^(light|medium)$")


@app.get("/system/resource-profile")
async def read_resource_profile(
    current_user=Depends(get_current_user),
):
    return {
        "profile": _active_resource_profile,
        **RESOURCE_PROFILES[_active_resource_profile],
        "scope": "web_delivery_only",
        "critical_path_unchanged": True,
    }


@app.put("/system/resource-profile")
async def update_resource_profile(
    request: ResourceProfileRequest,
    current_user=Depends(require_roles("ADMIN", "OPERATOR")),
):
    global _active_resource_profile
    profile = request.profile
    try:
        database.set_machine_config(
            "web_iot_resource_profile",
            profile,
            unit="profile",
            description="Non-critical WebSocket status and HTTP fallback cadence; does not alter sensor acquisition or critical alerts.",
        )
    except Exception:
        logger.exception("Could not persist Web/IoT resource profile")
        raise HTTPException(
            status_code=503,
            detail="Resource profile could not be saved.",
        )

    _active_resource_profile = profile
    return {
        "profile": profile,
        **RESOURCE_PROFILES[profile],
        "scope": "web_delivery_only",
        "critical_path_unchanged": True,
    }


# ============================================================
# SENSOR WEBSOCKET
# ============================================================

@app.websocket("/stream/sensors")
async def sensor_stream(websocket: WebSocket):
    user = await _authenticate_websocket(websocket)

    if user is None:
        return

    await websocket.accept()
    _sensor_clients.append(websocket)

    try:
        while True:
            snapshot = _get_hardware_snapshot()

            payload = _build_sensor_stream_payload(
                snapshot
            )

            await websocket.send_text(
                json.dumps(
                    payload,
                    default=str,
                    allow_nan=False,
                )
            )

            await asyncio.sleep(3)

    except WebSocketDisconnect:
        pass

    except Exception as error:
        print(
            f"[WebSocket] Sensor stream error: {error}"
        )

    finally:
        if websocket in _sensor_clients:
            _sensor_clients.remove(websocket)


# ============================================================
# EQUIPMENT QR REGISTRY
# ============================================================

class EquipmentRegisterRequest(BaseModel):
    equipment_id: str = Field(..., min_length=1, max_length=80, pattern=r"^[A-Za-z0-9][A-Za-z0-9._:-]*$")
    qr_code: str = Field(..., min_length=1, max_length=128, pattern=r"^[A-Za-z0-9][A-Za-z0-9._:-]*$")
    name: str = Field(..., min_length=1, max_length=120)
    equipment_type: Optional[str] = Field(default=None, max_length=80)
    location: Optional[str] = Field(default=None, max_length=160)

@app.get(
    "/equipment/lookup",
    tags=["Equipment"],
    dependencies=[Depends(sensor_access)],
)
async def lookup_equipment_by_qr(code: str = Query(..., min_length=1, max_length=128)):
    try:
        record = database.get_equipment_by_qr(code)
    except ValueError as error:
        raise HTTPException(400, str(error))
    if not record:
        raise HTTPException(404, "This QR code is not registered to an active equipment record.")
    return {"found": True, "equipment": record}


@app.post(
    "/equipment/register",
    tags=["Equipment"],
    status_code=201,
)
async def register_equipment_record(
    req: EquipmentRegisterRequest,
    user=Depends(admin_access),
):
    try:
        record = database.register_equipment(
            equipment_id=req.equipment_id,
            qr_code=req.qr_code,
            name=req.name,
            equipment_type=req.equipment_type,
            location=req.location,
            created_by=user.get("username"),
        )
    except ValueError as error:
        raise HTTPException(409, str(error))
    return {"created": True, "equipment": record}


# ============================================================
# TASK 12.1 — CONTROL / STATUS ENDPOINTS
# ============================================================

class DispatchRequest(BaseModel):
    intent: str
    target_equipment: Optional[str] = "default"


class AckRequest(BaseModel):
    control_signal_id: int
    equipment_state: str = ""


@app.post(
    "/control/dispatch",
    tags=["Control"],
    dependencies=[Depends(actuation_access)],
)
async def dispatch_control(
    req: DispatchRequest,
    user=Depends(actuation_access),
):
    if _controller is None:
        raise HTTPException(
            503,
            "Controller not initialized",
        )

    from equipment_controller import PermissionDenied

    try:
        result = _controller.dispatch(
            intent=req.intent.upper(),
            status=obs_service._current_status.get(
                "status",
                "NORMAL",
            ),
            session={
                "role": user["role"],
                "username": user["username"],
            },
            target_equipment=req.target_equipment,
        )

        obs_service.set_current_status(
            result["status"],
            result["intent"],
        )

        await _push_status_update()

        return result

    except PermissionDenied as error:
        raise HTTPException(
            403,
            str(error),
        )


@app.post(
    "/control/reset-critical",
    tags=["Control"],
)
async def reset_critical_control(user=Depends(actuation_access)):
    if _controller is None:
        raise HTTPException(503, "Controller not initialized")
    from equipment_controller import PermissionDenied
    try:
        result = _controller.reset_critical_latch(
            session={"role": user["role"], "username": user["username"]},
        )
    except PermissionDenied as error:
        raise HTTPException(403, str(error))
    if not result.get("reset"):
        status_code = 409
        raise HTTPException(status_code, result.get("reason", "Critical reset was not completed."))
    obs_service.set_current_status("NORMAL", "RUN")
    await _push_status_update()
    return result


@app.get(
    "/control/current",
    tags=["Control"],
    dependencies=[Depends(sensor_access)],
)
async def get_current_control():
    return obs_service.get_system_status(
        _iot_layer
    )


@app.post(
    "/control/ack",
    tags=["Control"],
    dependencies=[Depends(actuation_access)],
)
async def ack_control(req: AckRequest):
    if _controller is None:
        raise HTTPException(
            503,
            "Controller not initialized",
        )

    ok = _controller.on_ack(
        req.control_signal_id,
        req.equipment_state,
    )

    return {
        "acknowledged": ok,
        "control_signal_id": req.control_signal_id,
    }


# ============================================================
# STATUS WEBSOCKET
# ============================================================

@app.websocket("/stream/status")
async def status_stream(websocket: WebSocket):
    user = await _authenticate_websocket(websocket)

    if user is None:
        return

    await websocket.accept()
    _status_clients.add(websocket)

    try:
        await websocket.send_text(
            json.dumps(
                obs_service.get_system_status(_iot_layer),
                default=str,
            )
        )

        while True:
            await asyncio.sleep(
                RESOURCE_PROFILES[_active_resource_profile]["status_stream_seconds"]
            )

            await websocket.send_text(
                json.dumps(
                    obs_service.get_system_status(_iot_layer),
                    default=str,
                )
            )

    except WebSocketDisconnect:
        pass

    except Exception as error:
        print(
            f"[WebSocket] Status stream error: {error}"
        )

    finally:
        _status_clients.discard(websocket)


async def _push_status_update():
    msg = json.dumps(
        obs_service.get_system_status(_iot_layer),
        default=str,
    )

    for ws in list(_status_clients):
        try:
            await ws.send_text(msg)
        except Exception:
            _status_clients.discard(ws)


# ============================================================
# TASK 12.2 — MODEL / LEARNING ENDPOINTS
# ============================================================

@app.get(
    "/models/status",
    tags=["Models"],
    dependencies=[Depends(sensor_access)],
)
async def get_models_status():
    return obs_service.get_all_model_statuses()


@app.get(
    "/models/trend/{family}",
    tags=["Models"],
    dependencies=[Depends(sensor_access)],
)
async def get_model_trend(family: str):
    return {
        "family": family,
        "trend": obs_service.get_accuracy_trend(family),
    }


@app.get(
    "/models/degradation",
    tags=["Models"],
    dependencies=[Depends(sensor_access)],
)
async def get_degradation():
    return {
        "alerts": obs_service.check_model_degradation(),
    }


class LabelRequest(BaseModel):
    event_id: Optional[int] = None
    label: str
    feature_vector: list
    model_version: str


class RecalibrateRequest(BaseModel):
    family: str = "tabular"


@app.post(
    "/learning/label",
    tags=["Learning"],
    dependencies=[Depends(label_access)],
)
async def submit_label(
    req: LabelRequest,
    user=Depends(label_access),
):
    if _learning_system is None:
        raise HTTPException(
            503,
            "Learning system not initialized",
        )

    row_id = _learning_system.submit_label(
        event_id=req.event_id,
        label=req.label,
        feature_vector=req.feature_vector,
        model_version=req.model_version,
        verified_by=user["username"],
    )

    obs_service.log_event(
        "feedback_ingestion",
        "label_submitted",
        {"row_id": row_id},
    )

    return {
        "success": True,
        "label_id": row_id,
    }


@app.post(
    "/learning/recalibrate",
    tags=["Learning"],
    dependencies=[Depends(admin_access)],
)
async def trigger_recalibrate(req: RecalibrateRequest):
    if _learning_system is None:
        raise HTTPException(
            503,
            "Learning system not initialized",
        )

    result = _learning_system.recalibrate(
        family=req.family,
    )

    obs_service.log_event(
        "recalibration",
        "completed",
        result,
    )

    return result


# ============================================================
# TASK 12.3 — 3D EXPLORER ENDPOINTS
# ============================================================

class ExplorerClassifyRequest(BaseModel):
    arrangement: list = Field(default_factory=list)
    readings: dict = Field(default_factory=dict)


class ExplorerHistoryRequest(BaseModel):
    entry_type: str
    active_user: Optional[str] = None
    arrangement: Optional[list] = None
    classification_label: Optional[str] = None
    confidence: Optional[float] = None
    model_version: Optional[str] = None


@app.post(
    "/explorer/classify",
    tags=["Explorer"],
    dependencies=[Depends(sensor_access)],
)
async def explorer_classify(req: ExplorerClassifyRequest):
    from explorer_ml import classify

    return classify(
        req.arrangement,
        req.readings,
    )


@app.post(
    "/explorer/history",
    tags=["Explorer"],
    dependencies=[Depends(sensor_access)],
)
async def add_explorer_history(req: ExplorerHistoryRequest):
    arr_json = (
        json.dumps(req.arrangement)
        if req.arrangement is not None
        else None
    )

    row_id = database.save_explorer_history_entry(
        entry_type=req.entry_type,
        active_user=req.active_user,
        arrangement_json=arr_json,
        classification_label=req.classification_label,
        confidence=req.confidence,
        model_version=req.model_version,
    )

    return {
        "success": True,
        "id": row_id,
    }


@app.get(
    "/explorer/history",
    tags=["Explorer"],
    dependencies=[Depends(sensor_access)],
)
async def list_explorer_history(limit: int = 50):
    return database.get_explorer_history(limit)


@app.get(
    "/explorer/history/{entry_id}",
    tags=["Explorer"],
    dependencies=[Depends(sensor_access)],
)
async def get_explorer_history_entry(entry_id: int):
    entry = database.get_explorer_history_entry(
        entry_id
    )

    if not entry:
        raise HTTPException(
            404,
            "History entry not found",
        )

    return entry


# ============================================================
# TASK 12.4 — IOT ENDPOINTS
# ============================================================

class DeviceRegisterRequest(BaseModel):
    device_id: str = Field(
        min_length=1,
        max_length=128,
    )

    protocol: str = "HTTP"

    capabilities: List[str] = Field(
        default_factory=list,
    )

    base_url: Optional[str] = None
    broker_host: Optional[str] = None

    credential: Optional[str] = Field(
        default=None,
        min_length=32,
        max_length=256,
    )


@app.post(
    "/iot/devices",
    tags=["IoT"],
    dependencies=[Depends(admin_access)],
)
async def register_iot_device(req: DeviceRegisterRequest):
    if _iot_layer is None:
        raise HTTPException(
            503,
            "IoT layer not initialized",
        )

    from iot_layer import (
        HTTPAdapter,
        MQTTAdapter,
    )

    protocol = req.protocol.upper()
    capabilities = set(req.capabilities)

    if protocol == "MQTT":
        if not req.broker_host:
            raise HTTPException(
                400,
                "broker_host is required for MQTT registration.",
            )

        device = MQTTAdapter(
            req.device_id,
            req.broker_host,
            capabilities=capabilities,
        )

    elif protocol == "HTTP":
        if not req.base_url:
            raise HTTPException(
                400,
                "base_url is required for HTTP registration.",
            )

        device = HTTPAdapter(
            req.device_id,
            req.base_url,
            capabilities=capabilities,
        )

    else:
        raise HTTPException(
            400,
            "Unsupported IoT protocol. Use HTTP or MQTT.",
        )

    result = _iot_layer.register_device(
        device,
        credential=req.credential,
    )

    if not result.success:
        raise HTTPException(
            400,
            detail=result.reason or "Device registration failed.",
        )

    return {
        "success": True,
        "device_id": result.device_id,
        "protocol": result.protocol,
        "capabilities": sorted(result.capabilities),
        "credential_configured": bool(
            result.device_credential
        ),
        "device_credential": result.device_credential,
        "credential_note": (
            "Store this credential securely on the edge device. "
            "The server keeps its active copy in memory; after a "
            "server restart, register and provision the device again."
        ),
    }


@app.get(
    "/iot/devices",
    tags=["IoT"],
    dependencies=[Depends(sensor_access)],
)
async def list_iot_devices():
    if _iot_layer is None:
        return []

    return _iot_layer.list_devices()


@app.post(
    "/iot/data/{device_id}",
    tags=["IoT"],
)
async def ingest_device_data(
    device_id: str,
    payload: dict,
    device_credential: Optional[str] = Header(
        default=None,
        alias="X-Device-Credential",
    ),
):
    if _iot_layer is None:
        raise HTTPException(
            503,
            "IoT layer not initialized",
        )

    if not device_credential:
        raise HTTPException(
            401,
            "X-Device-Credential header is required.",
        )

    try:
        raw_payload = json.dumps(
            payload,
            allow_nan=False,
        ).encode("utf-8")

    except (TypeError, ValueError):
        raise HTTPException(
            400,
            "Payload must contain valid JSON-compatible values.",
        )

    if len(raw_payload) > 64 * 1024:
        raise HTTPException(
            413,
            "Sensor payload exceeds the 64 KB limit.",
        )

    ok = _iot_layer.on_data(
        device_id,
        raw_payload,
        credential=device_credential,
    )

    if not ok:
        raise HTTPException(
            401,
            "Device authentication failed or sensor payload was rejected.",
        )

    return {
        "success": True,
        "device_id": device_id,
        "source": "hardware",
        "message": "Validated hardware readings accepted.",
    }


@app.delete(
    "/iot/devices/{device_id}",
    tags=["IoT"],
    dependencies=[Depends(admin_access)],
)
async def disconnect_device(device_id: str):
    if _iot_layer is None:
        raise HTTPException(
            503,
            "IoT layer not initialized",
        )

    _iot_layer.on_disconnect(device_id)

    return {
        "success": True,
        "device_id": device_id,
    }


# ============================================================
# CALIBRATION HELPERS
# ============================================================

def _make_iot_calibration_reader():
    """
    Create a reader that waits for a new hardware snapshot.
    """

    last_timestamp = [None]

    def reader():
        deadline = (
            time.monotonic()
            + max(10.0, SENSOR_STALE_SECONDS * 2)
        )

        while time.monotonic() < deadline:
            snapshot = _get_hardware_snapshot()

            if snapshot:
                sample_timestamp = snapshot.get(
                    "timestamp"
                )

                if (
                    sample_timestamp is not None
                    and sample_timestamp != last_timestamp[0]
                ):
                    last_timestamp[0] = sample_timestamp

                    readings = {}

                    for sensor_key in EXPECTED_SENSORS:
                        record = snapshot.get(sensor_key)

                        if isinstance(record, dict):
                            readings[sensor_key] = deepcopy(record)

                    return readings

            time.sleep(0.1)

        raise RuntimeError(
            "Timed out waiting for a new hardware sensor snapshot."
        )

    return reader


# ============================================================
# CALIBRATION ENDPOINTS
# ============================================================

@app.post(
    "/calibration/run",
    tags=["Calibration"],
    dependencies=[Depends(admin_access)],
)
async def run_calibration_endpoint(
    n: int = Query(default=30, ge=30, le=500),
):
    import calibration as cal

    if _brain is None:
        raise HTTPException(
            503,
            "Brain not initialized — calibration unavailable.",
        )

    if _get_hardware_snapshot() is None:
        raise HTTPException(
            503,
            "No recent hardware readings are available. "
            "Connect the IoT device before calibration.",
        )

    reader = _make_iot_calibration_reader()

    try:
        result = await asyncio.to_thread(
            cal.run_calibration,
            _brain.engine,
            n=n,
            reader=reader,
        )

    except RuntimeError as error:
        raise HTTPException(
            503,
            f"Hardware calibration could not collect fresh samples: {error}",
        )

    except Exception:
        raise HTTPException(
            500,
            "Hardware calibration failed.",
        )

    if not result.get("success"):
        raise HTTPException(
            500,
            f"Calibration failed: {result.get('reason', 'unknown')}",
        )

    fresh = _get_hardware_snapshot()

    if fresh is None:
        validation = {
            "passed": False,
            "message": "No recent hardware readings available for validation.",
        }

    else:
        readings = {
            key: deepcopy(fresh[key])
            for key in EXPECTED_SENSORS
            if isinstance(fresh.get(key), dict)
        }

        validation = cal.validate_readings(
            readings
        )

    return {
        "success": True,
        "source": "hardware",
        "thresholds": result["thresholds"],
        "validation": validation,
    }


@app.get(
    "/calibration/status",
    tags=["Calibration"],
    dependencies=[Depends(sensor_access)],
)
async def get_calibration_status():
    import calibration as cal

    last = cal.load_calibration(
        source="hardware"
    )

    return last or {
        "message": "No hardware calibration performed yet.",
        "source": "hardware",
    }


@app.post(
    "/calibration/validate",
    tags=["Calibration"],
    dependencies=[Depends(sensor_access)],
)
async def validate_calibration():
    import calibration as cal

    snapshot = _get_hardware_snapshot()

    if snapshot is None:
        raise HTTPException(
            503,
            "No recent hardware readings are available.",
        )

    readings = {
        key: deepcopy(snapshot[key])
        for key in EXPECTED_SENSORS
        if isinstance(snapshot.get(key), dict)
    }

    return cal.validate_readings(
        readings
    )


# ============================================================
# TASK 12.5 — AUDIT ENDPOINTS
# ============================================================

@app.get(
    "/audit/control",
    tags=["Audit"],
    dependencies=[Depends(admin_access)],
)
async def get_control_audit(limit: int = 100):
    limit = max(1, min(limit, 1000))

    conn = database.get_connection()

    try:
        rows = database._fetchall(
            conn,
            """
            SELECT * FROM audit_entries
            WHERE category IN (
                'control_dispatch',
                'rejected_attempt',
                'control_ack'
            )
            ORDER BY timestamp DESC
            LIMIT %s
            """,
            (limit,),
        )

        return [
            dict(row)
            for row in rows
        ]

    finally:
        conn.close()


@app.get(
    "/audit/models",
    tags=["Audit"],
    dependencies=[Depends(admin_access)],
)
async def get_model_audit(limit: int = 100):
    limit = max(1, min(limit, 1000))

    conn = database.get_connection()

    try:
        rows = database._fetchall(
            conn,
            """
            SELECT * FROM audit_entries
            WHERE category IN (
                'model_promotion',
                'recalibration',
                'feedback_ingestion'
            )
            ORDER BY timestamp DESC
            LIMIT %s
            """,
            (limit,),
        )

        return [
            dict(row)
            for row in rows
        ]

    finally:
        conn.close()


# ============================================================
# FEEDBACK ENDPOINT
# ============================================================

class FeedbackRequest(BaseModel):
    name: str
    email: Optional[str] = None
    type: str = "general"
    message: str


@app.post(
    "/feedback",
    tags=["Feedback"],
)
async def submit_feedback(req: FeedbackRequest):
    if not req.name.strip():
        raise HTTPException(
            400,
            "name is required",
        )

    if not req.message.strip():
        raise HTTPException(
            400,
            "message is required",
        )

    obs_service.log_event(
        "feedback",
        "user_feedback",
        {
            "name": req.name.strip(),
            "email": (
                (req.email or "").strip() or None
            ),
            "type": req.type,
            "message": req.message.strip(),
        },
    )

    return {
        "success": True,
        "message": "Feedback received — thank you!",
    }


# ============================================================
# LEADERBOARD ENDPOINT
# ============================================================

_LEADERBOARD_BASE = [
    {
        "rank": 1,
        "name": "Tata Steel Ltd.",
        "abbr": "TSL",
        "sector": "Steel Manufacturing",
        "score": 88,
        "assets": 1240,
        "uptime": 98.7,
        "mtbf": 5200,
        "responseS": 4,
        "badge": "🥇",
        "trend": "up",
    },
    {
        "rank": 2,
        "name": "Tech Mahindra Smart Infra",
        "abbr": "TSI",
        "sector": "Manufacturing",
        "score": 81,
        "assets": 880,
        "uptime": 97.9,
        "mtbf": 4100,
        "responseS": 7,
        "badge": "🥈",
        "trend": "up",
    },
    {
        "rank": 3,
        "name": "Reliance Petrochemicals",
        "abbr": "RPC",
        "sector": "Petrochemical",
        "score": 76,
        "assets": 760,
        "uptime": 97.2,
        "mtbf": 3800,
        "responseS": 12,
        "badge": "🥉",
        "trend": "stable",
    },
    {
        "rank": 4,
        "name": "Indian Railways (Rolling Stock)",
        "abbr": "IR-RS",
        "sector": "Transport",
        "score": 71,
        "assets": 2100,
        "uptime": 96.5,
        "mtbf": 2900,
        "responseS": 18,
        "badge": "🎖️",
        "trend": "up",
    },
    {
        "rank": 5,
        "name": "ONGC Offshore Platforms",
        "abbr": "ONGC",
        "sector": "Oil & Gas",
        "score": 65,
        "assets": 430,
        "uptime": 95.8,
        "mtbf": 2400,
        "responseS": 28,
        "badge": "🎖️",
        "trend": "down",
    },
    {
        "rank": 6,
        "name": "Siemens India Ltd.",
        "abbr": "SIL",
        "sector": "Industrial Automation",
        "score": 59,
        "assets": 320,
        "uptime": 94.6,
        "mtbf": 2100,
        "responseS": 45,
        "badge": "",
        "trend": "stable",
    },
    {
        "rank": 7,
        "name": "Larsen & Toubro Power",
        "abbr": "L&T P",
        "sector": "Heavy Engineering",
        "score": 52,
        "assets": 290,
        "uptime": 93.1,
        "mtbf": 1750,
        "responseS": 72,
        "badge": "",
        "trend": "up",
    },
]

_leaderboard_state = [
    dict(org)
    for org in _LEADERBOARD_BASE
]

_leaderboard_tick = 0


def _tick_leaderboard():
    global _leaderboard_tick

    _leaderboard_tick += 1

    for org, base in zip(
        _leaderboard_state,
        _LEADERBOARD_BASE,
    ):
        d_score = (
            (_random.random() - 0.5) * 0.4
        )

        d_uptime = (
            (_random.random() - 0.5) * 0.04
        )

        d_mtbf = round(
            (_random.random() - 0.5) * 20
        )

        d_response = (
            (_random.random() - 0.5) * 0.5
        )

        old_score = org["score"]

        new_score = round(
            max(
                base["score"] - 3,
                min(
                    base["score"] + 3,
                    old_score + d_score,
                ),
            )
        )

        new_uptime = round(
            min(
                99.9,
                max(
                    90.0,
                    org["uptime"] + d_uptime,
                ),
            ),
            2,
        )

        new_mtbf = max(
            500,
            org["mtbf"] + d_mtbf,
        )

        new_resp = round(
            max(
                1.0,
                org["responseS"] + d_response
            ),
            1,
        )

        org["score"] = new_score
        org["uptime"] = new_uptime
        org["mtbf"] = new_mtbf
        org["responseS"] = new_resp

        org["trend"] = (
            "up"
            if new_score > old_score
            else "down"
            if new_score < old_score
            else org["trend"]
        )


@app.get(
    "/leaderboard",
    tags=["Leaderboard"],
)
async def get_leaderboard():
    _tick_leaderboard()

    return {
        "tick": _leaderboard_tick,
        "organisations": _leaderboard_state,
        "last_updated": time.time(),
    }
