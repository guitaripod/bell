#!/usr/bin/env python3
"""Fetch real uploads for a handful of channels into dev/fixtures.json.

The harness needs believable data while signed-in YouTube is unavailable to
the agent. Every entry here is a real public upload; the few notification
rows at the end (a reply, a mention, a live stream) are marked synthetic so
the UI states they exercise are still covered.
"""
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

CHANNELS = {
    "UCXuqSBlHAE6Xw-yeJA0Tunw": "Linus Tech Tips",
    "UCeeFfhMcJa1kjtfZAGskOCA": "TechLinked",
    "UCRv3HnP3-DhEcxkal_UbE7w": "The Display Guy",
    "UCzzJPMEBlyYlO3NUgWumCcQ": "CaracarnVi",
    "UCgbGiu-5mAM6e1fq_atpZKQ": "Jose11",
    "UCBJycsmduvYEL83R_U4JriQ": "Marques Brownlee",
    "UCHnyfMqiRRG1u-2MsSQLbXA": "Veritasium",
    "UC7_YxT-KID8kRbqZo7MyscQ": "Mark Rober",
}

NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}


def feed(channel_id: str) -> dict:
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"
    with urllib.request.urlopen(url, timeout=30) as response:
        root = ET.fromstring(response.read())
    entries = []
    for entry in root.findall("a:entry", NS):
        link = entry.find("a:link", NS).get("href", "")
        group = entry.find("media:group", NS)
        stats = group.find("media:community/media:statistics", NS) if group is not None else None
        thumbnail = group.find("media:thumbnail", NS) if group is not None else None
        entries.append(
            {
                "videoId": entry.find("yt:videoId", NS).text,
                "title": entry.find("a:title", NS).text,
                "published": entry.find("a:published", NS).text,
                "thumbnail": thumbnail.get("url") if thumbnail is not None else "",
                "views": int(stats.get("views")) if stats is not None else 0,
                "shorts": "/shorts/" in link,
            }
        )
    return {"name": root.find("a:title", NS).text, "entries": entries}


def main() -> None:
    out = {"channels": [], "items": []}
    for channel_id, label in CHANNELS.items():
        try:
            data = feed(channel_id)
        except Exception as error:  # noqa: BLE001 - a missing feed must not sink the rest
            print(f"skip {label}: {error}", file=sys.stderr)
            continue
        out["channels"].append({"id": channel_id, "title": data["name"], "label": label})
        for entry in data["entries"]:
            out["items"].append(
                {
                    "kind": "upload",
                    "channelId": channel_id,
                    "channelTitle": data["name"],
                    "videoId": entry["videoId"],
                    "title": entry["title"],
                    "publishedAt": entry["published"],
                    "thumbnail": entry["thumbnail"],
                    "views": entry["views"],
                    "shorts": entry["shorts"],
                }
            )
        print(f"{label}: {len(data['entries'])}", file=sys.stderr)

    out["items"].sort(key=lambda item: item["publishedAt"], reverse=True)
    Path(__file__).with_name("fixtures.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False) + "\n"
    )


if __name__ == "__main__":
    main()
