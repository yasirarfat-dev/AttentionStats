#!/usr/bin/env python3
"""Capture a local, read-only Android battery/CPU sample for Attention Stats."""

import argparse
import csv
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
import shlex
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PACKAGES = ("com.attentionstats.debug", "attention.stats")


def parse_stats(source: str, uid: str) -> dict:
    rows = list(csv.reader(source.splitlines()))

    def record(owner, category, kind, *, required=True):
        matches = [row[4:] for row in rows if row[:4] == ["9", owner, category, kind]]
        if len(matches) > 1 or (required and not matches):
            raise ValueError(f"Missing or ambiguous {kind} battery record")
        return matches[0] if matches else None

    if record("0", "i", "vers")[0] != "36":
        raise ValueError("Unsupported Android battery checkin format")
    battery = record("0", "l", "bt")
    cpu = record(uid, "l", "cpu", required=False)
    power = record(uid, "l", "pwi", required=False)
    if power is not None and power[0] != "uid":
        raise ValueError("Unexpected per-app battery estimate")
    estimate = float(power[1]) if power is not None else None
    if estimate is not None and (not math.isfinite(estimate) or estimate < 0):
        raise ValueError("Invalid per-app battery estimate")
    sample = {
        "statsStartWallMs": int(battery[5]),
        "statsStartCount": int(battery[0]),
        "onBatteryMs": int(battery[1]),
        "onBatteryScreenOffMs": int(battery[6]),
        "cpuUserMs": int(cpu[0]) if cpu is not None else None,
        "cpuSystemMs": int(cpu[1]) if cpu is not None else None,
        "estimatedAppMah": estimate,
    }
    if any(value < 0 for value in sample.values() if value is not None):
        raise ValueError("Invalid cumulative battery counter")
    return sample


def snapshot(adb: str, serial: str, package: str) -> dict:
    def shell(*args):
        command = shlex.join(args)
        return subprocess.run([adb, "-s", serial, "shell", command], text=True,
                              encoding="utf-8", check=True, capture_output=True,
                              timeout=30).stdout.strip()

    packages = shell("cmd", "package", "list", "packages", "-U", "--user", "0", package)
    ids = re.findall(rf"(?m)^package:{re.escape(package)} uid:([0-9]+)$", packages)
    if len(ids) != 1:
        raise ValueError("The selected package needs one install for Android user 0")
    uid = ids[0]
    paths = shell("pm", "path", "--user", "0", package).splitlines()
    if not paths or any(not path.startswith("package:") for path in paths):
        raise ValueError("Could not identify the installed APKs")
    hashes = shell("sha256sum", *[path.removeprefix("package:") for path in paths])
    digests = sorted(re.findall(r"(?m)^([a-f0-9]{64})[ \t]+", hashes))
    if len(digests) != len(paths):
        raise ValueError("Could not hash the installed APKs")
    info = shell("dumpsys", "package", package)
    version = re.search(r"(?m)^\s*versionName=(\S+)$", info)
    code = re.search(r"(?m)^\s*versionCode=(\d+)\b", info)
    if version is None or code is None:
        raise ValueError("Could not read the installed version")
    api = int(shell("getprop", "ro.build.version.sdk"))

    # Filter on-device so package lists, app activity and history never enter the snapshot.
    # AOSP -c emits current data without clearing the prior completed window.
    selector = (f'($2==0 && ($4=="vers" || $4=="bt")) || '
                f'($2=={uid} && ($4=="cpu" || $4=="pwi"))')
    data = shell("sh", "-c", f"dumpsys batterystats -c | awk -F, {shlex.quote(selector)}")
    if paths != shell("pm", "path", "--user", "0", package).splitlines():
        raise ValueError("The package changed during capture")
    return {"capturedUtc": datetime.now(timezone.utc).isoformat(), "package": package,
            "versionName": version[1], "versionCode": int(code[1]), "androidApi": api,
            "apkSha256": digests, **parse_stats(data, uid)}


def interval(before: dict, after: dict) -> dict:
    build = ("package", "versionName", "versionCode", "androidApi", "apkSha256")
    if any(before[field] != after[field] for field in build):
        raise ValueError("Installed build or Android version changed")
    window = ("statsStartWallMs", "statsStartCount")
    if any(before[field] != after[field] for field in window):
        raise ValueError("Android battery stats window changed")
    if datetime.fromisoformat(before["capturedUtc"]) >= datetime.fromisoformat(after["capturedUtc"]):
        raise ValueError("Provide the earlier snapshot first")

    def delta(field):
        start, end = before[field], after[field]
        if start is None or end is None:
            return None
        change = end - start
        if not math.isfinite(change) or change < 0:
            raise ValueError(f"Invalid change in {field}")
        return change

    battery_ms = delta("onBatteryMs")
    screen_off_ms = delta("onBatteryScreenOffMs")
    if not battery_ms:
        raise ValueError("No on-battery time between these snapshots")
    if screen_off_ms is None or screen_off_ms > battery_ms:
        raise ValueError("Screen-off time does not match the battery interval")
    hours = battery_ms / 3_600_000
    user, system = delta("cpuUserMs"), delta("cpuSystemMs")
    cpu = user + system if user is not None and system is not None else None
    mah = delta("estimatedAppMah")
    return {"onBatteryMs": battery_ms, "onBatteryScreenOffMs": screen_off_ms,
            "cpuMs": cpu, "estimatedAppMah": mah,
            "cpuMsPerOnBatteryHour": cpu / hours if cpu is not None else None,
            "estimatedAppMahPerOnBatteryHour": mah / hours if mah is not None else None}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--serial", help="Explicit adb target for a snapshot")
    action.add_argument("--compare", type=Path, nargs=2, metavar=("BEFORE", "AFTER"),
                        help="Calculate one interval from two existing snapshots on the same phone")
    parser.add_argument("--adb", default="adb", help="Path to adb if it is outside PATH")
    parser.add_argument("--package", choices=PACKAGES, default=PACKAGES[0])
    args = parser.parse_args()
    try:
        if args.compare:
            before, after = (json.loads(path.read_text(encoding="utf-8")) for path in args.compare)
            print(json.dumps(interval(before, after), indent=2))
            return
        sample = snapshot(args.adb, args.serial, args.package)
    except (OSError, IndexError, KeyError, TypeError, ValueError, subprocess.SubprocessError) as error:
        reason = str(error) if isinstance(error, ValueError) else type(error).__name__
        parser.exit(1, f"Could not process battery stats ({reason}).\n")
    output = ROOT / ".cache/battery-baseline"
    output.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    path = output / (stamp + ".json")
    with path.open("x", encoding="utf-8") as handle:
        json.dump(sample, handle, indent=2)
        handle.write("\n")
    print(path.relative_to(ROOT))


if __name__ == "__main__":
    main()
