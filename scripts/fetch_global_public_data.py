#!/usr/bin/env python3
"""The Crude Oracle: Global Public-Data Ingestion Pipeline.

Fetches official, keyless public datasets to power:
  1. public/data/global_positioning.json  — Dual CFTC + ICE Futures Europe COT (52-week z-scores & percentiles)
  2. public/data/nsta_ukcs.json           — UK North Sea Transition Authority (NSTA) PPRS field & operator production
  3. public/data/global_inventories.json  — JODI-Oil World Database 2025–2026 closing stocks, intake & demand

Strict data governance:
  * Standard library only (runs identically in local dev and GitHub Actions).
  * Zero invented numbers, zero assumed means/stddevs. Every metric is derived
    solely from fetched official records; if an upstream endpoint fails, any
    prior valid file is preserved with its original `as_of` date.
"""

from __future__ import annotations

import csv
import datetime
import io
import json
import math
import os
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

USER_AGENT = "TheCrudeOracle-GlobalData/1.0 (+https://www.thecrudeoracle.com)"
BOE_PER_MMSCF = 172.4  # Standard UKCS NSTA thermal conversion (~5.8 MMBtu/boe => ~0.1724 kboe per MMscf)
NSTA_PAGE_SIZE = 2000
NSTA_JSON_PATH = "public/data/nsta_ukcs.json"
NSTA_JUMP_LIMIT = 0.25  # refuse a refresh whose same-month total or field count jumps more than 25%


def now_utc() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fetch_text(url: str, timeout: int = 30) -> str:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "text/csv,application/json,text/plain,*/*"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8-sig", errors="replace")


def fetch_json(url: str, params: dict[str, str] | None = None, timeout: int = 30) -> Any:
    full = f"{url}?{urllib.parse.urlencode(params)}" if params else url
    return json.loads(fetch_text(full, timeout=timeout))


def parse_float(val: Any) -> float | None:
    if val is None:
        return None
    s = str(val).strip().replace(",", "")
    if not s or s in {"-", "x", "n/a", "NA", "null"}:
        return None
    try:
        f = float(s)
    except ValueError:
        return None
    return f if math.isfinite(f) else None


