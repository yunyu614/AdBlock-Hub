#!/usr/bin/env python3
"""Check every registered entry (repository page, subscription URLs, download URLs) with HEAD only.
Writes status/status.json and appends metadata-only change events to status/history.json.
Never downloads or stores rule file content."""
import json
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "data" / "sources.json"
OUTPUT = ROOT / "status" / "status.json"
HISTORY = ROOT / "status" / "history.json"
HISTORY_LIMIT = 500
VALID_TYPES = {"module", "subscription"}


def load_sources():
    sources = json.loads(SOURCES.read_text(encoding="utf-8"))
    if not isinstance(sources, list):
        raise ValueError("data/sources.json must be a JSON array")
    ids = set()
    for item in sources:
        for field in ("id", "name", "repository", "category", "resource_type", "status", "subscription_urls", "download_urls"):
            if field not in item:
                raise ValueError(f"{item.get('id', '<unknown>')}: missing field {field}")
        if item["id"] in ids:
            raise ValueError(f"duplicate source id: {item['id']}")
        ids.add(item["id"])
        if item["resource_type"] not in VALID_TYPES:
            raise ValueError(f"{item['id']}: invalid resource_type {item['resource_type']}")
        if not item["repository"].startswith("https://github.com/"):
            raise ValueError(f"{item['id']}: repository must be a GitHub HTTPS URL")
        for entry in list(item["subscription_urls"]) + list(item["download_urls"]):
            if not entry.get("url", "").startswith("https://"):
                raise ValueError(f"{item['id']}: entry URL must use HTTPS")
    return sources


def check_repository_metadata(repository, previous=None):
    match = re.match(r"^https://github\.com/([^/]+)/([^/]+)/?$", repository)
    if not match:
        return {"ok": False, "error": "Invalid GitHub repository URL"}
    owner, name = match.groups()
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "AdBlock-Hub-Metadata/1.0", "X-GitHub-Api-Version": "2022-11-28"}
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = Request(f"https://api.github.com/repos/{owner}/{name}", headers=headers)
    try:
        with urlopen(request, timeout=18) as response:
            data = json.load(response)
        return {"ok": True, "archived": bool(data.get("archived")), "pushed_at": data.get("pushed_at"), "updated_at": data.get("updated_at"), "created_at": data.get("created_at"), "default_branch": data.get("default_branch"), "stars": data.get("stargazers_count", 0), "forks": data.get("forks_count", 0), "open_issues": data.get("open_issues_count", 0), "checked_at": datetime.now(timezone.utc).isoformat()}
    except HTTPError as error:
        return {"ok": False, "http_status": error.code, "error": str(error), "previous": previous}
    except (URLError, TimeoutError, OSError) as error:
        return {"ok": False, "error": str(error), "previous": previous}


def check(url):
    """Check endpoint availability with HEAD only; never fall back to GET."""
    request = Request(url, headers={"User-Agent": "AdBlock-Hub-LinkChecker/1.0"}, method="HEAD")
    try:
        with urlopen(request, timeout=18) as response:
            return {"ok": 200 <= response.status < 400, "method": "HEAD",
                    "http_status": response.status, "final_url": response.geturl(),
                    "content_type": response.headers.get("Content-Type", ""),
                    "etag": response.headers.get("ETag"),
                    "last_modified": response.headers.get("Last-Modified"),
                    "content_length": response.headers.get("Content-Length")}
    except HTTPError as error:
        headers = error.headers or {}
        return {"ok": False, "method": "HEAD", "http_status": error.code,
                "error": str(error), "availability": "unknown" if error.code in {405, 501} else "failed",
                "etag": headers.get("ETag"),
                "last_modified": headers.get("Last-Modified"),
                "content_length": headers.get("Content-Length")}
    except (URLError, TimeoutError, OSError) as error:
        return {"ok": False, "method": "HEAD", "availability": "unknown", "error": str(error)}


def endpoint_metadata_from_check(current, previous=None):
    """Derive header-change metadata from the same HEAD response; never downloads content."""
    tracked = ("etag", "last_modified", "content_length")
    metadata = {"ok": bool(current.get("ok")), "http_status": current.get("http_status"),
                "etag": current.get("etag"), "last_modified": current.get("last_modified"),
                "content_length": current.get("content_length"),
                "error": current.get("error"),
                "checked_at": datetime.now(timezone.utc).isoformat()}
    if not any(metadata.get(key) for key in tracked):
        metadata.update({"available": False, "changed": None, "change_state": "unavailable"})
    elif not previous or not any(previous.get(key) for key in tracked):
        metadata.update({"available": True, "changed": None, "change_state": "baseline"})
    elif any(metadata.get(key) and previous.get(key) and metadata[key] != previous[key] for key in tracked):
        metadata.update({"available": True, "changed": True, "change_state": "changed"})
    else:
        metadata.update({"available": True, "changed": False, "change_state": "unchanged"})
    return metadata


