#!/usr/bin/env python3
"""Build a small RSS feed from public maintenance metadata only."""
import hashlib
import json
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from email.utils import format_datetime

ROOT = Path(__file__).resolve().parents[1]
HISTORY = ROOT / "status" / "history.json"
OUTPUT = ROOT / "feed.xml"
BASE = "https://yunyu614.github.io/AdBlock-Hub/"


def main():
    data = json.loads(HISTORY.read_text(encoding="utf-8")) if HISTORY.exists() else {}
    events = data.get("events", [])[:50]
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "AdBlock Hub · 维护动态"
    ET.SubElement(channel, "link").text = BASE
    ET.SubElement(channel, "description").text = "仅包含公开订阅 / 下载入口 HTTP 状态和上游仓库元数据变化，不包含规则文件内容。"
    ET.SubElement(channel, "language").text = "zh-CN"
    ET.SubElement(channel, "lastBuildDate").text = format_datetime(datetime.now(timezone.utc))
    for event in events:
        item = ET.SubElement(channel, "item")
        title = f"{event.get('source_name') or event.get('source_id') or '订阅项目'}：{event.get('summary') or event.get('type') or '维护变化'}"
        ET.SubElement(item, "title").text = title
        ET.SubElement(item, "link").text = BASE + "history.html"
        ET.SubElement(item, "description").text = event.get("summary") or "上游公开元数据发生变化。"
        ET.SubElement(item, "pubDate").text = format_datetime(datetime.fromisoformat(event["at"].replace("Z", "+00:00")))
        identity = json.dumps(event, ensure_ascii=False, sort_keys=True).encode("utf-8")
        ET.SubElement(item, "guid", isPermaLink="false").text = hashlib.sha256(identity).hexdigest()
    ET.indent(rss, space="  ")
    OUTPUT.write_bytes(ET.tostring(rss, encoding="utf-8", xml_declaration=True))
    print(f"Built {OUTPUT.name} with {len(events)} maintenance events.")


if __name__ == "__main__":
    main()
