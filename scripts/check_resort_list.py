#!/usr/bin/env python3
"""Validate data/resort-list.csv. Standard library only.

Usage: python3 scripts/check_resort_list.py [path]
Exits 1 and prints every problem if the file is invalid.
"""
import csv
import re
import sys
from collections import Counter
from datetime import date

COLUMNS = [
    "id", "name_ja", "name_en", "name_zh_tw", "prefecture", "region",
    "municipality_en", "municipality_ja", "lat", "lon", "season_2026_27",
    "season_note", "listed_on", "navitime_url", "snowjapan_url",
    "official_url", "notes", "checked_at",
]
REQUIRED = ["id", "name_ja", "name_en", "prefecture", "region", "lat", "lon",
            "season_2026_27", "listed_on", "checked_at"]
REGIONS = {"hokkaido", "tohoku", "kanto", "chubu", "kansai", "chugoku",
           "shikoku", "kyushu"}
SEASON = {"planned", "unconfirmed", "not_operating"}
SOURCES = {"navitime", "snowjapan-hokkaido"}
ID_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
# Rough bounding box for Japan's ski areas.
LAT_RANGE, LON_RANGE = (30.0, 45.6), (129.0, 146.0)


def main(path: str) -> int:
    errors: list[str] = []
    with open(path, encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != COLUMNS:
            errors.append(f"header must be: {','.join(COLUMNS)}")
            print("\n".join(errors))
            return 1
        rows = list(reader)

    ids = Counter(r["id"] for r in rows)
    names = Counter((r["name_ja"], r["municipality_ja"]) for r in rows)
    for n, r in enumerate(rows, start=2):
        where = f"line {n} ({r['id'] or '?'})"
        for col in REQUIRED:
            if not r[col].strip():
                errors.append(f"{where}: {col} is empty")
        if r["id"] and not ID_RE.match(r["id"]):
            errors.append(f"{where}: id must be lowercase-kebab-case")
        if ids[r["id"]] > 1:
            errors.append(f"{where}: duplicate id")
        if names[(r["name_ja"], r["municipality_ja"])] > 1:
            errors.append(f"{where}: duplicate name_ja + municipality_ja")
        if r["region"] and r["region"] not in REGIONS:
            errors.append(f"{where}: unknown region {r['region']!r}")
        if r["season_2026_27"] and r["season_2026_27"] not in SEASON:
            errors.append(f"{where}: season_2026_27 must be one of {sorted(SEASON)}")
        listed = {s for s in r["listed_on"].split("|") if s}
        if listed - SOURCES:
            errors.append(f"{where}: unknown listed_on {sorted(listed - SOURCES)}")
        if "navitime" in listed and not r["navitime_url"]:
            errors.append(f"{where}: listed on navitime but navitime_url is empty")
        if "snowjapan-hokkaido" in listed and not r["snowjapan_url"]:
            errors.append(f"{where}: listed on snowjapan-hokkaido but snowjapan_url is empty")
        try:
            lat, lon = float(r["lat"]), float(r["lon"])
            if not (LAT_RANGE[0] <= lat <= LAT_RANGE[1] and LON_RANGE[0] <= lon <= LON_RANGE[1]):
                errors.append(f"{where}: lat/lon outside Japan")
        except ValueError:
            errors.append(f"{where}: lat/lon must be numbers")
        try:
            date.fromisoformat(r["checked_at"])
        except ValueError:
            errors.append(f"{where}: checked_at must be YYYY-MM-DD")
        for col in ("navitime_url", "snowjapan_url", "official_url"):
            if r[col] and not r[col].startswith("https://"):
                errors.append(f"{where}: {col} must start with https://")

    if errors:
        print("\n".join(errors))
        print(f"\n{len(errors)} problem(s) in {path}")
        return 1
    by_region = Counter(r["region"] for r in rows)
    print(f"OK: {len(rows)} resorts in {path} " + str(dict(by_region)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "data/resort-list.csv"))