DYNAMIC_BADGES = {"特定地区规则", "更新较少", "已停更", "持续维护", "许可证待核验", "1000+ Star", "5000+ Star"}


def activity_for(pushed_at, now):
    if not pushed_at:
        return "unknown"
    try:
        pushed = datetime.fromisoformat(str(pushed_at).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return "unknown"
    if pushed.tzinfo is None:
        pushed = pushed.replace(tzinfo=timezone.utc)
    days = (now - pushed).days
    if days < 180:
        return "active"
    if days < 730:
        return "low"
    return "stale"


def badges_for(source, stars, activity):
    badges = []
    if source.get("region") == "regional":
        badges.append("特定地区规则")
    if activity == "low":
        badges.append("更新较少")
    elif activity == "stale":
        badges.append("已停更")
    if (source.get("review") or {}).get("license_status") == "unknown":
        badges.append("许可证待核验")
    if stars >= 5000:
        badges.append("5000+ Star")
    elif stars >= 1000:
        badges.append("1000+ Star")
    badges.extend(item for item in source.get("special_badges", []) if item not in DYNAMIC_BADGES)
    return badges


def sync_catalog_metadata(sources, results, now=None):
    """Refresh catalog metadata and ranking from the latest repository snapshot."""
    now = now or datetime.now(timezone.utc)
    by_id = {result["id"]: result for result in results}
    for source in sources:
        repo_metadata = (by_id.get(source["id"]) or {}).get("repo_metadata") or {}
        if repo_metadata.get("ok"):
            stars = repo_metadata.get("stars")
            if isinstance(stars, int) and stars >= 0:
                source["stars"] = stars
            if repo_metadata.get("pushed_at"):
                source["pushed_at"] = repo_metadata["pushed_at"]
        stars = int(source.get("stars") or 0)
        weight = float(source.get("sort_weight") or 1)
        source["sort_score"] = round(stars * weight, 3)
        activity = activity_for(source.get("pushed_at"), now)
        source["activity"] = activity
        badges = badges_for(source, stars, activity)
        if badges:
            source["special_badges"] = badges
        else:
            source.pop("special_badges", None)
    ordered = sorted(sources, key=lambda item: str(item.get("id", "")))
    ordered.sort(key=lambda item: str(item.get("pushed_at") or ""), reverse=True)
    ordered.sort(key=lambda item: float(item.get("sort_score", 0)), reverse=True)
    for index, source in enumerate(ordered, 1):
        source["rank"] = index
    sources[:] = ordered


def check_source(source, old_source, previous, checked_at):
    """Fetch repository metadata and entry checks for one source."""
    repo_metadata = check_repository_metadata(source["repository"], old_source.get("repo_metadata"))
    time.sleep(0.15)
    urls = [{"label": "repository", "type": "repository", "url": source["repository"]}]
    urls += [{"label": item["label"], "type": "subscription", "url": item["url"]} for item in source["subscription_urls"]]
    urls += [{"label": item["label"], "type": "download", "url": item["url"]} for item in source["download_urls"]]
    checks = []
    for item in urls:
        current = {**item, **check(item["url"])}
        old = previous.get((source["id"], item["url"]), {})
        if item["type"] in {"subscription", "download"}:
            current["endpoint_metadata"] = endpoint_metadata_from_check(current, old.get("endpoint_metadata"))
        if current["ok"]:
            current["failure_streak"] = 0
            current["first_failed_at"] = None
            current["last_success_at"] = checked_at
        elif current.get("availability") == "unknown":
            current["failure_streak"] = int(old.get("failure_streak", 0))
            current["first_failed_at"] = old.get("first_failed_at")
            current["last_success_at"] = old.get("last_success_at")
        else:
            current["failure_streak"] = int(old.get("failure_streak", 0)) + 1
            current["first_failed_at"] = old.get("first_failed_at") or checked_at
            current["last_success_at"] = old.get("last_success_at")
        current["checked_at"] = checked_at
        checks.append(current)
        time.sleep(0.15)
    entry_checks = [c for c in checks if c["type"] in {"subscription", "download"}]
    return {"id": source["id"], "declared_status": source["status"],
            "repo_metadata": repo_metadata, "checks": checks,
            "repository_checks_ok": all(c["ok"] for c in checks if c["type"] == "repository"),
            "subscription_checks_ok": all(c["ok"] for c in entry_checks) if entry_checks else None,
            "all_checks_ok": all(c["ok"] for c in checks)}


def main():
    sources = load_sources()
    previous, old_by_id = {}, {}
    if OUTPUT.exists():
        try:
            old_data = json.loads(OUTPUT.read_text(encoding="utf-8"))
            for source in old_data.get("results", []):
                for item in source.get("checks", []):
                    if item.get("url"):
                        previous[(source.get("id"), item.get("url"))] = item
            old_by_id = {x.get("id"): x for x in old_data.get("results", [])}
        except (OSError, json.JSONDecodeError):
            pass
    checked_at = datetime.now(timezone.utc).isoformat()
    workers = max(1, int(os.environ.get("CHECK_SOURCES_WORKERS", "8")))
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(check_source, source, old_by_id.get(source["id"], {}), previous, checked_at)
                   for source in sources]
        results = []
        for index, future in enumerate(futures, 1):
            results.append(future.result())
            if index % 25 == 0 or index == len(futures):
                print(f"Progress: {index}/{len(futures)} sources checked", flush=True)
    sync_catalog_metadata(sources, results)
    history = {"events": []}
    if HISTORY.exists():
        try:
            history = json.loads(HISTORY.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            history = {"events": []}
    events = list(history.get("events", []))
    for result in results:
        source = next((item for item in sources if item["id"] == result["id"]), {})
        old_repo = (old_by_id.get(result["id"]) or {}).get("repo_metadata") or {}
        new_repo = result.get("repo_metadata") or {}
        if old_repo.get("pushed_at") and new_repo.get("pushed_at") and old_repo["pushed_at"] != new_repo["pushed_at"]:
            events.append({"at": checked_at, "type": "repository_push", "source_id": result["id"], "source_name": source.get("name"), "repository": source.get("repository"), "summary": "上游仓库最近推送时间发生变化", "old": {"pushed_at": old_repo.get("pushed_at")}, "new": {"pushed_at": new_repo.get("pushed_at")}})
        if old_repo.get("archived") is not None and new_repo.get("archived") is not None and old_repo.get("archived") != new_repo.get("archived"):
            events.append({"at": checked_at, "type": "repository_archive", "source_id": result["id"], "source_name": source.get("name"), "repository": source.get("repository"), "summary": "GitHub 仓库归档状态发生变化", "old": {"archived": old_repo.get("archived")}, "new": {"archived": new_repo.get("archived")}})
        for current in result.get("checks", []):
            if current.get("type") not in {"subscription", "download"}:
                continue
            entry_label = "订阅入口" if current.get("type") == "subscription" else "下载入口"
            old = previous.get((result["id"], current.get("url")), {})
            old_meta, new_meta = old.get("endpoint_metadata") or {}, current.get("endpoint_metadata") or {}
            keys = ("etag", "last_modified", "content_length")
            if new_meta.get("change_state") == "changed":
                events.append({"at": checked_at, "type": "endpoint_headers", "source_id": result["id"], "source_name": source.get("name"), "repository": source.get("repository"), "url": current.get("url"), "summary": entry_label + "响应头发生变化（可能有上游更新）", "old": {k: old_meta.get(k) for k in keys}, "new": {k: new_meta.get(k) for k in keys}})
            if old.get("ok") is not None and current.get("ok") is not None and old["ok"] != current["ok"]:
                events.append({"at": checked_at, "type": "endpoint_availability", "source_id": result["id"], "source_name": source.get("name"), "repository": source.get("repository"), "url": current.get("url"), "summary": "入口 HTTP 可用状态发生变化", "old": {"ok": old.get("ok"), "http_status": old.get("http_status")}, "new": {"ok": current.get("ok"), "http_status": current.get("http_status")}})
    events.sort(key=lambda item: item.get("at", ""), reverse=True)
    HISTORY.parent.mkdir(parents=True, exist_ok=True)
    HISTORY.write_text(json.dumps({"generated_at": checked_at, "retained_events": min(len(events), HISTORY_LIMIT), "note": "仅记录仓库维护元数据、入口 URL 的 HTTP 状态和 HEAD 响应头变化；不保存规则文件内容。", "events": events[:HISTORY_LIMIT]}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    sources_text = json.dumps(sources, ensure_ascii=False, indent=2) + "\n"
    if not SOURCES.exists() or SOURCES.read_text(encoding="utf-8") != sources_text:
        SOURCES.write_text(sources_text, encoding="utf-8")
    OUTPUT.write_text(json.dumps({
        "checked_at": checked_at,
        "note": "GitHub repository metadata tracks archive state, maintenance timestamps, stars, activity and ranking. All entry availability checks use HEAD only and never fall back to GET. HTTP availability checks do not test rule correctness, safety or compatibility. failure_streak counts consecutive failed checks.",
        "results": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    failed = sum(1 for r in results for c in r["checks"] if not c["ok"])
    print(f"Checked {len(sources)} entries, {sum(len(r['checks']) for r in results)} URLs, {failed} failures.")


if __name__ == "__main__":
    main()
