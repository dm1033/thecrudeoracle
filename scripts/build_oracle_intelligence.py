#!/usr/bin/env python3
"""The Crude Oracle: public-data monitor pipeline.

Builds public/data/oracle_intelligence.json from free public sources:

  EIA Open Data API v2   spot prices, product spots, weekly stocks   EIA_API_KEY
  CFTC public reporting  disaggregated Commitments of Traders        no key
  FRED                   broad dollar index, 10-year real yield      key optional
  GDELT DOC 2.0 API      news volume on oil supply chokepoints       no key
  GIE AGSI+              EU gas storage                              AGSI_API_KEY

Rules this script keeps, because the site publishes whatever it writes:

  * Nothing is invented. There is no fallback value anywhere. A source that
    is unreachable, has no key, or returns something unexpected produces a
    module with status "not_loaded" and a reason, or keeps the last good
    module with its original dates.
  * Every module carries `as_of`, the date of the newest data point in it,
    and `fetched_utc`, when it was last fetched successfully. Neither is
    refreshed unless that module's data was fetched in this run.
  * No figure is derived from a number typed into this file: no assumed
    freight rate, no assumed five-year average, no assumed mean or standard
    deviation. A statistic is computed from fetched history or left out.
  * Output is descriptive. It carries no buy/sell wording, no support or
    resistance levels and no price targets.
  * The file is rewritten only when a module's data changed, so a run that
    finds nothing new does not trigger a redeploy.

Standard library only.
"""

import datetime
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from eia_tables import daily_series as eia_daily_table  # noqa: E402
from eia_tables import weekly_series as eia_weekly_table  # noqa: E402

EIA_API_KEY = (os.environ.get("EIA_API_KEY") or os.environ.get("EIA_API") or "").strip()
FRED_API_KEY = (os.environ.get("FRED_API_KEY") or "").strip()
AGSI_API_KEY = (os.environ.get("AGSI_API_KEY") or os.environ.get("ALSI_API_KEY") or "").strip()
OUTPUT_PATH = os.environ.get("ORACLE_OUTPUT_PATH") or "public/data/oracle_intelligence.json"

SCHEMA_VERSION = "3.0.0"
USER_AGENT = "TheCrudeOracle/1.0 (+https://www.thecrudeoracle.com; public-data-monitor)"
CFTC_WTI_CONTRACT = "067651"  # NYMEX WTI Physical
GDELT_TERMS = ["Strait of Hormuz", "Bab el-Mandeb", "Red Sea tanker", "OPEC quota", "Suez Canal", "Libya oilfield"]
GDELT_QUERY = "(" + " OR ".join(f'"{term}"' for term in GDELT_TERMS) + ") sourcelang:english"
GDELT_BASE = "https://api.gdeltproject.org/api/v2/doc/doc"
GDELT_TERM_MAX_AGE_HOURS = 168  # Keep a per-term figure for a week so a 429 does not blank the card.
GDELT_GAP_SECONDS = 20  # GDELT asks for about five seconds between calls; shared runners use a wider gap after 429s.
# GDELT timelinevol only prints points where coverage was non-zero, at
# irregular intervals, so a quiet week for these phrases is sparse: the
# combined query returned 16 points over 7 days on 2026-12-22. A 24-point
# floor therefore discarded every fresh fetch from 8 Dec onwards and the
# card kept its last good module. Eight points spanning the week is enough
# for the last-24h vs 7-day comparison the card makes.
GDELT_MIN_TIMELINE_POINTS = 8
GDELT_MIN_TERM_POINTS = 8  # Sparse phrases such as Libya oilfield often print fewer than 24 points.


HEADLINE_TERMS = re.compile(
    r"\b(hormuz|opec|suez|red sea|bab[ -]el[ -]mandeb|tankers?|crude|oil(field|fields)?|pipeline|refiner(y|ies))\b",
    re.IGNORECASE,
)
# The published file is checked for these words. A headline that contains one is dropped.
BANNED_HEADLINE = re.compile(
    r"interactive brokers|pepperstone|ic markets|ninjatrader|fp markets|plus500|avatrade|tradestation|bullish|bearish|squeeze|golden cross|resistance",
    re.IGNORECASE,
)


class NotLoaded(Exception):
    """A module could not be built. The message is shown on the site."""


def warn(message):
    print(f"::warning::{message}")


