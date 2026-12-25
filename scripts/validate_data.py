#!/usr/bin/env python3
"""Validate catalog, status, history and verification-log data before deployment."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
RESOURCE_TYPES = {"module", "subscription"}
STATUSES = {"listed", "needs_review", "archived", "restricted", "broken"}
REPOSITORY_PATTERN = re.compile(r"^https://github\.com/[^/]+/[^/]+/?$")
FORMATS = {"hosts", "domains", "adguard", "dnsmasq", "clash", "allow", "acl", "shadowrocket", "singbox"}


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def validate_sources(sources):
    assert isinstance(sources, list) and sources, "sources.json must be a non-empty array"
    ids = set()
    for item in sources:
        assert ID_PATTERN.match(item.get("id", "")), f"invalid id: {item.get('id')}"
        assert item["id"] not in ids, f"duplicate id: {item['id']}"
        ids.add(item["id"])
        assert item["resource_type"] in RESOURCE_TYPES, f"{item['id']}: bad resource_type"
        assert item["status"] in STATUSES, f"{item['id']}: bad status"
        assert REPOSITORY_PATTERN.match(item.get("repository", "")), f"{item['id']}: bad repository"
        for key in ("name", "summary", "category", "category_group", "verification_status", "verified_at"):
            assert item.get(key), f"{item['id']}: missing {key}"
        assert re.match(r"^\d{4}-\d{2}-\d{2}$", item["verified_at"]), f"{item['id']}: verified_at must be YYYY-MM-DD"
        if item["resource_type"] == "module":
            assert item.get("download_urls") or item["verification_status"] != "verified", f"{item['id']}: verified module without download"
            for entry in item.get("download_urls", []):
                assert entry["url"].startswith("https://github.com/") and entry.get("label"), f"{item['id']}: bad download entry"
        else:
            assert item.get("subscription_urls") or item["verification_status"] != "verified", f"{item['id']}: verified subscription without URL"
            for entry in item.get("subscription_urls", []):
                assert entry["url"].startswith("https://") and entry.get("label"), f"{item['id']}: bad subscription entry"
                assert entry.get("format") in FORMATS, f"{item['id']}: unknown format {entry.get('format')}"
                assert isinstance(entry.get("rule_count"), int) and entry["rule_count"] > 0, f"{item['id']}: missing rule_count"
        review = item.get("review") or {}
        assert review.get("license_status") in {"declared", "unknown"}, f"{item['id']}: bad license_status"
        if item["status"] == "listed":
            assert item["verification_status"] == "verified", f"{item['id']}: listed must be verified"
            assert review.get("license_status") == "declared", f"{item['id']}: listed license must be declared"
        if item["status"] == "restricted":
            assert not item.get("subscription_urls") and not item.get("download_urls"), f"{item['id']}: restricted must have no usable entry"


def main():
    sources = load("data/sources.json")
    validate_sources(sources)
    status = load("status/status.json")
    history = load("status/history.json")
    candidates = load("status/candidates.json")
    ids = [item["id"] for item in sources]
    assert set(ids) == {item["id"] for item in status["results"]}, "source/status ID mismatch"
    assert isinstance(history.get("events"), list), "history events must be a list"
    assert isinstance(candidates.get("candidates"), list), "verification log must be a list"
    logged = {c["full_name"].lower() for c in candidates["candidates"]}
    listed = {s["repository"].split("github.com/")[1].lower() for s in sources}
    assert not (logged & listed), f"projects listed both as catalog entries and rejected: {logged & listed}"
    modules = sum(1 for s in sources if s["resource_type"] == "module")
    urls = sum(len(s["subscription_urls"]) for s in sources)
    print(f"Data OK: {len(sources)} entries ({modules} modules, {len(sources) - modules} subscriptions), {urls} subscription URLs, {len(candidates['candidates'])} verification-log records")


if __name__ == "__main__":
    main()
