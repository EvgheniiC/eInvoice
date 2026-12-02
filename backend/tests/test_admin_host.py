"""Administrator host snapshot: disk, memory, load, and uptime."""

from __future__ import annotations

import unittest
from collections import namedtuple
from pathlib import Path
from typing import Optional
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.config import settings
from app.db.bootstrap import init_account_store
from app.db.session import dispose_engine
from app.main import create_app
from app.schemas.stats import HostStatusResponse
from app.services.host_status_service import load_host_status, safe_host_status

ADMIN_EMAIL: str = "admin@example.com"
PASSWORD: str = "sicher-passwort-1"
_Usage = namedtuple("_Usage", ["total", "used", "free"])


class TestHostStatusSnapshot(unittest.TestCase):
    def test_shared_filesystem_is_listed_once(self) -> None:
        with (
            patch(
                "app.services.host_status_service._disk_targets",
                return_value=[
                    ("batch", Path("/var/batch")),
                    ("history", Path("/var/history")),
                ],
            ),
            patch(
                "app.services.host_status_service._existing_ancestor",
                side_effect=lambda path: path,
            ),
            patch("app.services.host_status_service._device_id", return_value=7),
            patch(
                "app.services.host_status_service.shutil.disk_usage",
                return_value=_Usage(100, 40, 60),
            ),
            patch("app.services.host_status_service._read_proc_file", return_value=None),
        ):
            status: HostStatusResponse = load_host_status()

        self.assertEqual(len(status.disks), 1)
        self.assertEqual(status.disks[0].label, "batch")
        self.assertEqual(status.disks[0].free_bytes, 60)
        self.assertEqual(status.disks[0].used_bytes, 40)
        self.assertIsNone(status.memory)
        self.assertIsNone(status.load)
        self.assertIsNone(status.host_uptime_seconds)
        self.assertGreaterEqual(status.process_uptime_seconds, 0)
        self.assertGreaterEqual(status.cpu_count, 1)

    def test_separate_filesystems_stay_separate(self) -> None:
        def device_id(path: Path) -> int:
            if path.name == "history":
                return 2
            return 1

        with (
            patch(
                "app.services.host_status_service._disk_targets",
                return_value=[
                    ("batch", Path("/var/batch")),
                    ("history", Path("/var/history")),
                ],
            ),
            patch(
                "app.services.host_status_service._existing_ancestor",
                side_effect=lambda path: path,
            ),
            patch("app.services.host_status_service._device_id", side_effect=device_id),
            patch(
                "app.services.host_status_service.shutil.disk_usage",
                return_value=_Usage(200, 50, 150),
            ),
            patch("app.services.host_status_service._read_proc_file", return_value=None),
        ):
            status: HostStatusResponse = load_host_status()

        labels: list[str] = [disk.label for disk in status.disks]
        self.assertEqual(labels, ["batch", "history"])

    def test_linux_proc_fields_use_available_memory(self) -> None:
        def read_proc(path: Path) -> Optional[str]:
            if path.name == "meminfo":
                return "MemTotal: 2048 kB\nMemFree: 100 kB\nMemAvailable: 512 kB\n"
            if path.name == "loadavg":
                return "0.50 0.25 0.10 1/100 9\n"
            if path.name == "uptime":
                return "3661.5 100.0\n"
            return None

        with (
            patch(
                "app.services.host_status_service._disk_targets",
                return_value=[("batch", Path("/var/batch"))],
            ),
            patch(
                "app.services.host_status_service._existing_ancestor",
                side_effect=lambda path: path,
            ),
            patch("app.services.host_status_service._device_id", return_value=1),
            patch(
                "app.services.host_status_service.shutil.disk_usage",
                return_value=_Usage(10, 4, 6),
            ),
            patch("app.services.host_status_service._read_proc_file", side_effect=read_proc),
        ):
            status: HostStatusResponse = load_host_status()

        self.assertIsNotNone(status.memory)
        assert status.memory is not None
        self.assertEqual(status.memory.total_bytes, 2048 * 1024)
        self.assertEqual(status.memory.available_bytes, 512 * 1024)
        self.assertEqual(status.memory.used_bytes, (2048 - 512) * 1024)
        self.assertIsNotNone(status.load)
        assert status.load is not None
        self.assertEqual(status.load.load_1m, 0.5)
        self.assertEqual(status.load.load_5m, 0.25)
        self.assertEqual(status.load.load_15m, 0.1)
        self.assertEqual(status.host_uptime_seconds, 3661.5)

    def test_unreadable_proc_stays_empty(self) -> None:
        with (
            patch(
                "app.services.host_status_service._disk_targets",
                return_value=[("batch", Path("/var/batch"))],
            ),
            patch(
                "app.services.host_status_service._existing_ancestor",
                side_effect=lambda path: path,
            ),
            patch("app.services.host_status_service._device_id", return_value=1),
            patch(
                "app.services.host_status_service.shutil.disk_usage",
                return_value=_Usage(10, 4, 6),
            ),
            patch(
                "app.services.host_status_service._read_proc_file",
                return_value="not a proc file",
            ),
        ):
            status: HostStatusResponse = load_host_status()

        self.assertIsNone(status.memory)
        self.assertIsNone(status.load)
        self.assertIsNone(status.host_uptime_seconds)

    def test_disk_error_returns_no_snapshot(self) -> None:
        with patch(
            "app.services.host_status_service.load_host_status",
            side_effect=OSError("disk"),
        ):
            self.assertIsNone(safe_host_status())


