"""Parse EIA's public HTML history tables.

Used when the Open Data API is unreachable or still showing the previous
WPSR week. Figures come from EIA's published tables; nothing is invented.
"""

from __future__ import annotations

import datetime
import html.parser
import re
import urllib.error
import urllib.request

USER_AGENT = "TheCrudeOracle/1.0 (+https://www.thecrudeoracle.com; EIA Open Data)"

WEEKLY_TABLE = "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s={series}&f=W"
DAILY_TABLE = "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s={series}&f=D"

MONTHS = {
    "Jan": 1,
    "Feb": 2,
    "Mar": 3,
    "Apr": 4,
    "May": 5,
    "Jun": 6,
    "Jul": 7,
    "Aug": 8,
    "Sep": 9,
    "Oct": 10,
    "Nov": 11,
    "Dec": 12,
}

# EIA pads single-digit days with a space: "2026 Dec- 7 to Dec-11".
WEEK_LABEL = re.compile(
    r"(\d{4})\s+([A-Za-z]{3})-\s*(\d{1,2})\s+to\s+([A-Za-z]{3})-\s*(\d{1,2})",
)


class _TableParser(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows: list[list[str]] = []
        self._cur: list[str] | None = None
        self._cell: list[str] | None = None
        self._in_td = False

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self._cur = []
        elif tag in ("td", "th") and self._cur is not None:
            self._in_td = True
            self._cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self._in_td and self._cur is not None and self._cell is not None:
            self._cur.append("".join(self._cell).strip())
            self._in_td = False
            self._cell = None
        elif tag == "tr" and self._cur is not None:
            if self._cur:
                self.rows.append(self._cur)
            self._cur = None

    def handle_data(self, data):
        if self._in_td and self._cell is not None:
            self._cell.append(data)


def _rows(html: str) -> list[list[str]]:
    parser = _TableParser()
    parser.feed(html)
    return parser.rows


def _number(value: str) -> float | None:
    text = value.replace(",", "").replace("\xa0", "").strip()
    if not text or text in {"-", "--", "NA", "W"}:
        return None
    try:
        number = float(text)
    except ValueError:
        return None
    return number if number == number and number > 0 else None


def parse_weekly_html(html: str) -> list[tuple[str, float]]:
    """Newest-first (YYYY-MM-DD, value) from an EIA weekly history table."""
    points: dict[str, float] = {}
    year: int | None = None
    for row in _rows(html):
        if not row:
            continue
        head = row[0].replace("\xa0", " ").strip()
        if len(head) >= 8 and head[:4].isdigit() and "-" in head:
            year = int(head[:4])
        if year is None:
            continue
        index = 1
        while index + 1 < len(row):
            end, raw = row[index], row[index + 1]
            index += 2
            end = end.replace("\xa0", "").strip()
            value = _number(raw)
            if value is None or "/" not in end:
                continue
            month_text, day_text = end.split("/", 1)
            try:
                month = int(month_text)
                day = int(day_text)
            except ValueError:
                continue
            point_year = year
            # A January week can sit on a December row, and a December week on a January row.
            if month == 1 and head.endswith("Dec"):
                point_year = year + 1
            elif month == 12 and head.endswith("Jan"):
                point_year = year - 1
            try:
                stamp = datetime.date(point_year, month, day).isoformat()
            except ValueError:
                continue
            points[stamp] = value
    return sorted(points.items(), reverse=True)


def parse_daily_html(html: str) -> list[tuple[str, float]]:
    """Newest-first (YYYY-MM-DD, value) from an EIA daily history table."""
    points: dict[str, float] = {}
    for row in _rows(html):
        if len(row) < 2:
            continue
        label = row[0].replace("\xa0", " ").strip()
        match = WEEK_LABEL.search(label)
        if not match:
            continue
        year = int(match.group(1))
        start_month = MONTHS.get(match.group(2))
        end_month = MONTHS.get(match.group(4))
        if not start_month or not end_month:
            continue
        try:
            start = datetime.date(year, start_month, int(match.group(3)))
        except ValueError:
            continue
        if end_month < start_month:
            # Week crosses into January of the next year; Monday stays in `year`.
            pass
        for offset, raw in enumerate(row[1:6]):
            value = _number(raw)
            if value is None:
                continue
            day = start + datetime.timedelta(days=offset)
            points[day.isoformat()] = value
    return sorted(points.items(), reverse=True)


def fetch_html(url: str, timeout: int = 40, attempts: int = 4) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,*/*"})
    last_error = "did not answer"
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as exc:
            last_error = f"HTTP {exc.code}"
            if exc.code not in (429, 500, 502, 503, 504) or attempt == attempts - 1:
                raise RuntimeError(last_error) from None
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc.__class__.__name__
            if attempt == attempts - 1:
                raise RuntimeError(last_error) from None
        if attempt < attempts - 1:
            import time

            time.sleep(5 * (attempt + 1))
    raise RuntimeError(last_error)


def weekly_series(series_id: str) -> list[tuple[str, float]]:
    html = fetch_html(WEEKLY_TABLE.format(series=series_id))
    points = parse_weekly_html(html)
    if not points:
        raise RuntimeError(f"EIA weekly table for {series_id} had no usable rows")
    return points


def daily_series(series_id: str) -> list[tuple[str, float]]:
    html = fetch_html(DAILY_TABLE.format(series=series_id))
    points = parse_daily_html(html)
    if not points:
        raise RuntimeError(f"EIA daily table for {series_id} had no usable rows")
    return points