def now_utc():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fetch_json(url, params=None, headers=None, timeout=25):
    """GET a JSON document. Raises NotLoaded with a message that never includes the URL (it may carry a key)."""
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "application/json", **(headers or {})},
    )
    host = urllib.parse.urlsplit(url).netloc
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = ""
            try:
                body = exc.read().decode("utf-8", errors="replace")
            except Exception:
                body = ""
            edge_block = exc.code == 403 and ("Access Denied" in body or "edgesuite.net" in body)
            # Rate limited, gateway timeout, briefly unavailable, or blocked at the CDN edge.
            if (exc.code in (429, 500, 502, 503, 504) or edge_block) and attempt < 4:
                time.sleep(15 * (attempt + 1) if exc.code != 429 else 20 * (attempt + 1))
                continue
            raise NotLoaded(f"{host} answered HTTP {exc.code}") from None
        except (urllib.error.URLError, TimeoutError, OSError):
            if attempt < 4:
                time.sleep(15 * (attempt + 1))
                continue
            raise NotLoaded(f"{host} could not be reached") from None
        except ValueError:
            raise NotLoaded(f"{host} did not return JSON") from None
    raise NotLoaded(f"{host} did not answer")


def number(value):
    """A finite float, or None. Never a default."""
    try:
        result = float(value)
    except (TypeError, ValueError):
        return None
    return result if math.isfinite(result) else None


def mean(values):
    return sum(values) / len(values)


def sample_std(values):
    m = mean(values)
    return math.sqrt(sum((v - m) ** 2 for v in values) / (len(values) - 1))


def change_stats(values, limit=250, minimum=20):
    """Latest change in a newest-first series, and how it compares with earlier changes.

    Returns (change, vs_usual, compared). `vs_usual` is the latest change divided
    by the standard deviation of the earlier changes: 1.0 is a typical-sized
    move, 2.0 is about twice the usual. It is None when there are fewer than
    `minimum` earlier changes or they have no spread.
    """
    if len(values) < 2:
        return None, None, 0
    change = values[0] - values[1]
    earlier = [values[i] - values[i + 1] for i in range(1, min(len(values) - 1, limit + 1))]
    if len(earlier) < minimum:
        return change, None, len(earlier)
    spread = sample_std(earlier)
    return change, (round(change / spread, 2) if spread > 0 else None), len(earlier)


def change_block(points, digits):
    """A change record for a newest-first list of (date, value), or None."""
    change, vs_usual, compared = change_stats([v for _, v in points])
    if change is None:
        return None
    block = {"change": round(change, digits), "previous_date": points[1][0]}
    if vs_usual is not None:
        block["vs_usual"] = vs_usual
        block["changes_compared"] = compared
    return block