class TestAdminHostRoute(unittest.TestCase):
    def setUp(self) -> None:
        self._patches = [
            patch.object(settings, "database_url", "sqlite://"),
            patch.object(settings, "auth_secret_key", "test-secret-key"),
            patch.object(settings, "environment", "development"),
            patch.object(settings, "admin_api_token", "admin-test-token"),
            patch.object(settings, "admin_emails", "Admin@Example.com"),
        ]
        for item in self._patches:
            item.start()
        dispose_engine()
        init_account_store()
        self.client: TestClient = TestClient(create_app())

    def tearDown(self) -> None:
        self.client.close()
        dispose_engine()
        for item in reversed(self._patches):
            item.stop()

    def test_admin_reads_disk_without_invoice_text(self) -> None:
        self._verify(ADMIN_EMAIL)
        self._login(ADMIN_EMAIL)
        response = self.client.get("/api/admin/stats")
        self.assertEqual(response.status_code, 200)
        body: dict[str, object] = response.json()
        host: dict[str, object] = body["host"]  # type: ignore[assignment]
        disks: list[dict[str, object]] = host["disks"]  # type: ignore[assignment]
        self.assertGreaterEqual(len(disks), 1)
        disk: dict[str, object] = disks[0]
        total: int = int(disk["total_bytes"])  # type: ignore[arg-type]
        free: int = int(disk["free_bytes"])  # type: ignore[arg-type]
        self.assertGreater(total, 0)
        self.assertGreaterEqual(free, 0)
        self.assertLessEqual(free, total)
        self.assertGreaterEqual(float(host["process_uptime_seconds"]), 0)  # type: ignore[arg-type]
        self.assertNotIn("<Invoice>", response.text)

    def test_other_accounts_cannot_read_host(self) -> None:
        self._verify("other@example.com")
        self._login("other@example.com")
        denied = self.client.get("/api/admin/stats")
        self.assertEqual(denied.status_code, 403)
        self.assertNotIn("total_bytes", denied.text)

    def _verify(self, email: str) -> None:
        registered = self.client.post(
            "/api/auth/register",
            json={
                "email": email,
                "password": PASSWORD,
                "organization_name": "Muster Handwerk",
            },
        )
        self.assertEqual(registered.status_code, 200)
        token: str = str(registered.json()["verification_token"])
        verified = self.client.post("/api/auth/verify-email", json={"token": token})
        self.assertEqual(verified.status_code, 200)

    def _login(self, email: str) -> None:
        logged_in = self.client.post(
            "/api/auth/login",
            json={"email": email, "password": PASSWORD},
        )
        self.assertEqual(logged_in.status_code, 200)
