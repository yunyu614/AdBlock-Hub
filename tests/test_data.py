import importlib.util
import json
import unittest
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


class CheckSourcesTests(unittest.TestCase):
    def test_load_sources_accepts_repository_data(self):
        self.assertGreaterEqual(len(check.load_sources()), 1)

    def test_invalid_type_is_rejected(self):
        path = ROOT / "data" / "sources.json"
        original = path.read_text(encoding="utf-8")
        try:
            data = json.loads(original)
            data[0]["resource_type"] = "unknown"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaises(ValueError):
                check.load_sources()
        finally:
            path.write_text(original, encoding="utf-8")


if __name__ == "__main__":
    unittest.main()
