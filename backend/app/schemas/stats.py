"""Administrator statistics. No visitor identifiers leave this API."""

from datetime import date, datetime
from typing import List, Literal, Optional

from app.schemas.invoice import ApiModel

PAID_PLAN_CODES: tuple[str, ...] = ("plus", "team")
VISIT_HISTORY_DAYS: int = 14


class VisitDayStat(ApiModel):
    """Unique browsers on one calendar day."""

    visit_date: date
    visitors: int


class ActionDayStat(ApiModel):
    """Visitors plus action counts for one calendar day. No invoice content."""

    event_date: date
    visitors: int
    landing: int
    upload: int
    parse_success: int
    accountant_package: int
    export: int


DiskLabel = Literal["batch", "history"]


class HostDiskStatus(ApiModel):
    """Free space on one filesystem that stores invoice files."""

    label: DiskLabel
    path: str
    total_bytes: int
    free_bytes: int
    used_bytes: int


class HostMemoryStatus(ApiModel):
    """Linux MemAvailable snapshot. Null when /proc/meminfo cannot be read."""

    total_bytes: int
    available_bytes: int
    used_bytes: int


class HostLoadStatus(ApiModel):
    """Linux load averages. Null when /proc/loadavg cannot be read."""

    load_1m: float
    load_5m: float
    load_15m: float


class HostStatusResponse(ApiModel):
    """Point-in-time host resources for an administrator. No history."""

    disks: List[HostDiskStatus]
    memory: Optional[HostMemoryStatus] = None
    load: Optional[HostLoadStatus] = None
    cpu_count: int
    host_uptime_seconds: Optional[float] = None
    process_uptime_seconds: float
    collected_at: datetime


class AdminStatsResponse(ApiModel):
    """Daily visitors, product actions, and the current host snapshot."""

    visits_today: int
    parses_today: int
    packages_today: int
    exports_today: int
    visits_by_day: List[VisitDayStat]
    actions_by_day: List[ActionDayStat]
    paid_plan_users: int
    host: Optional[HostStatusResponse] = None
