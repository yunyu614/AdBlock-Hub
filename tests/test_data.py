import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class AdBlockHubIntegrityTests(unittest.TestCase):
    def test_sources_and_status_are_in_sync(self):
        sources = json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))
        status = json.loads((ROOT / "status/status.json").read_text(encoding="utf-8"))
        source_ids = [item["id"] for item in sources]
        status_ids = [item["id"] for item in status.get("results", [])]
        self.assertEqual(len(source_ids), len(set(source_ids)))
        self.assertEqual(set(source_ids), set(status_ids))
        self.assertGreaterEqual(len(sources), 50)
        self.assertIn("awavenue", source_ids)
        self.assertIn("bindhosts", source_ids)

    def test_v2_unified_assets_exist_and_referenced(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('href="assets/hub.css"', html)
        self.assertIn('src="assets/hub.js"', html)
        self.assertTrue((ROOT / "assets/hub.css").is_file())
        self.assertTrue((ROOT / "assets/hub.js").is_file())

    def test_legacy_subpages_redirect_cleanly(self):
        for page in ("compare.html", "export.html", "favorites.html", "guide.html", "status.html"):
            content = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn("index.html#", content)


if __name__ == "__main__":
    unittest.main()
