#!/usr/bin/env python3
"""The Crude Oracle: EIA Short-Term Energy Outlook snapshot.

Downloads EIA's published STEO monthly workbook and the STEO homepage, then
writes public/data/steo.json. The workbook is the same official STEO release
the API serves; it does not need an API key.

Rules this script keeps:

  * Nothing is invented. A missing workbook, a missing series, or a homepage
    with no release date leaves the previous file in place.
  * as_of is the STEO release date printed by EIA, not the first of the
    latest estimate month.
  * last_historical_month is the workbook's own "Last Historical Month".
    Months after that are forecasts.
  * The file is rewritten only when the STEO figures or release date changed.

Standard library only.
"""

from __future__ import annotations

import datetime
import html as html_lib
import io
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from typing import Any
from xml.etree import ElementTree as ET

OUTPUT_PATH = os.environ.get("STEO_OUTPUT_PATH") or "public/data/steo.json"
WORKBOOK_URL = "https://www.eia.gov/outlooks/steo/xls/STEO_m.xlsx"
HOMEPAGE_URL = "https://www.eia.gov/outlooks/steo/"
SCHEDULE_URL = "https://www.eia.gov/outlooks/steo/release_schedule.php"
USER_AGENT = "TheCrudeOracle/1.0 (+https://www.thecrudeoracle.com; public-data-monitor)"
SCHEMA_VERSION = "1.0.0"

# Workbook series ids are lower-case; the site uses the API's upper-case ids.
# Each series is read from the STEO table that publishes it.
SERIES = [
    {"id": "PAPR_WORLD", "workbook_id": "papr_world", "role": "world_supply", "sheet": "3atab", "unit": "million barrels per day"},
    {"id": "PATC_WORLD", "workbook_id": "patc_world", "role": "world_demand", "sheet": "3atab", "unit": "million barrels per day"},
    {"id": "PAPR_OPEC", "workbook_id": "papr_opec", "role": "supply", "sheet": "3atab", "unit": "million barrels per day"},
    {"id": "PAPR_NONOPEC", "workbook_id": "papr_nonopec", "role": "supply", "sheet": "3atab", "unit": "million barrels per day"},
    {"id": "COPR_OPEC", "workbook_id": "copr_opec", "role": "supply", "sheet": "3dtab", "unit": "million barrels per day"},
    {"id": "COPRPUS", "workbook_id": "coprpus", "role": "supply", "sheet": "4atab", "unit": "million barrels per day"},
    {"id": "COPS_OPEC", "workbook_id": "cops_opec", "role": "supply", "sheet": "3dtab", "unit": "million barrels per day"},
    {"id": "PADI_OPEC", "workbook_id": "padi_opec", "role": "supply", "sheet": "3dtab", "unit": "million barrels per day"},
    {"id": "PADI_NONOPEC", "workbook_id": "padi_nonopec", "role": "supply", "sheet": "3btab", "unit": "million barrels per day"},
    {"id": "PATC_OECD", "workbook_id": "patc_oecd", "role": "demand", "sheet": "3atab", "unit": "million barrels per day"},
    {"id": "PATC_NON_OECD", "workbook_id": "patc_non_oecd", "role": "demand", "sheet": "3atab", "unit": "million barrels per day"},
    {"id": "PASC_OECD_T3", "workbook_id": "pasc_oecd_t3", "role": "stocks", "sheet": "3atab", "unit": "million barrels"},
]

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
REL_NS = {"r": "http://schemas.openxmlformats.org/package/2006/relationships"}
OFFICE_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
MONTHS = {
    "january": 1,
    "february": 2,
    "march": 3,
    "april": 4,
    "may": 5,
    "june": 6,
    "july": 7,
    "august": 8,
    "september": 9,
    "october": 10,
    "november": 11,
    "december": 12,
}
EXCEL_EPOCH = datetime.date(1899, 12, 30)


class NotLoaded(Exception):
    """The snapshot could not be built. The message is logged; the previous file stays."""


def warn(message: str) -> None:
    print(f"::warning::{message}")