def trailing_52_weeks(history_oldest_first: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Keep observations inside the trailing 52 calendar weeks of the newest print."""
    if not history_oldest_first:
        return history_oldest_first
    latest = datetime.date.fromisoformat(str(history_oldest_first[-1]["date"])[:10])
    start = latest - datetime.timedelta(days=364)
    window = [
        row
        for row in history_oldest_first
        if datetime.date.fromisoformat(str(row["date"])[:10]) >= start
    ]
    return window if len(window) >= 2 else history_oldest_first


def calc_stats(history_oldest_first: list[dict[str, Any]]) -> dict[str, Any]:
    nets = [row["net"] for row in history_oldest_first]
    latest = history_oldest_first[-1]
    prev = history_oldest_first[-2] if len(history_oldest_first) >= 2 else None
    net_change = round(latest["net"] - prev["net"]) if prev is not None else None

    low = min(nets)
    high = max(nets)
    pct_52w = round(((latest["net"] - low) / (high - low)) * 100.0, 1) if high > low else 50.0

    zscore: float | None = None
    if len(nets) >= 8:
        mu = sum(nets) / len(nets)
        variance = sum((v - mu) ** 2 for v in nets) / (len(nets) - 1)
        sd = math.sqrt(variance)
        if sd > 0:
            zscore = round((latest["net"] - mu) / sd, 2)

    regime = "neutral"
    if zscore is not None:
        if zscore >= 1.5:
            regime = "crowded_long"
        elif zscore >= 0.75:
            regime = "stretched_long"
        elif zscore <= -1.5:
            regime = "crowded_short"
        elif zscore <= -0.75:
            regime = "stretched_short"

    oi = latest["open_interest"]
    mm_pct_oi = round((latest["net"] / oi) * 100.0, 2) if oi and oi > 0 else None
    ls_ratio = (
        round(latest["long"] / latest["short"], 2)
        if latest["short"] and latest["short"] > 0
        else None
    )

    return {
        "report_date": latest["date"],
        "previous_report_date": prev["date"] if prev else None,
        "open_interest": round(oi) if oi is not None else None,
        "managed_money_long": round(latest["long"]),
        "managed_money_short": round(latest["short"]),
        "managed_money_net": round(latest["net"]),
        "net_change": net_change,
        "prod_merc_long": round(latest["prod_long"]) if latest.get("prod_long") is not None else None,
        "prod_merc_short": round(latest["prod_short"]) if latest.get("prod_short") is not None else None,
        "prod_merc_net": (
            round(latest["prod_long"] - latest["prod_short"])
            if latest.get("prod_long") is not None and latest.get("prod_short") is not None
            else None
        ),
        "mm_net_pct_open_interest": mm_pct_oi,
        "long_short_ratio": ls_ratio,
        "percentile_52w": pct_52w,
        "zscore_52w": zscore,
        "crowding_regime": regime,
        "weeks_in_sample": len(nets),
        "range_52w_low": round(low),
        "range_52w_high": round(high),
        "history": [
            {
                "date": r["date"],
                "net": round(r["net"]),
                "long": round(r["long"]),
                "short": round(r["short"]),
                "open_interest": round(r["open_interest"]) if r["open_interest"] is not None else None,
            }
            for r in history_oldest_first
        ],
    }


CFTC_CONTRACTS = [
    {
        "id": "cftc-wti",
        "code": "067651",
        "instrument": "NYMEX WTI Crude Oil",
        "benchmark_group": "Crude Oil",
        "exchange": "CME / NYMEX",
        "source_name": "CFTC Disaggregated COT (Futures Only)",
        "source_url": "https://publicreporting.cftc.gov/d/72hh-3qpy",
    },
    {
        "id": "cftc-rbob",
        "code": "111659",
        "instrument": "NYMEX RBOB Gasoline",
        "benchmark_group": "Refined Products",
        "exchange": "CME / NYMEX",
        "source_name": "CFTC Disaggregated COT (Futures Only)",
        "source_url": "https://publicreporting.cftc.gov/d/72hh-3qpy",
    },
    {
        "id": "cftc-ulsd",
        "code": "022651",
        "instrument": "NYMEX NY Harbor ULSD (Diesel)",
        "benchmark_group": "Refined Products",
        "exchange": "CME / NYMEX",
        "source_name": "CFTC Disaggregated COT (Futures Only)",
        "source_url": "https://publicreporting.cftc.gov/d/72hh-3qpy",
    },
    {
        "id": "cftc-ng",
        "code": "023651",
        "instrument": "NYMEX Henry Hub Natural Gas",
        "benchmark_group": "Natural Gas",
        "exchange": "CME / NYMEX",
        "source_name": "CFTC Disaggregated COT (Futures Only)",
        "source_url": "https://publicreporting.cftc.gov/d/72hh-3qpy",
    },
]

ICE_CONTRACTS = [
    {
        "id": "ice-brent",
        "market_name": "ICE Brent Crude Futures - ICE Futures Europe",
        "instrument": "ICE Brent Crude Futures",
        "benchmark_group": "Crude Oil",
        "exchange": "ICE Futures Europe",
        "source_name": "ICE Futures Europe Commitments of Traders",
        "source_url": "https://www.ice.com/report/122",
    },
    {
        "id": "ice-gasoil",
        "market_name": "ICE Gasoil Futures - ICE Futures Europe",
        "instrument": "ICE Low Sulphur Gasoil Futures",
        "benchmark_group": "Refined Products",
        "exchange": "ICE Futures Europe",
        "source_name": "ICE Futures Europe Commitments of Traders",
        "source_url": "https://www.ice.com/report/122",
    },
    {
        "id": "ice-dubai",
        "market_name": "ICE Dubai 1st Line Futures",
        "instrument": "ICE Dubai 1st Line Futures",
        "benchmark_group": "Crude Oil",
        "exchange": "ICE Futures Europe",
        "source_name": "ICE Futures Europe Commitments of Traders",
        "source_url": "https://www.ice.com/report/122",
    },
]


def ice_cot_urls(year: int) -> list[str]:
    """Current ICE annual COT CSV, then the previous public path.

    ICE moved the live 2026 file to /publicdocs/cot_report/automated/. The older
    /publicdocs/futures/COTHist2026.csv still answers 200 after the ice.com
    redirect, but it stopped updating after the 3 Nov 2026 report.
    """
    return [
        f"https://www.ice.com/publicdocs/cot_report/automated/COTHist{year}.csv",
        f"https://www.ice.com/publicdocs/futures/COTHist{year}.csv",
        f"https://www.theice.com/publicdocs/futures/COTHist{year}.csv",
    ]


def ice_csv_latest_date(csv_text: str) -> str:
    latest = ""
    reader = csv.DictReader(io.StringIO(csv_text))
    for row in reader:
        dt = parse_ice_date(row)
        if dt and dt > latest:
            latest = dt
    return latest


def fetch_ice_cot_csv(year: int) -> str:
    """Download one ICE COT year, following redirects, and keep the freshest file."""
    best_text = ""
    best_date = ""
    errors: list[str] = []
    for url in ice_cot_urls(year):
        try:
            csv_text = fetch_text(url, timeout=30)
        except Exception as exc:
            errors.append(f"{url}: {exc}")
            continue
        if "Market_and_Exchange_Names" not in csv_text[:400] and "Market_and_Exchange_Names" not in csv_text[:800]:
            errors.append(f"{url}: not an ICE COT CSV")
            continue
        latest = ice_csv_latest_date(csv_text)
        if latest >= best_date:
            best_text = csv_text
            best_date = latest
    if not best_text:
        raise RuntimeError("; ".join(errors) or f"no ICE COT CSV for {year}")
    return best_text


def parse_ice_date(row: dict[str, str]) -> str | None:
    mdy = (row.get("As_of_Date_Form_MM/DD/YYYY") or "").strip()
    if mdy:
        for fmt in ("%m/%d/%Y", "%Y-%m-%d", "%d/%m/%Y"):
            try:
                return datetime.datetime.strptime(mdy, fmt).strftime("%Y-%m-%d")
            except ValueError:
                pass
    yymmdd = (row.get("As_of_Date_In_Form_YYMMDD") or "").strip()
    if len(yymmdd) == 6 and yymmdd.isdigit():
        yy = int(yymmdd[:2])
        year = 2000 + yy if yy < 80 else 1900 + yy
        return f"{year:04d}-{int(yymmdd[2:4]):02d}-{int(yymmdd[4:6]):02d}"
    return None


def build_global_positioning() -> dict[str, Any]:
    contracts_out: list[dict[str, Any]] = []

    # 1. CFTC contracts
    for spec in CFTC_CONTRACTS:
        rows = fetch_json(
            "https://publicreporting.cftc.gov/resource/72hh-3qpy.json",
            {
                "$limit": "130",
                "$order": "report_date_as_yyyy_mm_dd DESC",
                "cftc_contract_market_code": spec["code"],
            },
        )
        by_date: dict[str, dict[str, Any]] = {}
        for r in rows:
            dt = str(r.get("report_date_as_yyyy_mm_dd") or "")[:10]
            mm_l = parse_float(r.get("m_money_positions_long_all"))
            mm_s = parse_float(r.get("m_money_positions_short_all"))
            oi = parse_float(r.get("open_interest_all"))
            pm_l = parse_float(r.get("prod_merc_positions_long_all"))
            pm_s = parse_float(r.get("prod_merc_positions_short_all"))
            if len(dt) == 10 and mm_l is not None and mm_s is not None:
                by_date[dt] = {
                    "date": dt,
                    "long": mm_l,
                    "short": mm_s,
                    "net": mm_l - mm_s,
                    "open_interest": oi,
                    "prod_long": pm_l,
                    "prod_short": pm_s,
                }
        ordered = trailing_52_weeks([by_date[k] for k in sorted(by_date.keys())])
        if len(ordered) >= 2:
            stats = calc_stats(ordered)
            contracts_out.append({**spec, **stats})

    # 2. ICE Futures Europe CSVs (2025 + 2026 for full 52-week rolling window)
    ice_rows_by_market: dict[str, dict[str, dict[str, Any]]] = {c["market_name"]: {} for c in ICE_CONTRACTS}
    current_year = datetime.datetime.now(datetime.timezone.utc).year
    for yr in (current_year - 1, current_year):
        try:
            csv_text = fetch_ice_cot_csv(yr)
        except Exception as exc:
            print(f"::warning::ICE COT {yr} skipped: {exc}")
            continue
        reader = csv.DictReader(io.StringIO(csv_text))
        for row in reader:
            mname = (row.get("Market_and_Exchange_Names") or "").strip()
            if mname not in ice_rows_by_market:
                continue
            dt = parse_ice_date(row)
            mm_l = parse_float(row.get("M_Money_Positions_Long_All"))
            mm_s = parse_float(row.get("M_Money_Positions_Short_All"))
            oi = parse_float(row.get("Open_Interest_All"))
            pm_l = parse_float(row.get("Prod_Merc_Positions_Long_All"))
            pm_s = parse_float(row.get("Prod_Merc_Positions_Short_All"))
            if dt and mm_l is not None and mm_s is not None:
                ice_rows_by_market[mname][dt] = {
                    "date": dt,
                    "long": mm_l,
                    "short": mm_s,
                    "net": mm_l - mm_s,
                    "open_interest": oi,
                    "prod_long": pm_l,
                    "prod_short": pm_s,
                }

    for spec in ICE_CONTRACTS:
        by_date = ice_rows_by_market[spec["market_name"]]
        ordered = trailing_52_weeks([by_date[k] for k in sorted(by_date.keys())])
        if len(ordered) >= 2:
            stats = calc_stats(ordered)
            contracts_out.append(
                {
                    "id": spec["id"],
                    "code": spec["market_name"],
                    "instrument": spec["instrument"],
                    "benchmark_group": spec["benchmark_group"],
                    "exchange": spec["exchange"],
                    "source_name": spec["source_name"],
                    "source_url": spec["source_url"],
                    **stats,
                }
            )

    # Sort crude oil first (ICE Brent, NYMEX WTI, ICE Dubai), then refined products, then natural gas
    order_ids = ["ice-brent", "cftc-wti", "ice-dubai", "ice-gasoil", "cftc-ulsd", "cftc-rbob", "cftc-ng"]
    contracts_out.sort(key=lambda x: order_ids.index(x["id"]) if x["id"] in order_ids else 99)
    newest_date = max((c["report_date"] for c in contracts_out), default="")

    return {
        "schema_version": "1.0.0",
        "fetched_utc": now_utc(),
        "as_of": newest_date,
        "methodology": (
            "Managed-money futures-only positioning from official CFTC Disaggregated COT "
            "(NYMEX WTI, RBOB, ULSD, Henry Hub) and ICE Futures Europe COT (ICE Brent Crude, ICE Gasoil, "
            "ICE Dubai 1st Line). CFTC now publishes twice a week; ICE remains weekly. 52-week percentiles "
            "and z-scores are computed from every official observation in the trailing 52 calendar weeks, "
            "with zero assumed parameters. Delayed public data; not financial advice."
        ),
        "contracts": contracts_out,
    }


def nsta_row_period(row: dict[str, Any]) -> str | None:
    ym = str(row.get("PERIODYRMN") or "").strip()
    if len(ym) != 6 or not ym.isdigit():
        return None
    return ym


def nsta_unit_key(row: dict[str, Any]) -> str:
    unit = str(row.get("UNITNAME") or "").strip()
    if unit:
        return unit
    return str(row.get("FIELDNAME") or "UNKNOWN").strip()


def dedupe_nsta_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Keep one PPRS row per reporting unit and month.

    NSTA's ArcGIS layer can return the same OBJECTID twice when pages overlap,
    and a republish can leave two vintages of the same unit-month. Summing
    those copies doubles field totals. Pagination duplicates share OBJECTID;
    vintage duplicates share UNITNAME + PERIODYRMN. The highest OBJECTID is
    kept so a later official row replaces an earlier copy. Distinct units that
    share a FIELDNAME (for example HATFIELD, or ROUGH production vs storage)
    stay separate.
    """
    by_object: dict[Any, dict[str, Any]] = {}
    anonymous: list[dict[str, Any]] = []
    for row in rows:
        oid = row.get("OBJECTID")
        if oid is None:
            anonymous.append(row)
            continue
        previous = by_object.get(oid)
        if previous is None:
            by_object[oid] = row
    unique_objects = list(by_object.values()) + anonymous

    by_unit_month: dict[tuple[str, str], dict[str, Any]] = {}
    for row in unique_objects:
        ym = nsta_row_period(row)
        if ym is None:
            continue
        key = (nsta_unit_key(row), ym)
        previous = by_unit_month.get(key)
        if previous is None:
            by_unit_month[key] = row
            continue
        prev_id = previous.get("OBJECTID")
        next_id = row.get("OBJECTID")
        prev_n = int(prev_id) if isinstance(prev_id, (int, float)) else -1
        next_n = int(next_id) if isinstance(next_id, (int, float)) else -1
        if next_n >= prev_n:
            by_unit_month[key] = row
    return list(by_unit_month.values())


def fetch_nsta_pprs_rows(base: str, start_ym: str, latest_ym: str) -> list[dict[str, Any]]:
    """Page the PPRS layer in OBJECTID order and drop overlapping pages."""
    all_rows: list[dict[str, Any]] = []
    seen_ids: set[Any] = set()
    offset = 0
    out_fields = (
        "OBJECTID,FIELDNAME,UNITNAME,FIELDAREA,LOCATION,ORGGRPNM,PERIODYRMN,PERIODYR,PERIODMNTH,PERIODMNNM,"
        "OILPRODMBD,GCONDMBD,AGASPROMMS,DGASPROMMS"
    )
    while True:
        chunk = fetch_json(
            base,
            {
                "where": f"PERIODYRMN >= '{start_ym}' AND PERIODYRMN <= '{latest_ym}'",
                "outFields": out_fields,
                "orderByFields": "OBJECTID ASC",
                "resultOffset": str(offset),
                "resultRecordCount": str(NSTA_PAGE_SIZE),
                "returnGeometry": "false",
                "f": "json",
            },
        )
        batch = [f["attributes"] for f in (chunk.get("features") or []) if f.get("attributes")]
        new_rows = 0
        for row in batch:
            oid = row.get("OBJECTID")
            if oid is not None and oid in seen_ids:
                continue
            if oid is not None:
                seen_ids.add(oid)
            all_rows.append(row)
            new_rows += 1
        exceeded = chunk.get("exceededTransferLimit")
        if not batch:
            break
        if exceeded is False:
            break
        if exceeded is None and len(batch) < NSTA_PAGE_SIZE:
            break
        if new_rows == 0:
            raise RuntimeError("NSTA PPRS pagination returned no new records")
        offset += len(batch)
        if offset > 100_000:
            raise RuntimeError("NSTA PPRS pagination exceeded a safe offset")
    return all_rows


def assert_nsta_refresh_sane(payload: dict[str, Any], previous: dict[str, Any] | None) -> None:
    """Refuse a rewrite whose same-month total or field count jumps implausibly."""
    if not previous:
        return
    previous_months = {
        str(row.get("period")): row
        for row in previous.get("monthly_history") or []
        if isinstance(row, dict) and row.get("period")
    }
    for month in payload.get("monthly_history") or []:
        if not isinstance(month, dict):
            continue
        period = str(month.get("period") or "")
        prior = previous_months.get(period)
        if not prior:
            continue
        old_total = parse_float(prior.get("total_kboed"))
        new_total = parse_float(month.get("total_kboed"))
        if old_total and old_total > 0 and new_total is not None:
            jump = abs(new_total - old_total) / old_total
            if jump > NSTA_JUMP_LIMIT:
                raise RuntimeError(
                    f"NSTA UKCS {period} total jumped {jump:.1%} "
                    f"({old_total} -> {new_total} kboe/d); refusing to publish"
                )
        old_fields = parse_float(prior.get("active_fields"))
        new_fields = parse_float(month.get("active_fields"))
        if old_fields and old_fields > 0 and new_fields is not None:
            jump = abs(new_fields - old_fields) / old_fields
            if jump > NSTA_JUMP_LIMIT:
                raise RuntimeError(
                    f"NSTA UKCS {period} active field count jumped {jump:.1%} "
                    f"({int(old_fields)} -> {int(new_fields)}); refusing to publish"
                )


def load_previous_nsta(path: str = NSTA_JSON_PATH) -> dict[str, Any] | None:
    if not os.path.exists(path):
        return None
    try:
        with open(path, encoding="utf-8") as fh:
            payload = json.load(fh)
    except (OSError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def build_nsta_ukcs() -> dict[str, Any]:
    base = (
        "https://services-eu1.arcgis.com/OZMfUznmLTnWccBc/arcgis/rest/services/"
        "UKCS_hydrocarbon_field_production_reports_PPRS_points_(WGS84)/FeatureServer/0/query"
    )
    # 1. Discover latest PERIODYRMN
    top = fetch_json(
        base,
        {
            "where": "1=1",
            "outFields": "PERIODYRMN,PERIODYR,PERIODMNNM",
            "orderByFields": "PERIODYRMN DESC",
            "resultRecordCount": "1",
            "returnGeometry": "false",
            "f": "json",
        },
    )
    feats = top.get("features") or []
    if not feats:
        raise RuntimeError("NSTA PPRS returned no features")
    latest_ym = str(feats[0]["attributes"]["PERIODYRMN"])
    yr = int(latest_ym[:4])
    mn = int(latest_ym[4:6])
    # Compute 13 months back YYYYMM
    start_year = yr - 1
    start_ym = f"{start_year:04d}{mn:02d}"

    # 2. Fetch UKCS PPRS records from start_ym to latest_ym, then de-duplicate
    # unit-month rows so a second vintage or an overlapping page cannot double
    # the UKCS total.
    all_rows = dedupe_nsta_rows(fetch_nsta_pprs_rows(base, start_ym, latest_ym))

    by_month: dict[str, dict[str, float]] = {}
    fields_latest: dict[str, dict[str, Any]] = {}
    operators_latest: dict[str, dict[str, Any]] = {}
    basins_latest: dict[str, dict[str, Any]] = {}

    BASIN_NAMES = {
        "CNS": "Central North Sea",
        "NNS": "Northern North Sea",
        "WoS": "West of Shetland",
        "SNS": "Southern North Sea",
        "IS": "Irish Sea / East Irish Sea",
        "LAND": "UK Onshore",
    }

    for r in all_rows:
        ym = str(r.get("PERIODYRMN") or "").strip()
        if len(ym) != 6 or not ym.isdigit():
            continue
        if ym < start_ym or ym > latest_ym:
            continue
        period_iso = f"{ym[:4]}-{ym[4:6]}"
        oil = parse_float(r.get("OILPRODMBD")) or 0.0
        cond = parse_float(r.get("GCONDMBD")) or 0.0
        agas = parse_float(r.get("AGASPROMMS")) or 0.0
        dgas = parse_float(r.get("DGASPROMMS")) or 0.0
        gas_mmscfd = agas + dgas
        gas_kboed = (gas_mmscfd * BOE_PER_MMSCF) / 1000.0
        liquids_kbd = oil + cond
        total_kboed = liquids_kbd + gas_kboed

        m_agg = by_month.setdefault(
            period_iso,
            {"oil_kbd": 0.0, "condensate_kbd": 0.0, "gas_mmscfd": 0.0, "total_kboed": 0.0, "active_fields": 0},
        )
        m_agg["oil_kbd"] += oil
        m_agg["condensate_kbd"] += cond
        m_agg["gas_mmscfd"] += gas_mmscfd
        m_agg["total_kboed"] += total_kboed
        if total_kboed > 0.01:
            m_agg["active_fields"] += 1

        if ym == latest_ym and total_kboed > 0.001:
            fname = str(r.get("FIELDNAME") or "UNKNOWN").strip()
            op = str(r.get("ORGGRPNM") or "UNASSIGNED").strip()
            bcode = str(r.get("FIELDAREA") or "OTHER").strip()
            bname = BASIN_NAMES.get(bcode, bcode)

            f_entry = fields_latest.setdefault(
                fname,
                {
                    "field_name": fname,
                    "basin_code": bcode,
                    "basin": bname,
                    "operator_group": op,
                    "oil_kbd": 0.0,
                    "condensate_kbd": 0.0,
                    "gas_mmscfd": 0.0,
                    "total_kboed": 0.0,
                },
            )
            f_entry["oil_kbd"] += oil
            f_entry["condensate_kbd"] += cond
            f_entry["gas_mmscfd"] += gas_mmscfd
            f_entry["total_kboed"] += total_kboed

            op_entry = operators_latest.setdefault(
                op,
                {
                    "operator_group": op,
                    "fields": set(),
                    "oil_kbd": 0.0,
                    "condensate_kbd": 0.0,
                    "gas_mmscfd": 0.0,
                    "total_kboed": 0.0,
                },
            )
            op_entry["fields"].add(fname)
            op_entry["oil_kbd"] += oil
            op_entry["condensate_kbd"] += cond
            op_entry["gas_mmscfd"] += gas_mmscfd
            op_entry["total_kboed"] += total_kboed

            b_entry = basins_latest.setdefault(
                bcode,
                {
                    "basin_code": bcode,
                    "basin": bname,
                    "field_count": 0,
                    "oil_kbd": 0.0,
                    "gas_mmscfd": 0.0,
                    "total_kboed": 0.0,
                },
            )
            b_entry["field_count"] += 1
            b_entry["oil_kbd"] += oil
            b_entry["gas_mmscfd"] += gas_mmscfd
            b_entry["total_kboed"] += total_kboed

    monthly_series = [
        {
            "period": k,
            "oil_kbd": round(v["oil_kbd"], 2),
            "condensate_kbd": round(v["condensate_kbd"], 2),
            "liquids_kbd": round(v["oil_kbd"] + v["condensate_kbd"], 2),
            "gas_mmscfd": round(v["gas_mmscfd"], 2),
            "total_kboed": round(v["total_kboed"], 2),
            "active_fields": int(v["active_fields"]),
        }
        for k, v in sorted(by_month.items())
    ]

    top_fields = sorted(fields_latest.values(), key=lambda x: x["total_kboed"], reverse=True)[:25]
    for f in top_fields:
        f["oil_kbd"] = round(f["oil_kbd"], 2)
        f["condensate_kbd"] = round(f["condensate_kbd"], 2)
        f["gas_mmscfd"] = round(f["gas_mmscfd"], 2)
        f["total_kboed"] = round(f["total_kboed"], 2)

    top_ops = []
    for op in sorted(operators_latest.values(), key=lambda x: x["total_kboed"], reverse=True)[:18]:
        top_ops.append(
            {
                "operator_group": op["operator_group"],
                "field_count": len(op["fields"]),
                "oil_kbd": round(op["oil_kbd"], 2),
                "condensate_kbd": round(op["condensate_kbd"], 2),
                "gas_mmscfd": round(op["gas_mmscfd"], 2),
                "total_kboed": round(op["total_kboed"], 2),
            }
        )

    basins = sorted(basins_latest.values(), key=lambda x: x["total_kboed"], reverse=True)
    for b in basins:
        b["oil_kbd"] = round(b["oil_kbd"], 2)
        b["gas_mmscfd"] = round(b["gas_mmscfd"], 2)
        b["total_kboed"] = round(b["total_kboed"], 2)

    latest_summary = monthly_series[-1]
    year_ago_period = f"{start_year:04d}-{mn:02d}"
    year_ago = next((m for m in monthly_series if m["period"] == year_ago_period), None)

    payload = {
        "schema_version": "1.0.0",
        "fetched_utc": now_utc(),
        "as_of": f"{latest_ym[:4]}-{latest_ym[4:6]}",
        "source_name": "North Sea Transition Authority (NSTA) Open Data — Petroleum Production Reporting System (PPRS)",
        "source_url": "https://www.nstauthority.co.uk/data-and-insights/data/themes/production/",
        "licence": "UK Open Government Licence v3.0 (https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/)",
        "summary": {
            **latest_summary,
            "yoy_total_kboed_change": (
                round(latest_summary["total_kboed"] - year_ago["total_kboed"], 2) if year_ago else None
            ),
            "yoy_total_pct_change": (
                round(((latest_summary["total_kboed"] - year_ago["total_kboed"]) / year_ago["total_kboed"]) * 100.0, 2)
                if year_ago and year_ago["total_kboed"] > 0
                else None
            ),
        },
        "basins": basins,
        "top_operators": top_ops,
        "top_fields": top_fields,
        "monthly_history": monthly_series,
    }
    assert_nsta_refresh_sane(payload, load_previous_nsta())
    return payload


JODI_COUNTRIES = [
    ("US", "United States", "North America"),
    ("CN", "China", "Asia-Pacific"),
    ("IN", "India", "Asia-Pacific"),
    ("JP", "Japan", "Asia-Pacific"),
    ("KR", "South Korea", "Asia-Pacific"),
    ("SG", "Singapore", "Asia-Pacific"),
    ("SA", "Saudi Arabia", "Middle East"),
    ("AE", "United Arab Emirates", "Middle East"),
    ("GB", "United Kingdom", "Europe"),
    ("DE", "Germany", "Europe"),
    ("NL", "Netherlands (ARA Hub Host)", "Europe"),
]


def build_jodi_global_inventories() -> dict[str, Any]:
    wanted_codes = {c[0] for c in JODI_COUNTRIES}
    # Keyed by (country, product, flow, unit) -> {period: value}
    series: dict[tuple[str, str, str, str], dict[str, float]] = {}

    urls = [
        "https://www.jodidata.org/_resources/files/downloads/oil-data/annual-csv/primary/2025.csv",
        "https://www.jodidata.org/_resources/files/downloads/oil-data/annual-csv/primary/primaryyear2026.csv",
        "https://www.jodidata.org/_resources/files/downloads/oil-data/annual-csv/secondary/2025.csv",
        "https://www.jodidata.org/_resources/files/downloads/oil-data/annual-csv/secondary/secondaryyear2026.csv",
    ]
    for url in urls:
        try:
            text = fetch_text(url, timeout=45)
        except Exception as exc:
            print(f"::warning::JODI CSV {url} skipped: {exc}")
            continue
        reader = csv.DictReader(io.StringIO(text))
        for row in reader:
            area = (row.get("REF_AREA") or "").strip()
            if area not in wanted_codes:
                continue
            prod = (row.get("ENERGY_PRODUCT") or "").strip()
            flow = (row.get("FLOW_BREAKDOWN") or "").strip()
            unit = (row.get("UNIT_MEASURE") or "").strip()
            if prod not in {"CRUDEOIL", "TOTPRODS"}:
                continue
            if flow not in {"CLOSTLV", "INDPROD", "REFINOBS", "TOTDEMO"}:
                continue
            if unit not in {"KBBL", "CONVBBL", "KBD"}:
                continue
            period = (row.get("TIME_PERIOD") or "").strip()
            val = parse_float(row.get("OBS_VALUE"))
            if len(period) == 7 and val is not None and val >= 0:
                series.setdefault((area, prod, flow, unit), {})[period] = val

    def pick_series(area: str, prod: str, flow: str, units: list[str]) -> tuple[dict[str, float], str | None]:
        for u in units:
            d = series.get((area, prod, flow, u))
            if d:
                return d, u
        return {}, None

    def shift_year(period: str) -> str:
        y, m = period.split("-")
        return f"{int(y) - 1:04d}-{m}"

    economies: list[dict[str, Any]] = []
    newest_period = ""

    for code, name, region in JODI_COUNTRIES:
        crude_stocks, cs_unit = pick_series(code, "CRUDEOIL", "CLOSTLV", ["KBBL", "CONVBBL"])
        prod_stocks, ps_unit = pick_series(code, "TOTPRODS", "CLOSTLV", ["KBBL", "CONVBBL"])
        crude_prod, _ = pick_series(code, "CRUDEOIL", "INDPROD", ["KBD"])
        ref_intake, _ = pick_series(code, "CRUDEOIL", "REFINOBS", ["KBD"])
        tot_demand, _ = pick_series(code, "TOTPRODS", "TOTDEMO", ["KBD"])

        def latest_metric(data: dict[str, float], scale: float, digits: int = 2) -> dict[str, Any] | None:
            if not data:
                return None
            periods = sorted(data.keys())
            p = periods[-1]
            prev_p = periods[-2] if len(periods) >= 2 else None
            yoy_p = shift_year(p)
            val = round(data[p] * scale, digits)
            mom = round((data[p] - data[prev_p]) * scale, digits) if prev_p else None
            yoy = round((data[p] - data[yoy_p]) * scale, digits) if yoy_p in data else None
            return {
                "period": p,
                "value": val,
                "mom_change": mom,
                "previous_period": prev_p,
                "yoy_change": yoy,
                "yoy_period": yoy_p if yoy is not None else None,
            }

        cs = latest_metric(crude_stocks, 0.001, 2)  # KBBL -> million barrels
        ps = latest_metric(prod_stocks, 0.001, 2)   # KBBL -> million barrels
        cp = latest_metric(crude_prod, 0.001, 2)    # KBD -> mb/d
        ri = latest_metric(ref_intake, 0.001, 2)    # KBD -> mb/d
        td = latest_metric(tot_demand, 0.001, 2)    # KBD -> mb/d

        for m in (cs, ps, cp, ri, td):
            if m and m["period"] > newest_period:
                newest_period = m["period"]

        economies.append(
            {
                "code": code,
                "country": name,
                "region": region,
                "crude_closing_stocks_mb": cs,
                "crude_stocks_raw_unit": cs_unit,
                "product_closing_stocks_mb": ps,
                "product_stocks_raw_unit": ps_unit,
                "crude_production_mbd": cp,
                "refinery_intake_mbd": ri,
                "total_product_demand_mbd": td,
            }
        )

    return {
        "schema_version": "1.0.0",
        "fetched_utc": now_utc(),
        "as_of": newest_period,
        "source_name": "JODI-Oil World Database (IEF / IEA / OPEC / APEC / Eurostat / UNSD)",
        "source_url": "https://www.jodidata.org/oil/",
        "note": (
            "Official monthly closing stock levels (converted from thousand barrels to million barrels) and "
            "crude production, refinery intake and total product demand (converted from kb/d to mb/d). "
            "Where a country does not submit closing stock levels to JODI in a given month, the field is left null."
        ),
        "economies": economies,
        "hub_directory": [
            {
                "id": "us-eia-wpsr",
                "hub": "United States (Commercial Crude, SPR, Cushing & Products)",
                "agency": "U.S. Energy Information Administration (WPSR)",
                "cadence": "Weekly · Wednesdays 10:30 ET",
                "status": "live_automated",
                "internal_href": "/eia-weekly",
                "source_url": "https://www.eia.gov/petroleum/supply/weekly/",
            },
            {
                "id": "global-jodi",
                "hub": "Global 11-Economy Closing Stocks, Intake & Demand",
                "agency": "JODI-Oil World Database (IEF)",
                "cadence": "Monthly · ~20th of each month",
                "status": "live_automated",
                "internal_href": "/tools/global-inventories#jodi-table",
                "source_url": "https://www.jodidata.org/oil/",
            },
            {
                "id": "eu-gie-agsi",
                "hub": "European Union Natural Gas Storage",
                "agency": "Gas Infrastructure Europe (GIE AGSI+)",
                "cadence": "Daily once the free GIE key is configured; currently unavailable without AGSI_API_KEY",
                "status": "key_required",
                "internal_href": "/tools/public-data-monitor",
                "source_url": "https://agsi.gie.eu/",
            },
            {
                "id": "fujairah-foiz",
                "hub": "Middle East Oil Products (Light, Middle & Heavy Distillates)",
                "agency": "Fujairah Oil Industry Zone (FOIZ) / FEDCom",
                "cadence": "Weekly · Wednesdays",
                "status": "public_portal_linked",
                "internal_href": "/tools/global-inventories#regional-hubs",
                "source_url": "https://fujairah.ae/en/",
            },
            {
                "id": "japan-paj-singstat",
                "hub": "Northeast Asia & Singapore Weekly Crude/Products & Trade",
                "agency": "Petroleum Association of Japan (PAJ) & SingStat Table Builder",
                "cadence": "Weekly · Thursdays 12:00 JST (PAJ) / Monthly (SingStat)",
                "status": "public_portal_linked",
                "internal_href": "/tools/global-inventories#regional-hubs",
                "source_url": "https://www.paj.gr.jp/english/",
            },
        ],
    }


def preserve_newer_contract_dates(path: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Do not replace a stored contract with an older official print."""
    if not os.path.exists(path):
        return payload
    try:
        with open(path, encoding="utf-8") as fh:
            prior = json.load(fh)
    except (OSError, json.JSONDecodeError):
        return payload
    prior_by_id = {str(contract.get("id")): contract for contract in prior.get("contracts") or []}
    kept = []
    for contract in payload.get("contracts") or []:
        old = prior_by_id.get(str(contract.get("id")))
        new_date = str(contract.get("report_date") or "")
        old_date = str(old.get("report_date") or "") if isinstance(old, dict) else ""
        if old and old_date and new_date and new_date < old_date:
            print(f"::warning::{contract.get('id')} refresh {new_date} is older than stored {old_date}; keeping stored print.")
            kept.append(old)
        else:
            kept.append(contract)
    payload = {**payload, "contracts": kept}
    dates = [str(contract.get("report_date") or "") for contract in kept if contract.get("report_date")]
    if dates:
        payload["as_of"] = max(dates)
    return payload


def preserve_prior_ice_contracts(path: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Keep previously published ICE COT rows when a refresh returns only CFTC contracts."""
    ice_ids = {spec["id"] for spec in ICE_CONTRACTS}
    current_ids = {str(contract.get("id")) for contract in payload.get("contracts") or []}
    if ice_ids <= current_ids or not os.path.exists(path):
        return payload
    try:
        with open(path, encoding="utf-8") as fh:
            prior = json.load(fh)
    except (OSError, json.JSONDecodeError):
        return payload
    prior_ice = [
        contract
        for contract in prior.get("contracts") or []
        if str(contract.get("id")) in ice_ids and str(contract.get("id")) not in current_ids
    ]
    if not prior_ice:
        return payload
    print(f"::warning::ICE COT missing from this refresh; keeping {len(prior_ice)} prior ICE contract(s).")
    merged = list(payload.get("contracts") or []) + prior_ice
    order_ids = ["ice-brent", "cftc-wti", "ice-dubai", "ice-gasoil", "cftc-ulsd", "cftc-rbob", "cftc-ng"]
    merged.sort(key=lambda item: order_ids.index(item["id"]) if item.get("id") in order_ids else 99)
    payload = {**payload, "contracts": merged}
    dates = [str(contract.get("report_date") or "") for contract in merged if contract.get("report_date")]
    if dates:
        payload["as_of"] = max(dates)
    return payload


def write_json(path: str, payload: dict[str, Any]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)
        fh.write("\n")
    print(f"Wrote {path} (as_of={payload.get('as_of')})")


def main() -> int:
    errors = 0
    for label, path, builder in [
        ("Global Dual COT Positioning", "public/data/global_positioning.json", build_global_positioning),
        ("UK NSTA PPRS Field Production", "public/data/nsta_ukcs.json", build_nsta_ukcs),
        ("JODI Global Visible Inventories", "public/data/global_inventories.json", build_jodi_global_inventories),
    ]:
        try:
            payload = builder()
            if path.endswith("global_positioning.json"):
                payload = preserve_prior_ice_contracts(path, payload)
                payload = preserve_newer_contract_dates(path, payload)
            write_json(path, payload)
        except Exception as exc:
            print(f"::warning::{label} failed ({exc}); keeping prior {path} if present.")
            if not os.path.exists(path):
                errors += 1
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
