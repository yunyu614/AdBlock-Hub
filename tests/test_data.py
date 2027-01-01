import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRESET_IDS = ["awavenue", "anti-ad", "adrules", "hagezi", "adguard-sdns-filter", "bindhosts",
              "stevenblack-hosts", "adaway", "oisd", "easylist-china", "uassets",
              "adguard-filters", "antiadblockfilters"]


class AdBlockHubIntegrityTests(unittest.TestCase):
    def setUp(self):
        self.sources = json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))
        self.by_id = {item["id"]: item for item in self.sources}
        self.status = json.loads((ROOT / "status/status.json").read_text(encoding="utf-8"))

    def test_sources_and_status_are_in_sync(self):
        source_ids = [item["id"] for item in self.sources]
        status_ids = [item["id"] for item in self.status.get("results", [])]
        self.assertEqual(len(source_ids), len(set(source_ids)))
        self.assertEqual(set(source_ids), set(status_ids))
        self.assertGreaterEqual(len(self.sources), 155)
        for expected in ("awavenue", "bindhosts", "ublock-origin", "hufilter", "list-kr",
                         "urlhaus-filter", "easylisthebrew", "rethink-dns", "adgk",
                         "adblock-pro", "privacyshield", "adguarddns4magisk"):
            self.assertIn(expected, source_ids)

    def test_status_policy_is_consistent(self):
        for item in self.sources:
            if item["status"] == "listed":
                self.assertEqual(item["verification_status"], "verified", item["id"])
                self.assertEqual(item["review"]["license_status"], "declared", item["id"])
            else:
                self.assertEqual(item["status"], "needs_review", item["id"])
                self.assertEqual(item["verification_status"], "needs_review", item["id"])
                self.assertEqual(item["review"]["license_status"], "unknown", item["id"])

    def test_modules_have_consistent_downloads(self):
        for item in self.sources:
            if item["resource_type"] != "module":
                continue
            labels = [entry["label"] for entry in item["download_urls"]]
            self.assertEqual(item["module"]["assets"], labels, item["id"])
            tag = item["release"]["tag"]
            for entry in item["download_urls"]:
                self.assertIn(f"/releases/download/{tag}/", entry["url"], item["id"])

    def test_presets_resolve_to_listed_entries(self):
        for preset_id in PRESET_IDS:
            self.assertIn(preset_id, self.by_id)
            self.assertEqual(self.by_id[preset_id]["status"], "listed", preset_id)

    def test_notes_are_normalized(self):
        for item in self.sources:
            self.assertIsInstance(item["notes"], (str, list), item["id"])
            if isinstance(item["notes"], list):
                self.assertTrue(all(isinstance(note, str) for note in item["notes"]), item["id"])

    def test_candidates_do_not_overlap_catalog(self):
        candidates = json.loads((ROOT / "status/candidates.json").read_text(encoding="utf-8"))
        logged = {item["full_name"].lower() for item in candidates["candidates"]}
        listed = {item["repository"].split("github.com/")[1].lower() for item in self.sources}
        self.assertFalse(logged & listed, logged & listed)

    def test_readme_counts_match_catalog(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        listed = sum(1 for item in self.sources if item["status"] == "listed")
        self.assertIn(f"**{len(self.sources)} 个项目**", readme)
        self.assertIn(f"**{listed} 个已核验可用", readme)

    def test_v2_unified_assets_exist_and_referenced(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('href="assets/hub.css"', html)
        self.assertIn('src="assets/hub.js"', html)
        self.assertIn('id="region-select"', html)
        self.assertIn('id="only-usable"', html)
        self.assertTrue((ROOT / "assets/hub.css").is_file())
        self.assertTrue((ROOT / "assets/hub.js").is_file())

    def test_legacy_subpages_redirect_cleanly(self):
        for page in ("compare.html", "export.html", "favorites.html", "guide.html", "status.html"):
            content = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn("index.html#", content)


if __name__ == "__main__":
    unittest.main()
