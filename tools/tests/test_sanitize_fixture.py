import unittest

from tools.sanitize_fixture import sanitize


class LocalizedFixtureTests(unittest.TestCase):
    def test_preserves_exact_ad_badges_and_replaces_adjacent_content(self):
        for label in ("Publicidad", "Patrocinado", "Sponsorisé", "Gesponsert", "Sponsorizzato", "Реклама", "प्रायोजित"):
            with self.subTest(label=label):
                caption = f"{label} Example account"
                self.assertEqual(sanitize(label), label)
                self.assertRegex(sanitize(caption), r"^syn[0-9a-f]{8}$")
                self.assertEqual(sanitize(f"{caption}\n{label}"), f"{sanitize(caption)}\n{label}")

    def test_navigation_tab_keeps_only_reviewed_accessibility_labels(self):
        for label in ("Home, tab 1 of 6", "Notifications, tab 5 of 6, 1 new",
                      "Profile, tab 6 of 6, 10 or more new"):
            with self.subTest(label=label):
                self.assertEqual(sanitize(label), label)
                self.assertRegex(sanitize(f"{label}, Example account"), r"^syn[0-9a-f]{8}$")
