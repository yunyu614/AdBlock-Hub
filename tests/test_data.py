import importlib.util
import json
import tempfile
import unittest
from datetime import datetime, timezone
from unittest import mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


validate = load("validate_data", "scripts/validate_data.py")
check = load("check_sources", "scripts/check_sources.py")


class ValidateDataTests(unittest.TestCase):
    def test_repository_data_is_valid(self):
        validate.validate_sources(json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8")))

    def test_user_seeded_projects_are_listed(self):
        sources = {s["repository"].lower(): s for s in json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))}
        for repo in ("ccmra404/adblock-pro", "liuzq2002/adguard-home-for-magisk-mod", "twoone-3/adguardhomeforroot",
                     "lingeringsound/10007", "xinggsf/adblock-plus-rule"):
            self.assertIn("https://github.com/" + repo, sources, repo)

    def test_verified_entries_have_entries(self):
        for item in json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8")):
            if item["verification_status"] == "verified":
                self.assertTrue(item["subscription_urls"] or item["download_urls"], item["id"])

    def test_bad_record_is_rejected(self):
        with self.assertRaises((AssertionError, KeyError)):
            validate.validate_sources([{"id": "x", "resource_type": "module"}])

    def test_bad_rank_is_rejected(self):
        sources = json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))
        sources[0]["rank"] = len(sources) + 10
        with self.assertRaises(AssertionError):
            validate.validate_sources(sources)

    def test_duplicate_type_repository_is_rejected(self):
        sources = json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))
        duplicate = dict(sources[0])
        duplicate["id"] = "duplicate-test"
        duplicate["name"] = "Duplicate Test"
        sources.append(duplicate)
        with self.assertRaises(AssertionError):
            validate.validate_sources(sources)


class CheckSourcesTests(unittest.TestCase):
    def test_load_sources_accepts_repository_data(self):
        self.assertGreaterEqual(len(check.load_sources()), 1)

    def test_invalid_type_is_rejected(self):
        data = json.loads((ROOT / "data" / "sources.json").read_text(encoding="utf-8"))
        data[0]["resource_type"] = "unknown"
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "sources.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with mock.patch.object(check, "SOURCES", path):
                with self.assertRaises(ValueError):
                    check.load_sources()

    def test_sync_catalog_metadata_refreshes_and_reranks(self):
        sources = [
            {"id": "old", "name": "Old", "repository": "https://github.com/a/old", "resource_type": "subscription",
             "status": "listed", "stars": 10, "pushed_at": "2026-01-01T00:00:00Z", "sort_weight": 1,
             "sort_score": 10.0, "activity": "active", "rank": 1, "region": "global",
             "review": {"license_status": "declared"}, "special_badges": []},
            {"id": "fresh", "name": "Fresh", "repository": "https://github.com/a/fresh", "resource_type": "subscription",
             "status": "listed", "stars": 20, "pushed_at": "2026-12-20T00:00:00Z", "sort_weight": 0.2,
             "sort_score": 4.0, "activity": "active", "rank": 2, "region": "regional",
             "review": {"license_status": "unknown"}, "special_badges": []},
        ]
        results = [
            {"id": "old", "repo_metadata": {"ok": True, "stars": 100, "pushed_at": "2026-12-24T00:00:00Z"}},
            {"id": "fresh", "repo_metadata": {"ok": False}},
        ]
        check.sync_catalog_metadata(sources, results, datetime(2026, 12, 25, tzinfo=timezone.utc))
        self.assertEqual([item["id"] for item in sources], ["old", "fresh"])
        self.assertEqual(sources[0]["rank"], 1)
        self.assertEqual(sources[0]["stars"], 100)
        self.assertEqual(sources[0]["pushed_at"], "2026-12-24T00:00:00Z")
        self.assertEqual(sources[1]["rank"], 2)
        self.assertEqual(sources[1]["sort_score"], 4.0)
        self.assertIn("特定地区规则", sources[1]["special_badges"])
        self.assertIn("许可证待核验", sources[1]["special_badges"])


if __name__ == "__main__":
    unittest.main()
