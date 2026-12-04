"""Equipment QR registry validation and duplicate protection tests."""
import os
import tempfile

import pytest

import database


@pytest.fixture
def isolated_database():
    with tempfile.TemporaryDirectory() as temp:
        original_path = database.DATABASE_PATH
        original_legacy = getattr(database, "_DB_PATH", None)
        database.DATABASE_PATH = database.Path(os.path.join(temp, "registry.db"))
        database.initialize_database()
        try:
            yield
        finally:
            database.DATABASE_PATH = original_path
            if original_legacy is not None:
                database._DB_PATH = original_legacy


def test_register_and_lookup_equipment_by_qr(isolated_database):
    created = database.register_equipment(
        equipment_id="iw-motor-001",
        qr_code="qr-motor-001",
        name="Demo Motor",
        equipment_type="Motor",
        location="Lab A",
        created_by="admin",
    )
    found = database.get_equipment_by_qr("QR-MOTOR-001")
    assert created["equipment_id"] == "IW-MOTOR-001"
    assert found["name"] == "Demo Motor"
    assert found["location"] == "Lab A"


def test_duplicate_equipment_id_and_qr_are_rejected(isolated_database):
    database.register_equipment("IW-MOTOR-001", "QR-MOTOR-001", "Demo Motor")
    with pytest.raises(ValueError, match="equipment ID"):
        database.register_equipment("iw-motor-001", "QR-MOTOR-002", "Duplicate ID")
    with pytest.raises(ValueError, match="QR code"):
        database.register_equipment("IW-MOTOR-002", "qr-motor-001", "Duplicate QR")


def test_invalid_qr_format_is_rejected(isolated_database):
    with pytest.raises(ValueError):
        database.get_equipment_by_qr("../../admin")
