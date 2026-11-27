import unittest

from tools.battery_snapshot import interval, parse_stats


HEADER = "9,0,i,vers,36\n9,0,l,bt,1,180000,160000,200000,190000,1795478400000,120000"


class BatterySnapshotTests(unittest.TestCase):
    def test_reads_only_the_selected_uid_and_since_charged_counters(self):
        sample = parse_stats(HEADER + "\n9,12345,l,cpu,50,20,0"
                             "\n9,12345,l,pwi,uid,0.17,0,0,0"
                             "\n9,12345,u,cpu,4,3,0\n9,54321,l,cpu,500,200,0", "12345")
        self.assertEqual(sample, {
            "statsStartWallMs": 1795478400000,
            "statsStartCount": 1,
            "onBatteryMs": 180000,
            "onBatteryScreenOffMs": 120000,
            "cpuUserMs": 50,
            "cpuSystemMs": 20,
            "estimatedAppMah": 0.17,
        })

    def test_missing_app_rows_remain_unknown(self):
        sample = parse_stats(HEADER, "12345")
        self.assertIsNone(sample["cpuUserMs"])
        self.assertIsNone(sample["cpuSystemMs"])
        self.assertIsNone(sample["estimatedAppMah"])

    def test_rejects_unsupported_or_ambiguous_records(self):
        with self.assertRaisesRegex(ValueError, "Unsupported"):
            parse_stats(HEADER.replace("vers,36", "vers,37"), "12345")
        with self.assertRaisesRegex(ValueError, "ambiguous cpu"):
            parse_stats(HEADER + "\n9,12345,l,cpu,10,20,0\n9,12345,l,cpu,20,30,0", "12345")

    def test_normalizes_rates_only_with_a_comparable_battery_interval(self):
        before = {**parse_stats(HEADER + "\n9,12345,l,cpu,50,20,0\n9,12345,l,pwi,uid,2,0,0,0", "12345"),
                  "package": "com.attentionstats.debug", "versionName": "test", "versionCode": 11,
                  "androidApi": 37, "apkSha256": ["synthetic"], "capturedUtc": "2026-11-24T00:00:00+00:00"}
        after = {**before, "capturedUtc": "2026-11-24T01:00:00+00:00", "onBatteryMs": 1_980_000,
                 "onBatteryScreenOffMs": 1_020_000, "cpuUserMs": 170, "cpuSystemMs": 70, "estimatedAppMah": 2.5}
        self.assertEqual(interval(before, after), {
            "onBatteryMs": 1_800_000, "onBatteryScreenOffMs": 900_000, "cpuMs": 170,
            "estimatedAppMah": 0.5, "cpuMsPerOnBatteryHour": 340, "estimatedAppMahPerOnBatteryHour": 1,
        })
        self.assertIsNone(interval(before, {**after, "cpuUserMs": None})["cpuMs"])
        with self.assertRaisesRegex(ValueError, "window changed"):
            interval(before, {**after, "statsStartWallMs": 1})
        with self.assertRaisesRegex(ValueError, "Installed build"):
            interval(before, {**after, "apkSha256": ["second build"]})
        with self.assertRaisesRegex(ValueError, "No on-battery time"):
            interval(before, {**after, "onBatteryMs": before["onBatteryMs"]})
        with self.assertRaisesRegex(ValueError, "earlier snapshot"):
            interval(after, before)
