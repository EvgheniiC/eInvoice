"""Point-in-time host resources for administrators. No invoice contents."""

from __future__ import annotations

import logging
import os
import shutil
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from app.core.config import settings
from app.core.error_events import log_event
from app.schemas.stats import (
    DiskLabel,
    HostDiskStatus,
    HostLoadStatus,
    HostMemoryStatus,
    HostStatusResponse,
)

_PROCESS_STARTED_MONOTONIC: float = time.monotonic()
_KIBIBYTE: int = 1024
_PROC_MEMINFO: Path = Path("/proc/meminfo")
_PROC_LOADAVG: Path = Path("/proc/loadavg")
_PROC_UPTIME: Path = Path("/proc/uptime")


def safe_host_status() -> Optional[HostStatusResponse]:
    """Return a snapshot, or null when the host cannot be read. Stats stay available."""
    try:
        return load_host_status()
    except OSError as exc:
        log_event(
            logging.WARNING,
            "host_status_failed",
            fields={"error_type": type(exc).__name__},
        )
        return None


def load_host_status() -> HostStatusResponse:
    """Read disk, memory, load, and uptime once. Linux proc fields stay null elsewhere."""
    return HostStatusResponse(
        disks=_disk_statuses(),
        memory=_read_memory(),
        load=_read_load(),
        cpu_count=_cpu_count(),
        host_uptime_seconds=_read_host_uptime(),
        process_uptime_seconds=_process_uptime_seconds(),
        collected_at=datetime.now(timezone.utc),
    )


def _disk_targets() -> list[tuple[DiskLabel, Path]]:
    return [
        ("batch", settings.resolved_batch_temp_dir),
        ("history", settings.resolved_history_original_dir),
    ]


def _disk_statuses() -> list[HostDiskStatus]:
    seen_devices: set[int] = set()
    disks: list[HostDiskStatus] = []
    for label, path in _disk_targets():
        existing: Path = _existing_ancestor(path)
        device: int = _device_id(existing)
        if device in seen_devices:
            continue
        seen_devices.add(device)
        total_bytes, used_bytes, free_bytes = _usage_bytes(existing)
        disks.append(
            HostDiskStatus(
                label=label,
                path=str(path),
                total_bytes=total_bytes,
                free_bytes=free_bytes,
                used_bytes=used_bytes,
            )
        )
    return disks


def _usage_bytes(path: Path) -> tuple[int, int, int]:
    usage = shutil.disk_usage(path)
    total_bytes: int = int(usage.total)
    used_bytes: int = int(usage.used)
    free_bytes: int = int(usage.free)
    return total_bytes, used_bytes, free_bytes


def _existing_ancestor(path: Path) -> Path:
    current: Path = path
    while not current.exists():
        parent: Path = current.parent
        if parent == current:
            return path
        current = parent
    return current


def _device_id(path: Path) -> int:
    return int(path.stat().st_dev)


def _read_memory() -> Optional[HostMemoryStatus]:
    text: Optional[str] = _read_proc_file(_PROC_MEMINFO)
    if text is None:
        return None
    return _memory_from_meminfo(text)


def _memory_from_meminfo(text: str) -> Optional[HostMemoryStatus]:
    """Prefer MemAvailable: MemFree ignores caches Linux can reclaim."""
    fields: dict[str, int] = {}
    for line in text.splitlines():
        name, separator, rest = line.partition(":")
        if separator != ":" or not name:
            continue
        parts: list[str] = rest.split()
        if not parts:
            continue
        try:
            fields[name] = int(parts[0])
        except ValueError:
            continue
    total_kb: Optional[int] = fields.get("MemTotal")
    available_kb: Optional[int] = fields.get("MemAvailable")
    if total_kb is None or available_kb is None:
        return None
    total_bytes: int = total_kb * _KIBIBYTE
    available_bytes: int = available_kb * _KIBIBYTE
    return HostMemoryStatus(
        total_bytes=total_bytes,
        available_bytes=available_bytes,
        used_bytes=max(0, total_bytes - available_bytes),
    )


def _read_load() -> Optional[HostLoadStatus]:
    text: Optional[str] = _read_proc_file(_PROC_LOADAVG)
    if text is None:
        return None
    return _load_from_loadavg(text)


def _load_from_loadavg(text: str) -> Optional[HostLoadStatus]:
    parts: list[str] = text.split()
    if len(parts) < 3:
        return None
    try:
        load_1m: float = float(parts[0])
        load_5m: float = float(parts[1])
        load_15m: float = float(parts[2])
    except ValueError:
        return None
    return HostLoadStatus(load_1m=load_1m, load_5m=load_5m, load_15m=load_15m)


def _read_host_uptime() -> Optional[float]:
    text: Optional[str] = _read_proc_file(_PROC_UPTIME)
    if text is None:
        return None
    return _host_uptime_from_proc(text)


def _host_uptime_from_proc(text: str) -> Optional[float]:
    parts: list[str] = text.split()
    if not parts:
        return None
    try:
        seconds: float = float(parts[0])
    except ValueError:
        return None
    if seconds < 0:
        return None
    return seconds


def _read_proc_file(path: Path) -> Optional[str]:
    if not path.is_file():
        return None
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return None


def _cpu_count() -> int:
    count: Optional[int] = os.cpu_count()
    if count is None or count < 1:
        return 1
    return count


def _process_uptime_seconds() -> float:
    return max(0.0, time.monotonic() - _PROCESS_STARTED_MONOTONIC)