def pearson(xs, ys):
    mx, my = mean(xs), mean(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    den = math.sqrt(sum((x - mx) ** 2 for x in xs)) * math.sqrt(sum((y - my) ** 2 for y in ys))
    return None if den == 0 else num / den


# --- EIA ---------------------------------------------------------------------

def eia_window(frequency):
    """Start date and row count that still include the newest print either sort way.

    EIA applies `length` to the filtered rows. A short length with no start can
    be the oldest rows, so a new weekly print never arrives.
    """
    today = datetime.date.today()
    if frequency == "weekly":
        return (today - datetime.timedelta(days=6 * 366)).isoformat(), 400
    return (today - datetime.timedelta(days=460)).isoformat(), 360


def eia_series(route, series_id, frequency, length, start=None):
    """Newest-first list of (period, value) for one EIA v2 series."""
    if not EIA_API_KEY:
        warn("EIA_API_KEY is not set")
        raise NotLoaded("EIA figures are unavailable")
    params = {
        "api_key": EIA_API_KEY,
        "frequency": frequency,
        "data[0]": "value",
        "facets[series][]": series_id,
        "sort[0][column]": "period",
        "sort[0][direction]": "desc",
        "offset": 0,
        "length": length,
    }
    if start:
        params["start"] = start
    payload = fetch_json(
        f"https://api.eia.gov/v2/{route}/data/",
        params,
        timeout=40,
    )
    rows = payload.get("response", {}).get("data") if isinstance(payload, dict) else None
    if not isinstance(rows, list):
        raise NotLoaded(f"EIA returned no data block for {series_id}")
    points = {}
    for row in rows:
        if not isinstance(row, dict) or row.get("series") != series_id:
            continue
        period, value = row.get("period"), number(row.get("value"))
        if isinstance(period, str) and value is not None and value > 0:
            points[period[:10]] = value
    if not points:
        raise NotLoaded(f"EIA returned no usable rows for {series_id}")
    return sorted(points.items(), reverse=True)


def prefer_newer(api_points, table_points):
    """Keep the series whose newest official print is later. Ties keep the API."""
    if api_points and table_points:
        return table_points if table_points[0][0] > api_points[0][0] else api_points
    return api_points or table_points


def eia_series_with_table(route, series_id, frequency, length, start=None):
    """API first. If the API fails or lags the published HTML table, use the table."""
    api_points = None
    try:
        api_points = eia_series(route, series_id, frequency, length, start)
    except NotLoaded as exc:
        warn(f"{series_id}: API not loaded ({exc})")
    table_points = None
    try:
        table_points = eia_weekly_table(series_id) if frequency == "weekly" else eia_daily_table(series_id)
    except Exception as exc:
        warn(f"{series_id}: EIA table not loaded ({exc})")
    points = prefer_newer(api_points, table_points)
    if not points:
        raise NotLoaded(f"EIA returned no usable rows for {series_id}")
    return points


def build_prices():
    daily_start, daily_length = eia_window("daily")
    brent = eia_series_with_table("petroleum/pri/spt", "RBRTE", "daily", daily_length, daily_start)
    wti = eia_series_with_table("petroleum/pri/spt", "RWTC", "daily", daily_length, daily_start)
    wti_by_date = dict(wti)
    shared = next(((day, value, wti_by_date[day]) for day, value in brent if day in wti_by_date), None)
    if shared:
        values = {
            "brent_usd_bbl": round(shared[1], 2),
            "brent_date": shared[0],
            "wti_usd_bbl": round(shared[2], 2),
            "wti_date": shared[0],
            "brent_wti_spread_usd_bbl": round(shared[1] - shared[2], 2),
        }
    else:
        values = {
            "brent_usd_bbl": round(brent[0][1], 2),
            "brent_date": brent[0][0],
            "wti_usd_bbl": round(wti[0][1], 2),
            "wti_date": wti[0][0],
        }

    wti_closes = [v for _, v in wti]
    if len(wti_closes) >= 50:
        values["wti_50d_average_usd_bbl"] = round(mean(wti_closes[:50]), 2)
    if len(wti_closes) >= 200:
        values["wti_200d_average_usd_bbl"] = round(mean(wti_closes[:200]), 2)
    if len(wti_closes) >= 31:
        moves = [abs(wti_closes[i] - wti_closes[i + 1]) for i in range(30)]
        values["wti_30d_average_daily_move_usd_bbl"] = round(mean(moves), 2)

    changes = {}
    for name, series in (("brent", brent), ("wti", wti)):
        block = change_block(series, 2)
        if block:
            changes[name] = block

    try:
        hub = eia_series("natural-gas/pri/fut", "RNGWHHD", "daily", daily_length, daily_start)
        values["henry_hub_usd_mmbtu"] = round(hub[0][1], 2)
        values["henry_hub_date"] = hub[0][0]
        block = change_block(hub, 2)
        if block:
            changes["henry_hub"] = block
    except NotLoaded as exc:
        warn(f"prices: Henry Hub left out ({exc})")

    # Persist NY Harbor product prints for the curve monitor, and the 3-2-1
    # crack when gasoline, diesel and WTI share a trade date.
    try:
        product_start = (datetime.date.today() - datetime.timedelta(days=90)).isoformat()
        gasoline = eia_series_with_table("petroleum/pri/spt", "EER_EPMRU_PF4_Y35NY_DPG", "daily", 80, product_start)
        diesel = eia_series_with_table("petroleum/pri/spt", "EER_EPD2DXL0_PF4_Y35NY_DPG", "daily", 80, product_start)
        values["nyh_gasoline_usd_gal"] = round(gasoline[0][1], 3)
        values["nyh_gasoline_date"] = gasoline[0][0]
        values["nyh_ulsd_usd_gal"] = round(diesel[0][1], 3)
        values["nyh_ulsd_date"] = diesel[0][0]
        gas_change = change_block(gasoline, 3)
        diesel_change = change_block(diesel, 3)
        if gas_change:
            changes["nyh_gasoline"] = gas_change
        if diesel_change:
            changes["nyh_ulsd"] = diesel_change
        if gasoline[0][0] == diesel[0][0] == values["wti_date"]:
            crack = (2 * gasoline[0][1] * 42 + diesel[0][1] * 42 - 3 * values["wti_usd_bbl"]) / 3
            values["crack_321_usd_bbl"] = round(crack, 2)
            values["crack_321_date"] = values["wti_date"]
        else:
            warn("prices: 3-2-1 crack left out (product and crude prints are for different days)")
    except NotLoaded as exc:
        warn(f"prices: NY Harbor products left out ({exc})")

    if changes:
        values["changes"] = changes

    # Same rule as publishedNoteDates(): a Brent trade date inside the daily
    # EIA window, with a WTI print on or before that date so the note can render.
    oldest_wti = min(wti_by_date) if wti_by_date else None
    values["daily_note_dates"] = [
        day for day, _ in brent if day >= daily_start and oldest_wti is not None and oldest_wti <= day
    ][:daily_length]

    return {
        "as_of": values["brent_date"] if values["brent_date"] == values["wti_date"] else max(values["brent_date"], values["wti_date"]),
        "source_name": "U.S. Energy Information Administration, Open Data API v2",
        "source_url": "https://www.eia.gov/opendata/",
        "data_type": "delayed",
        "values": values,
        "wti_history": [{"date": d, "usd_bbl": round(v, 2)} for d, v in wti],
    }


def stock_block(points):
    latest_date, latest = points[0]
    block = {"week_ending": latest_date, "million_barrels": round(latest / 1000, 3)}
    if len(points) > 1:
        block["change_million_barrels"] = round((latest - points[1][1]) / 1000, 3)
        block["previous_week_ending"] = points[1][0]
        _, vs_usual, compared = change_stats([v for _, v in points], limit=52)
        if vs_usual is not None:
            block["change_vs_usual"] = vs_usual
            block["changes_compared"] = compared
    history = [v for _, v in points[:52]]
    if len(history) >= 26:
        spread = sample_std(history)
        block["weeks_in_comparison"] = len(history)
        block["average_million_barrels"] = round(mean(history) / 1000, 3)
        if spread > 0:
            block["z_score"] = round((latest - mean(history)) / spread, 2)
    return block


def build_inventories():
    weekly_start, weekly_length = eia_window("weekly")
    crude = eia_series_with_table("petroleum/stoc/wstk", "WCESTUS1", "weekly", weekly_length, weekly_start)
    values = {"us_commercial_crude": stock_block(crude)}
    try:
        cushing = eia_series_with_table("petroleum/stoc/wstk", "W_EPC0_SAX_YCUOK_MBBL", "weekly", weekly_length, weekly_start)
        values["cushing"] = stock_block(cushing)
    except NotLoaded as exc:
        warn(f"inventories: Cushing left out ({exc})")
    return {
        "as_of": crude[0][0],
        "source_name": "EIA Weekly Petroleum Status Report",
        "source_url": "https://www.eia.gov/petroleum/supply/weekly/",
        "data_type": "delayed",
        "values": values,
    }


# --- CFTC --------------------------------------------------------------------

def build_positioning():
    rows = fetch_json(
        "https://publicreporting.cftc.gov/resource/72hh-3qpy.json",
        {
            "$where": f"cftc_contract_market_code='{CFTC_WTI_CONTRACT}'",
            "$order": "report_date_as_yyyy_mm_dd DESC",
            "$limit": 130,
        },
    )
    if not isinstance(rows, list):
        raise NotLoaded("CFTC did not return a list of reports")

    def first(row, *columns):
        for column in columns:
            value = number(row.get(column))
            if value is not None and value >= 0:
                return value
        return None

    reports = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        date = row.get("report_date_as_yyyy_mm_dd")
        long_ = first(row, "m_money_positions_long_all")
        short = first(row, "m_money_positions_short_all")
        open_interest = first(row, "open_interest_all")
        # A report missing a core field is dropped, never read as zero.
        if not isinstance(date, str) or long_ is None or short is None or not open_interest:
            continue
        report = {"date": date[:10], "long": int(long_), "short": int(short), "open_interest": int(open_interest)}
        # The dataset is not consistent about the _all suffix, so both spellings are tried.
        producer_long = first(row, "prod_merc_positions_long_all", "prod_merc_positions_long")
        producer_short = first(row, "prod_merc_positions_short_all", "prod_merc_positions_short")
        if producer_long is not None and producer_short is not None:
            report["producer_net"] = int(producer_long) - int(producer_short)
        reports.append(report)
    reports.sort(key=lambda r: r["date"], reverse=True)
    if not reports:
        sample = rows[0] if rows and isinstance(rows[0], dict) else {}
        columns = sorted(k for k in sample if "m_money_positions" in k or "open_interest_all" in k or "report_date" in k)
        raise NotLoaded(
            f"CFTC returned no usable reports for contract {CFTC_WTI_CONTRACT} ({len(rows)} rows; columns seen: {columns})"
        )
    if "producer_net" not in reports[0]:
        sample = rows[0] if isinstance(rows[0], dict) else {}
        warn(f"positioning: producer/merchant net left out; columns seen: {sorted(k for k in sample if 'prod_merc' in k)}")

    latest = reports[0]
    window_start = datetime.date.fromisoformat(latest["date"]) - datetime.timedelta(days=364)
    window = [report for report in reports if datetime.date.fromisoformat(report["date"]) >= window_start]
    net = latest["long"] - latest["short"]
    values = {
        "managed_money_long": latest["long"],
        "managed_money_short": latest["short"],
        "managed_money_net": net,
        "managed_money_net_pct_open_interest": round(100 * net / latest["open_interest"], 2),
        "open_interest": latest["open_interest"],
    }
    if "producer_net" in latest:
        values["producer_merchant_net"] = latest["producer_net"]
    if len(reports) > 1:
        previous = reports[1]
        values["net_change"] = net - (previous["long"] - previous["short"])
        values["previous_report_date"] = previous["date"]
        _, vs_usual, compared = change_stats([r["long"] - r["short"] for r in window], limit=len(window))
        if vs_usual is not None:
            values["net_change_vs_usual"] = vs_usual
            values["net_changes_compared"] = compared
    nets = [r["long"] - r["short"] for r in window]
    if len(nets) >= 26 and max(nets) > min(nets):
        # Where the latest net sits between the lowest and highest net of the period.
        values["net_position_in_range_pct"] = round(100 * (net - min(nets)) / (max(nets) - min(nets)), 1)
        values["reports_in_range"] = len(nets)
        values["range_low_net"] = min(nets)
        values["range_high_net"] = max(nets)
    return {
        "as_of": latest["date"],
        "source_name": "CFTC Disaggregated Commitments of Traders, futures only",
        "source_url": "https://publicreporting.cftc.gov/d/72hh-3qpy",
        "data_type": "delayed",
        "values": values,
    }


# --- FRED --------------------------------------------------------------------

def fetch_text(url, params=None, timeout=60):
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    host = urllib.parse.urlsplit(url).netloc
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/csv,*/*"})
    reason = "did not answer"
    for attempt in range(2):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as exc:
            raise NotLoaded(f"{host} answered HTTP {exc.code}") from None
        except TimeoutError:
            reason = f"timed out after {timeout}s"
        except urllib.error.URLError as exc:
            timed_out = isinstance(exc.reason, TimeoutError) or "timed out" in str(exc.reason)
            reason = f"timed out after {timeout}s" if timed_out else f"connection failed ({exc.reason.__class__.__name__})"
        except OSError as exc:
            reason = f"connection failed ({exc.__class__.__name__})"
        if attempt == 0:
            time.sleep(5)
    raise NotLoaded(f"{host} {reason}")


def fred_series(series_id, limit=80):
    """Newest-first (date, value). Uses the FRED API with a key, else FRED's public CSV download."""
    points = {}
    if FRED_API_KEY:
        payload = fetch_json(
            "https://api.stlouisfed.org/fred/series/observations",
            {"series_id": series_id, "api_key": FRED_API_KEY, "file_type": "json", "sort_order": "desc", "limit": limit},
        )
        observations = payload.get("observations") if isinstance(payload, dict) else None
        if not isinstance(observations, list):
            raise NotLoaded(f"FRED returned no observations for {series_id}")
        for obs in observations:
            if isinstance(obs, dict) and isinstance(obs.get("date"), str):
                value = number(obs.get("value"))
                if value is not None:
                    points[obs["date"][:10]] = value
    else:
        start = (datetime.date.today() - datetime.timedelta(days=200)).isoformat()
        text = fetch_text("https://fred.stlouisfed.org/graph/fredgraph.csv", {"id": series_id, "cosd": start})
        lines = text.strip().splitlines()
        # First line is the header: a date column, then the series id.
        if not lines or series_id not in lines[0]:
            raise NotLoaded(f"FRED did not return a CSV for {series_id}")
        for line in lines[1:]:
            parts = line.split(",")
            if len(parts) != 2:
                continue
            day, value = parts[0].strip(), number(parts[1])
            try:
                datetime.date.fromisoformat(day)
            except ValueError:
                continue
            if value is not None:  # FRED writes "." or blank for a day with no print
                points[day] = value
    if not points:
        raise NotLoaded(f"FRED returned no usable observations for {series_id}")
    return sorted(points.items(), reverse=True)[:limit]


def change_correlation(series_a, series_b, window=30):
    """Correlation of day-to-day changes on the dates both series have. None if too few."""
    b = dict(series_b)
    shared = [(d, a, b[d]) for d, a in series_a if d in b][: window + 1]
    if len(shared) < 21:
        return None, 0
    da = [shared[i][1] - shared[i + 1][1] for i in range(len(shared) - 1)]
    db = [shared[i][2] - shared[i + 1][2] for i in range(len(shared) - 1)]
    result = pearson(da, db)
    return (None if result is None else round(result, 2)), len(da)


def build_macro(wti_history):
    dollar = fred_series("DTWEXBGS")
    real_yield = fred_series("DFII10")
    values = {
        "broad_dollar_index": round(dollar[0][1], 2),
        "broad_dollar_date": dollar[0][0],
        "real_yield_10y_pct": round(real_yield[0][1], 2),
        "real_yield_date": real_yield[0][0],
    }
    for key, series, digits in (("broad_dollar", dollar, 2), ("real_yield_10y", real_yield, 2)):
        block = change_block(series, digits)
        if block:
            values[f"{key}_change"] = block
    if not wti_history:
        # No EIA key in this run: FRED republishes the same EIA daily WTI spot series.
        try:
            wti_history = fred_series("DCOILWTICO")
        except NotLoaded as exc:
            warn(f"macro: correlations left out ({exc})")
    if wti_history:
        for key, series in (("wti_vs_broad_dollar", dollar), ("wti_vs_real_yield_10y", real_yield)):
            correlation, days = change_correlation(wti_history, series, window=30)
            if correlation is not None:
                values[f"{key}_correlation"] = correlation
                values[f"{key}_days"] = days
            corr60, days60 = change_correlation(wti_history, series, window=60)
            if corr60 is not None:
                values[f"{key}_60d_correlation"] = corr60
                values[f"{key}_60d_days"] = days60
    try:
        brent_history = fred_series("DCOILBRENTEU")
        for key, series in (("brent_vs_broad_dollar", dollar), ("brent_vs_real_yield_10y", real_yield)):
            corr60, days60 = change_correlation(brent_history, series, window=60)
            if corr60 is not None:
                values[f"{key}_60d_correlation"] = corr60
                values[f"{key}_60d_days"] = days60
    except NotLoaded as exc:
        warn(f"macro: brent 60d correlations left out ({exc})")
    return {
        "as_of": max(dollar[0][0], real_yield[0][0]),
        "source_name": "Board of Governors of the Federal Reserve System, via FRED",
        "source_url": "https://fred.stlouisfed.org/",
        "data_type": "delayed",
        "values": values,
    }


# --- GDELT -------------------------------------------------------------------

def gdelt_time(text):
    return datetime.datetime.strptime(text, "%Y%m%dT%H%M%SZ").replace(tzinfo=datetime.timezone.utc)


def gdelt_timeline(query, minimum_points=GDELT_MIN_TIMELINE_POINTS):
    """Coverage share over the last seven days for one query: sorted (time, percent of all coverage) points."""
    last_error = None
    for attempt in range(3):
        try:
            timeline = fetch_json(GDELT_BASE, {"query": query, "mode": "timelinevol", "timespan": "7d", "format": "json"})
        except NotLoaded as exc:
            last_error = exc
            time.sleep(GDELT_GAP_SECONDS)
            continue
        series = timeline.get("timeline") if isinstance(timeline, dict) else None
        points = []
        if isinstance(series, list) and series and isinstance(series[0], dict):
            for point in series[0].get("data") or []:
                value = number(point.get("value")) if isinstance(point, dict) else None
                try:
                    when = gdelt_time(point["date"])
                except (KeyError, TypeError, ValueError):
                    continue
                if value is not None and value >= 0:
                    points.append((when, value))
        if len(points) >= minimum_points:
            points.sort()
            return points
        # A successful response with too few points is deterministic:
        # asking again seconds later returns the same sparse timeline and
        # only spends GDELT's rate limit (the 429s recorded on the card).
        # Fail this module once and keep the last good one, honestly dated.
        raise NotLoaded("GDELT returned too few timeline points")
    raise last_error or NotLoaded("GDELT returned too few timeline points")


def coverage_summary(points):
    """Last-24-hour and seven-day average share from sorted points, or None when the week is empty."""
    newest = points[-1][0]
    last_day = [v for when, v in points if newest - when < datetime.timedelta(hours=24)]
    week_average = mean([v for _, v in points])
    if week_average <= 0 or not last_day:
        return None
    return {
        "as_of": newest.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "share_last_24h_pct": round(mean(last_day), 4),
        "share_7d_average_pct": round(week_average, 4),
        "share_last_24h_vs_7d_average": round(mean(last_day) / week_average, 2),
    }


def recent_terms(previous_module, now):
    """Per-term figures from the last file that are still recent enough to show, keyed by term."""
    values = previous_module.get("values") if isinstance(previous_module, dict) else None
    kept = {}
    for entry in (values.get("terms") if isinstance(values, dict) else None) or []:
        if not isinstance(entry, dict) or entry.get("term") not in GDELT_TERMS:
            continue
        try:
            fetched = datetime.datetime.strptime(entry["fetched_utc"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)
        except (KeyError, TypeError, ValueError):
            continue
        if now - fetched <= datetime.timedelta(hours=GDELT_TERM_MAX_AGE_HOURS):
            kept[entry["term"]] = entry
    return kept


def collect_headlines(listing):
    """Oil-supply headlines from a GDELT artlist payload. Raises NotLoaded when the payload is not a list."""
    articles = listing.get("articles") if isinstance(listing, dict) else None
    if not isinstance(articles, list):
        raise NotLoaded("GDELT article list was not usable")
    headlines = []
    seen = set()
    for article in articles:
        if not isinstance(article, dict):
            continue
        title, url, domain = article.get("title"), article.get("url"), article.get("domain")
        if not (isinstance(title, str) and isinstance(url, str) and isinstance(domain, str)):
            continue
        title = " ".join(title.split())
        if not title or not url.startswith("https://") or domain in seen:
            continue
        # GDELT matches the article body, so many hits are only loosely related.
        # Keep a headline only when the headline itself is about oil supply.
        if not HEADLINE_TERMS.search(title) or BANNED_HEADLINE.search(title):
            continue
        seen.add(domain)
        try:
            seen_at = gdelt_time(article.get("seendate")).strftime("%Y-%m-%dT%H:%M:%SZ")
        except (TypeError, ValueError):
            continue
        headlines.append({"title": title[:200], "domain": domain[:80], "url": url[:500], "seen_utc": seen_at})
        if len(headlines) == 10:
            break
    return headlines


def previous_headlines(previous_module):
    """Headlines already stored, kept only when each field is still well formed."""
    values = previous_module.get("values") if isinstance(previous_module, dict) else None
    items = values.get("headlines") if isinstance(values, dict) else None
    if not isinstance(items, list):
        return []
    kept = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title, url, domain, seen_at = item.get("title"), item.get("url"), item.get("domain"), item.get("seen_utc")
        if not all(isinstance(part, str) and part.strip() for part in (title, url, domain, seen_at)):
            continue
        if not url.startswith("https://"):
            continue
        kept.append({"title": title[:200], "domain": domain[:80], "url": url[:500], "seen_utc": seen_at})
    return kept


def build_news(previous_module=None):
    base = GDELT_BASE
    points = gdelt_timeline(GDELT_QUERY)
    newest = points[-1][0]
    summary = coverage_summary(points)
    if summary is None:
        raise NotLoaded("GDELT returned an empty timeline")
    summary.pop("as_of")

    values = {
        **summary,
        "timeline_points": len(points),
        "timeline": [{"t": when.strftime("%Y-%m-%dT%H:%M:%SZ"), "share_pct": round(value, 4)} for when, value in points],
        "search_terms": list(GDELT_TERMS),
    }

    time.sleep(GDELT_GAP_SECONDS)
    headlines = []
    headlines_note = None
    try:
        listing = fetch_json(
            base,
            {"query": GDELT_QUERY, "mode": "artlist", "maxrecords": 75, "sort": "datedesc", "timespan": "3d", "format": "json"},
        )
        headlines = collect_headlines(listing)
        if not headlines:
            headlines_note = "No recent headline matched the oil-supply terms. The coverage figure does not depend on headlines."
    except NotLoaded as exc:
        warn(f"news: headline list was not usable ({exc})")
        headlines = previous_headlines(previous_module)
        headlines_note = (
            "Headlines are from the previous fetch. A newer article list was not available."
            if headlines
            else "Headlines were not available on the last fetch. The coverage figure does not depend on them."
        )
    values["headlines"] = headlines
    if headlines_note:
        values["headlines_note"] = headlines_note

    # One search term at a time, with a gap between calls. A refusal is recorded
    # for that term and the next term is still requested. Stopping early used to
    # leave the same terms without figures on every later run, because the terms
    # with no stored figure were always asked first. Earlier figures are kept,
    # each with its own dates, until they are too old to show.
    fetched_now = now_utc()
    terms = recent_terms(previous_module, datetime.datetime.now(datetime.timezone.utc))
    missing = {}
    for term in GDELT_TERMS:
        time.sleep(GDELT_GAP_SECONDS)
        try:
            term_summary = coverage_summary(
                gdelt_timeline(f'"{term}" sourcelang:english', minimum_points=GDELT_MIN_TERM_POINTS)
            )
        except NotLoaded as exc:
            warn(f"news: per-term coverage missed '{term}' ({exc})")
            if term not in terms:
                missing[term] = str(exc)
            continue
        if term_summary is None:
            if term not in terms:
                missing[term] = "GDELT returned an empty week for this term"
            continue
        terms[term] = {"term": term, **term_summary, "fetched_utc": fetched_now}
        missing.pop(term, None)
    values["terms"] = [terms[term] for term in GDELT_TERMS if term in terms]
    values["terms_without_figures"] = [{"term": term, "reason": missing[term]} for term in GDELT_TERMS if term in missing]

    return {
        "as_of": newest.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source_name": "The GDELT Project, DOC 2.0 API",
        "source_url": "https://www.gdeltproject.org/",
        "data_type": "delayed",
        "values": values,
    }


# --- GIE AGSI+ ---------------------------------------------------------------

def build_gas_storage():
    if not AGSI_API_KEY:
        warn("AGSI_API_KEY is not set")
        raise NotLoaded(
            "GIE AGSI+ EU gas storage needs a free GIE API key. Register at https://agsi.gie.eu/account. "
            "The same account covers GIE ALSI. Add AGSI_API_KEY as a GitHub Actions secret and as a Vercel "
            "environment variable. No storage figure is shown until that key is set."
        )
    payload = fetch_json(
        "https://agsi.gie.eu/api",
        {"type": "eu", "size": 5},
        headers={"x-key": AGSI_API_KEY, "Accept": "application/json"},
    )
    if isinstance(payload, dict) and payload.get("error"):
        raise NotLoaded(
            "GIE AGSI+ EU gas storage needs a free GIE API key. Register at https://agsi.gie.eu/account. "
            "The same account covers GIE ALSI. Add AGSI_API_KEY as a GitHub Actions secret and as a Vercel "
            "environment variable. No storage figure is shown until that key is set."
        )
    rows = payload.get("data") if isinstance(payload, dict) else None
    best = None
    for row in rows if isinstance(rows, list) else []:
        if not isinstance(row, dict):
            continue
        day, full = row.get("gasDayStart"), number(row.get("full"))
        if isinstance(day, str) and full is not None and 0 <= full <= 100:
            if best is None or day > best[0]:
                best = (day[:10], full, number(row.get("trend")))
    if best is None:
        raise NotLoaded("GIE AGSI+ returned no usable EU storage row")
    values = {"eu_storage_pct_full": round(best[1], 2)}
    if best[2] is not None:
        values["daily_change_pct_points"] = round(best[2], 2)
    return {
        "as_of": best[0],
        "source_name": "Gas Infrastructure Europe, AGSI+",
        "source_url": "https://agsi.gie.eu/",
        "data_type": "delayed",
        "values": values,
    }


# --- assembly ----------------------------------------------------------------

def load_previous():
    try:
        with open(OUTPUT_PATH, encoding="utf-8") as handle:
            data = json.load(handle)
    except (OSError, ValueError):
        return {}
    modules = data.get("modules") if isinstance(data, dict) else None
    if data.get("schema_version") != SCHEMA_VERSION or not isinstance(modules, dict):
        return {}
    return modules


def comparable(module):
    return {k: v for k, v in module.items() if k != "fetched_utc"}


def main():
    previous = load_previous()
    stamp = now_utc()
    modules, fresh = {}, 0
    wti_history = []

    def run(name, builder):
        nonlocal fresh
        try:
            module = {"status": "ok", "fetched_utc": stamp, **builder()}
            fresh += 1
            print(f"{name}: ok, as of {module['as_of']}")
            return module
        except NotLoaded as exc:
            reason = str(exc)
        except Exception as exc:  # A bug in one module must not take the others down.
            reason = f"unexpected {exc.__class__.__name__}"
        old = previous.get(name)
        if isinstance(old, dict) and old.get("status") == "ok":
            warn(f"{name}: {reason}; keeping the module fetched {old.get('fetched_utc')}")
            return old
        warn(f"{name}: not loaded ({reason})")
        return {"status": "not_loaded", "reason": reason}

    # Inventories first: a slow price fetch must not delay the WPSR week.
    modules["inventories"] = run("inventories", build_inventories)
    prices = run("prices", build_prices)
    if prices.get("status") == "ok":
        wti_history = [(p["date"], p["usd_bbl"]) for p in prices.pop("wti_history", [])]
    modules["prices"] = prices
    modules["positioning"] = run("positioning", build_positioning)
    modules["macro"] = run("macro", lambda: build_macro(wti_history))
    modules["news"] = run("news", lambda: build_news(previous.get("news")))
    modules["gas_storage"] = run("gas_storage", build_gas_storage)

    changed = {k: comparable(v) for k, v in modules.items()} != {k: comparable(v) for k, v in previous.items()}
    if not changed:
        print("Nothing changed since the last run; leaving the file untouched.")
        return 0 if fresh else 1

    payload = {
        "schema_version": SCHEMA_VERSION,
        "generated_utc": stamp,
        "publisher": "The Crude Oracle (https://www.thecrudeoracle.com)",
        "notice": (
            "Delayed public data for information only. Not financial advice. "
            "This product uses the FRED API but is not endorsed or certified by the Federal Reserve Bank of St. Louis."
        ),
        "modules": modules,
    }
    os.makedirs(os.path.dirname(OUTPUT_PATH) or ".", exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    print(f"Wrote {OUTPUT_PATH}")
    return 0 if fresh else 1


if __name__ == "__main__":
    sys.exit(main())
