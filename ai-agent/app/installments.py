import calendar
from datetime import date, datetime, timedelta, timezone
from typing import Any


def today_br() -> date:
    return datetime.now(timezone(timedelta(hours=-3))).date()


def add_months(d: date, months: int) -> date:
    total_months = d.year * 12 + (d.month - 1) + months
    target_year = total_months // 12
    target_month = (total_months % 12) + 1
    last_day = calendar.monthrange(target_year, target_month)[1]
    return date(target_year, target_month, min(d.day, last_day))


def _to_date(val: Any) -> date | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    try:
        return date.fromisoformat(str(val)[:10])
    except ValueError:
        return None


def normalize_installments(
    rows: list[dict[str, Any]],
    today: date | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    ref_today = today or today_br()
    active: list[dict[str, Any]] = []
    completed: list[dict[str, Any]] = []

    for row in rows:
        item = dict(row)
        total = int(item.get("total_installments") or 1)
        current = int(item.get("current_installment") or 1)
        status = str(item.get("status") or "active").lower()
        next_due = _to_date(item.get("next_due_date"))

        if status == "active":
            while next_due is not None and next_due <= ref_today and current < total:
                current += 1
                next_due = None if current >= total else add_months(next_due, 1)

            if current >= total:
                status = "completed"
                next_due = None

        remaining = max(0, total - current)
        if status == "active" and remaining > 0 and next_due is not None:
            schedule = [add_months(next_due, k) for k in range(remaining)]
            last_due: date | None = schedule[-1]
        else:
            schedule = []
            last_due = None

        item["status"] = status
        item["current_installment"] = min(total, current)
        item["remaining"] = remaining
        item["next_due_date"] = next_due
        item["last_due_date"] = last_due
        item["schedule"] = schedule

        if status == "active" and remaining > 0:
            active.append(item)
        else:
            completed.append(item)

    return active, completed