def now_utc() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fetch_bytes(url: str, timeout: int = 45) -> bytes:
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "*/*"},
    )
    host = urllib.parse.urlparse(url).netloc
    last_error = "did not answer"
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            last_error = f"HTTP {exc.code}"
            if exc.code in (429, 502, 503) and attempt < 4:
                time.sleep(15 * (attempt + 1))
                continue
            raise NotLoaded(f"{host} answered HTTP {exc.code}") from None
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc.__class__.__name__
            if attempt < 4:
                time.sleep(15 * (attempt + 1))
                continue
            raise NotLoaded(f"{host} could not be reached") from None
    raise NotLoaded(f"{host} {last_error}")


def fetch_text(url: str, timeout: int = 30) -> str:
    return fetch_bytes(url, timeout=timeout).decode("utf-8", "replace")


def parse_long_date(text: str) -> str | None:
    match = re.search(
        r"(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    month = MONTHS[match.group(1).lower()]
    day = int(match.group(2))
    year = int(match.group(3))
    try:
        return datetime.date(year, month, day).isoformat()
    except ValueError:
        return None


def visible_text(html: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html)
    text = html_lib.unescape(text).replace("\xa0", " ")
    return re.sub(r"\s+", " ", text)


def parse_release_block(html: str) -> dict[str, str]:
    """Read the release, forecast-completed and next-release dates EIA prints on STEO pages."""
    found: dict[str, str] = {}
    text = visible_text(html)
    release = re.search(r"Release Date:\s*([^|]+)", text, re.IGNORECASE)
    completed = re.search(r"Forecast Completed:\s*([^|]+)", text, re.IGNORECASE)
    nxt = re.search(r"Next Release Date:\s*([^|]+)", text, re.IGNORECASE)
    if release:
        parsed = parse_long_date(release.group(1))
        if parsed:
            found["release_date"] = parsed
    if completed:
        parsed = parse_long_date(completed.group(1))
        if parsed:
            found["forecast_completed"] = parsed
    if nxt:
        parsed = parse_long_date(nxt.group(1))
        if parsed:
            found["next_release_date"] = parsed
    return found


def load_release_dates() -> dict[str, str]:
    errors: list[str] = []
    for url in (HOMEPAGE_URL, SCHEDULE_URL):
        try:
            parsed = parse_release_block(fetch_text(url))
        except NotLoaded as exc:
            errors.append(str(exc))
            continue
        if parsed.get("release_date"):
            return parsed
        errors.append(f"{url} had no STEO release date")
    raise NotLoaded("; ".join(errors) or "EIA STEO pages had no release date")


def colrow(cell_ref: str) -> tuple[int, int]:
    col = 0
    i = 0
    while i < len(cell_ref) and cell_ref[i].isalpha():
        col = col * 26 + (ord(cell_ref[i].upper()) - 64)
        i += 1
    return col, int(cell_ref[i:])


def load_shared_strings(archive: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []
    root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    strings: list[str] = []
    for si in root.findall("m:si", NS):
        strings.append("".join(node.text or "" for node in si.findall(".//m:t", NS)))
    return strings


def sheet_targets(archive: zipfile.ZipFile) -> dict[str, str]:
    workbook = ET.fromstring(archive.read("xl/workbook.xml"))
    rels = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    rid_to_target = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels}
    targets: dict[str, str] = {}
    for sheet in workbook.findall("m:sheets/m:sheet", NS):
        name = sheet.attrib.get("name")
        rid = sheet.attrib.get(OFFICE_REL)
        target = rid_to_target.get(rid or "")
        if not name or not target:
            continue
        path = target if target.startswith("xl/") else f"xl/{target.lstrip('/')}"
        targets[name] = path
    return targets


def load_sheet(archive: zipfile.ZipFile, path: str, strings: list[str]) -> dict[int, dict[int, str]]:
    root = ET.fromstring(archive.read(path))
    rows: dict[int, dict[int, str]] = defaultdict(dict)
    for cell in root.findall("m:sheetData/m:row/m:c", NS):
        ref = cell.attrib.get("r")
        if not ref:
            continue
        col, row = colrow(ref)
        kind = cell.attrib.get("t")
        value_el = cell.find("m:v", NS)
        inline = cell.find("m:is", NS)
        if kind == "s" and value_el is not None and value_el.text is not None:
            value = strings[int(value_el.text)]
        elif kind == "inlineStr" and inline is not None:
            value = "".join(node.text or "" for node in inline.findall(".//m:t", NS))
        elif value_el is not None and value_el.text is not None:
            value = value_el.text
        else:
            continue
        rows[row][col] = value
    return rows


def yyyymm_to_period(value: str) -> str | None:
    text = value.strip()
    if len(text) == 6 and text.isdigit():
        year, month = int(text[:4]), int(text[4:])
        if 1 <= month <= 12:
            return f"{year:04d}-{month:02d}"
    return None


def excel_serial_to_date(value: str) -> str | None:
    try:
        serial = float(value)
    except ValueError:
        return None
    if not math.isfinite(serial):
        return None
    day = EXCEL_EPOCH + datetime.timedelta(days=int(serial))
    return day.isoformat()


def parse_dates_sheet(rows: dict[int, dict[int, str]]) -> dict[str, Any]:
    forecast_month = None
    last_historical = None
    beginning = None
    completed = None
    header_row = None
    for row in rows.values():
        label = (row.get(1) or "").strip().lower()
        value = (row.get(4) or "").strip()
        if label.startswith("forecast month"):
            forecast_month = value
        elif label.startswith("last historical month"):
            last_historical = yyyymm_to_period(value)
        elif label.startswith("table beginning month"):
            beginning = yyyymm_to_period(value)
        elif label.startswith("modeling and analysis completion"):
            completed = excel_serial_to_date(value) or parse_long_date(value)
        if (row.get(2) or "").startswith("AAAA_DATEX"):
            header_row = row
    if not last_historical:
        raise NotLoaded("STEO workbook Dates sheet has no Last Historical Month")
    if not header_row:
        raise NotLoaded("STEO workbook Dates sheet has no AAAA_DATEX month header")
    months: dict[int, str] = {}
    historical: dict[str, bool] = {}
    hist_row = None
    for index, row in rows.items():
        if (row.get(2) or "").strip() == "Historical":
            hist_row = row
            break
    for col, raw in header_row.items():
        period = yyyymm_to_period(str(raw))
        if not period:
            continue
        months[col] = period
        if hist_row and col in hist_row:
            historical[period] = str(hist_row[col]).strip() in {"1", "1.0"}
    if last_historical not in months.values():
        raise NotLoaded(f"STEO workbook has no column for last historical month {last_historical}")
    return {
        "forecast_month_label": forecast_month,
        "last_historical_month": last_historical,
        "table_beginning_month": beginning,
        "forecast_completed": completed,
        "months": months,
        "historical": historical,
    }


def number(value: str | None) -> float | None:
    if value is None:
        return None
    text = str(value).strip().replace(",", "")
    if not text or text in {"-", "–", "—"}:
        return None
    if text.startswith("-") and not any(ch.isdigit() for ch in text):
        return None
    try:
        result = float(text)
    except ValueError:
        return None
    return result if math.isfinite(result) else None


def find_series_row(rows: dict[int, dict[int, str]], workbook_id: str) -> tuple[int, dict[int, str]] | None:
    wanted = workbook_id.lower()
    for index, row in rows.items():
        label = row.get(1)
        if isinstance(label, str) and label.strip().lower() == wanted:
            return index, row
    return None


def section_label(rows: dict[int, dict[int, str]], series_row: int) -> str | None:
    for index in range(series_row - 1, 0, -1):
        label = (rows.get(index, {}).get(2) or "").strip()
        series_id = (rows.get(index, {}).get(1) or "").strip()
        if series_id:
            continue
        if label and not label.startswith("(") and "Notes:" not in label:
            return label
    return None


def series_description(series_id: str, row_label: str, section: str | None) -> str:
    label = re.sub(r"\s*\([a-z]\)\s*$", "", row_label).strip()
    if series_id == "COPRPUS":
        return label or "U.S. total crude oil production"
    if section:
        section_name = re.sub(r"\s*\([^)]*\)\s*", " ", section)
        section_name = re.sub(r"\s+", " ", section_name).strip(" -")
        if label and section_name and label.lower() not in section_name.lower():
            return f"{label} — {section_name}"
        return section_name or label
    return label or series_id


def parse_workbook(blob: bytes) -> dict[str, Any]:
    try:
        archive = zipfile.ZipFile(io.BytesIO(blob))
    except zipfile.BadZipFile as exc:
        raise NotLoaded("STEO workbook was not a valid xlsx file") from exc
    strings = load_shared_strings(archive)
    targets = sheet_targets(archive)
    if "Dates" not in targets:
        raise NotLoaded("STEO workbook has no Dates sheet")
    dates = parse_dates_sheet(load_sheet(archive, targets["Dates"], strings))
    sheets: dict[str, dict[int, dict[int, str]]] = {}
    series_out: list[dict[str, Any]] = []
    for spec in SERIES:
        sheet_name = spec["sheet"]
        if sheet_name not in targets:
            raise NotLoaded(f"STEO workbook has no {sheet_name} sheet")
        if sheet_name not in sheets:
            sheets[sheet_name] = load_sheet(archive, targets[sheet_name], strings)
        found = find_series_row(sheets[sheet_name], spec["workbook_id"])
        if not found:
            raise NotLoaded(f"STEO workbook {sheet_name} has no {spec['workbook_id']} series")
        row_index, row = found
        points = []
        for col, period in sorted(dates["months"].items(), key=lambda item: item[1]):
            value = number(row.get(col))
            if value is None:
                continue
            points.append({"period": period, "value": value})
        if not any(point["period"] == dates["last_historical_month"] for point in points):
            raise NotLoaded(f"STEO series {spec['id']} has no value for {dates['last_historical_month']}")
        row_label = (row.get(2) or "").strip()
        series_out.append(
            {
                "id": spec["id"],
                "role": spec["role"],
                "description": series_description(spec["id"], row_label, section_label(sheets[sheet_name], row_index)),
                "unit": spec["unit"],
                "points": points,
            }
        )
    return {"dates": dates, "series": series_out}


def load_previous() -> dict[str, Any]:
    try:
        with open(OUTPUT_PATH, encoding="utf-8") as handle:
            data = json.load(handle)
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def comparable(payload: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in payload.items() if key != "fetched_utc"}


def build_payload(workbook: dict[str, Any], release: dict[str, str], fetched_utc: str) -> dict[str, Any]:
    dates = workbook["dates"]
    forecast_completed = release.get("forecast_completed") or dates.get("forecast_completed")
    payload = {
        "schema_version": SCHEMA_VERSION,
        "source_name": "U.S. Energy Information Administration, Short-Term Energy Outlook",
        "source_url": HOMEPAGE_URL,
        "workbook_url": WORKBOOK_URL,
        "data_type": "delayed",
        "release_date": release["release_date"],
        "as_of": release["release_date"],
        "forecast_completed": forecast_completed,
        "next_release_date": release.get("next_release_date"),
        "forecast_month_label": dates.get("forecast_month_label"),
        "last_historical_month": dates["last_historical_month"],
        "fetched_utc": fetched_utc,
        "notice": (
            "Delayed public data from the EIA Short-Term Energy Outlook. "
            "Past months are EIA estimates; later months are EIA forecasts. Not financial advice."
        ),
        "series": workbook["series"],
    }
    return payload


def main() -> int:
    previous = load_previous()
    try:
        release = load_release_dates()
        workbook = parse_workbook(fetch_bytes(WORKBOOK_URL, timeout=60))
        payload = build_payload(workbook, release, now_utc())
    except NotLoaded as exc:
        if previous.get("series") and previous.get("release_date"):
            warn(f"STEO refresh failed ({exc}); keeping the snapshot released {previous.get('release_date')}")
            return 0
        warn(f"STEO not loaded ({exc})")
        return 1

    if comparable(payload) == comparable(previous):
        print(
            f"STEO unchanged: release {payload['release_date']}, "
            f"last historical month {payload['last_historical_month']}."
        )
        return 0

    os.makedirs(os.path.dirname(OUTPUT_PATH) or ".", exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    print(
        f"Wrote {OUTPUT_PATH} (release {payload['release_date']}, "
        f"last historical month {payload['last_historical_month']})"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
