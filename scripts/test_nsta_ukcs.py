#!/usr/bin/env python3
"""Unit tests for NSTA UKCS de-duplication and the refresh sanity guard."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fetch_global_public_data import (
    BOE_PER_MMSCF,
    assert_nsta_refresh_sane,
    dedupe_nsta_rows,
)


def row(**kwargs):
    base = {
        "OBJECTID": 1,
        "FIELDNAME": "CULZEAN",
        "UNITNAME": "CULZEAN",
        "PERIODYRMN": "202609",
        "OILPRODMBD": 8.265689,
        "GCONDMBD": 0.0,
        "AGASPROMMS": 337.802101,
        "DGASPROMMS": 0.0,
    }
    base.update(kwargs)
    return base


def kboed(item: dict) -> float:
    liquids = (item.get("OILPRODMBD") or 0.0) + (item.get("GCONDMBD") or 0.0)
    gas = (item.get("AGASPROMMS") or 0.0) + (item.get("DGASPROMMS") or 0.0)
    return liquids + (gas * BOE_PER_MMSCF) / 1000.0


class NstaDedupeTests(unittest.TestCase):
    def test_overlapping_objectid_pages_are_not_summed_twice(self):
        first = row(OBJECTID=10615)
        copy = row(OBJECTID=10615)
        kept = dedupe_nsta_rows([first, copy])
        self.assertEqual(len(kept), 1)
        self.assertAlmostEqual(sum(kboed(item) for item in kept), kboed(first), places=6)

    def test_second_vintage_of_the_same_unit_month_keeps_the_later_objectid(self):
        older = row(OBJECTID=10615, OILPRODMBD=8.265689)
        newer = row(OBJECTID=200001, OILPRODMBD=8.265689)
        kept = dedupe_nsta_rows([older, newer])
        self.assertEqual(len(kept), 1)
        self.assertEqual(kept[0]["OBJECTID"], 200001)
        self.assertAlmostEqual(kboed(kept[0]) * 2, kboed(older) + kboed(newer), places=6)

    def test_distinct_units_that_share_a_field_name_are_kept(self):
        production = row(OBJECTID=1, FIELDNAME="ROUGH", UNITNAME="ROUGH PRODUCTION", AGASPROMMS=0.96, OILPRODMBD=0)
        storage = row(OBJECTID=2, FIELDNAME="ROUGH", UNITNAME="ROUGH STORAGE", AGASPROMMS=0, OILPRODMBD=0)
        kept = dedupe_nsta_rows([production, storage])
        self.assertEqual({item["UNITNAME"] for item in kept}, {"ROUGH PRODUCTION", "ROUGH STORAGE"})

    def test_sanity_guard_rejects_a_doubled_same_month_total(self):
        previous = {
            "monthly_history": [
                {"period": "2026-09", "total_kboed": 955.77, "active_fields": 173},
            ]
        }
        doubled = {
            "monthly_history": [
                {"period": "2026-09", "total_kboed": 1802.93, "active_fields": 332},
            ]
        }
        with self.assertRaises(RuntimeError) as raised:
            assert_nsta_refresh_sane(doubled, previous)
        self.assertIn("2026-09", str(raised.exception))

    def test_sanity_guard_allows_a_normal_revision(self):
        previous = {
            "monthly_history": [
                {"period": "2026-09", "total_kboed": 955.77, "active_fields": 173},
            ]
        }
        revised = {
            "monthly_history": [
                {"period": "2026-09", "total_kboed": 960.10, "active_fields": 174},
            ]
        }
        assert_nsta_refresh_sane(revised, previous)


if __name__ == "__main__":
    unittest.main()
