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
FORMATS = {"hosts", "domains", "adguard", "dnsmasq", "clash", "allow", "acl", "shadowrocket", "singbox", "quantumult", "surge", "loon", "ikuai", "domainset"}
CATEGORIES = {"Root 去广告模块", "去广告应用与 Xposed 模块", "通用去广告规则", "浏览器过滤规则", "代理与路由器规则", "专项规则"}
REGIONS = {"cn", "global", "regional"}
ACTIVITIES = {"active", "low", "stale", "unknown"}


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def validate_sources(sources):
    assert isinstance(sources, list) and sources, "sources.json must be a non-empty array"
    ids = set()
    repos = {}
    urls = set()
    for index, item in enumerate(sources):
        assert ID_PATTERN.match(item.get("id", "")), f"invalid id: {item.get('id')}"
        assert item["id"] not in ids, f"duplicate id: {item['id']}"
        ids.add(item["id"])
        assert item["resource_type"] in RESOURCE_TYPES, f"{item['id']}: bad resource_type"
        assert item["status"] in STATUSES, f"{item['id']}: bad status"
        assert REPOSITORY_PATTERN.match(item.get("repository", "")), f"{item['id']}: bad repository"
        repo_key = (item["repository"].rstrip("/").lower(), item["resource_type"])
        assert repo_key not in repos, f"{item['id']}: duplicate {item['resource_type']} for {item['repository']} (already {repos[repo_key]})"
        repos[repo_key] = item["id"]
        for key in ("name", "summary", "category", "category_group", "verification_status", "verified_at", "verified_from", "verification_note", "subcategory", "region_label"):
            assert item.get(key), f"{item['id']}: missing {key}"
        assert item["category"] in CATEGORIES, f"{item['id']}: bad category {item['category']}"
        assert item["category_group"] == item["category"], f"{item['id']}: category_group must equal category"
        assert item.get("kind") == item["resource_type"], f"{item['id']}: kind must equal resource_type"
        assert item.get("region") in REGIONS, f"{item['id']}: bad region"
        expected_weight = 0.2 if item["region"] == "regional" else 1.0
        assert abs(float(item.get("sort_weight", 0)) - expected_weight) <= 0.001, f"{item['id']}: sort_weight must be {expected_weight} for region {item['region']}"
        assert item.get("activity") in ACTIVITIES, f"{item['id']}: bad activity"
        assert isinstance(item.get("tools"), list) and all(isinstance(t, str) and t for t in item["tools"]), f"{item['id']}: tools must be a list of strings"
        notes = item.get("notes")
        assert isinstance(notes, (str, list)), f"{item['id']}: notes must be a string or list"
        if isinstance(notes, list):
            assert all(isinstance(n, str) for n in notes), f"{item['id']}: notes list must contain strings"
        assert isinstance(item.get("formats"), list), f"{item['id']}: formats must be a list"
        assert isinstance(item.get("max_rules"), int) and item["max_rules"] >= 0, f"{item['id']}: max_rules must be a non-negative integer"
        if item.get("recommendation_status") is not None:
            assert item["recommendation_status"] == "recommended", f"{item['id']}: bad recommendation_status"
        if item.get("special_badges") is not None:
            assert isinstance(item["special_badges"], list) and all(isinstance(b, str) for b in item["special_badges"]), f"{item['id']}: special_badges must be a list of strings"
        if item.get("pushed_at"):
            assert re.match(r"^\d{4}-\d{2}-\d{2}T", item["pushed_at"]), f"{item['id']}: pushed_at must be ISO time"
        assert (item["status"] == "listed") == (item["verification_status"] == "verified"), f"{item['id']}: status/verification_status mismatch"
        assert re.match(r"^\d{4}-\d{2}-\d{2}$", item["verified_at"]), f"{item['id']}: verified_at must be YYYY-MM-DD"
        assert isinstance(item.get("stars"), int) and item["stars"] >= 0, f"{item['id']}: stars must be a non-negative integer"
        assert isinstance(item.get("sort_weight"), (int, float)) and item["sort_weight"] > 0, f"{item['id']}: sort_weight must be positive"
        expected_score = float(item["stars"]) * float(item["sort_weight"])
        assert abs(float(item.get("sort_score", -1)) - expected_score) <= 0.001, f"{item['id']}: sort_score must equal stars * sort_weight"
        if item["resource_type"] == "module":
            assert item.get("download_urls") or item["verification_status"] != "verified", f"{item['id']}: verified module without download"
            labels = [entry.get("label") for entry in item.get("download_urls", [])]
            assert isinstance(item.get("module"), dict) and item["module"].get("assets") == labels, f"{item['id']}: module.assets must match download labels"
            release = item.get("release") or {}
            assert release.get("tag"), f"{item['id']}: module missing release tag"
            for entry in item.get("download_urls", []):
                assert entry["url"].startswith("https://github.com/") and "/releases/download/" in entry["url"] and entry.get("label"), f"{item['id']}: bad download entry"
                assert f"/releases/download/{release['tag']}/" in entry["url"], f"{item['id']}: download URL does not match release tag {release['tag']}"
        else:
            assert item.get("subscription_urls") or item["verification_status"] != "verified", f"{item['id']}: verified subscription without URL"
            for entry in item.get("subscription_urls", []):
                assert entry["url"].startswith("https://") and entry.get("label"), f"{item['id']}: bad subscription entry"
                assert entry.get("format") in FORMATS, f"{item['id']}: unknown format {entry.get('format')}"
                assert entry.get("format_label"), f"{item['id']}: missing format_label"
                assert isinstance(entry.get("rule_count"), int) and entry["rule_count"] > 0, f"{item['id']}: missing rule_count"
        for entry in list(item.get("download_urls", [])) + list(item.get("subscription_urls", [])):
            assert entry["url"] not in urls, f"{item['id']}: duplicate entry URL {entry['url']}"
            urls.add(entry["url"])
        review = item.get("review") or {}
        assert review.get("license_status") in {"declared", "unknown"}, f"{item['id']}: bad license_status"
        assert isinstance(review.get("risk_flags", []), list), f"{item['id']}: risk_flags must be a list"
        if item["status"] == "listed":
            assert item["verification_status"] == "verified", f"{item['id']}: listed must be verified"
            assert review.get("license_status") == "declared", f"{item['id']}: listed license must be declared"
        if item["status"] == "restricted":
            assert not item.get("subscription_urls") and not item.get("download_urls"), f"{item['id']}: restricted must have no usable entry"
    ranked = sorted(sources, key=lambda item: str(item["id"]))
    ranked.sort(key=lambda item: str(item.get("pushed_at") or ""), reverse=True)
    ranked.sort(key=lambda item: float(item["sort_score"]), reverse=True)
    for expected, item in enumerate(ranked, 1):
        assert item.get("rank") == expected, f"{item['id']}: rank should be {expected}, got {item.get('rank')}"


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
