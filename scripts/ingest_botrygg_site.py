#!/usr/bin/env python3
import argparse
import hashlib
import json
import re
import urllib.parse
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from typing import Iterable, List, Set

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "data" / "knowledge" / "site"
MANIFEST_PATH = OUT_DIR / "manifest.json"
DEFAULT_SITEMAP = "https://www.botrygg.se/sitemap.xml"
USER_AGENT = "BotryggChatbotIngest/1.0 (+https://www.botrygg.se)"


class TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.skip_stack: List[str] = []
        self.parts: List[str] = []

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "noscript"}:
            self.skip_stack.append(tag)

    def handle_endtag(self, tag):
        if self.skip_stack and self.skip_stack[-1] == tag:
            self.skip_stack.pop()

    def handle_data(self, data):
        if self.skip_stack:
            return
        text = data.strip()
        if text:
            self.parts.append(text)

    def get_text(self) -> str:
        text = "\n".join(self.parts)
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()


@dataclass
class PageResult:
    url: str
    output_file: str
    chars: int


def http_get(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=timeout) as res:
        return res.read()


def parse_sitemap_xml(xml_data: bytes) -> tuple[list[str], list[str]]:
    root = ET.fromstring(xml_data)
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"

    sitemap_nodes = [elem.text.strip() for elem in root.findall(f"{ns}sitemap/{ns}loc") if elem.text]
    url_nodes = [elem.text.strip() for elem in root.findall(f"{ns}url/{ns}loc") if elem.text]
    return sitemap_nodes, url_nodes


def collect_urls_from_sitemap(start_sitemap: str, allowed_domain: str) -> list[str]:
    seen_sitemaps: Set[str] = set()
    sitemap_queue: List[str] = [start_sitemap]
    urls: Set[str] = set()

    while sitemap_queue:
        sitemap_url = sitemap_queue.pop(0)
        if sitemap_url in seen_sitemaps:
            continue

        seen_sitemaps.add(sitemap_url)
        xml_data = http_get(sitemap_url)
        child_sitemaps, child_urls = parse_sitemap_xml(xml_data)

        for item in child_sitemaps:
            if item not in seen_sitemaps:
                sitemap_queue.append(item)

        for page_url in child_urls:
            parsed = urllib.parse.urlparse(page_url)
            if parsed.netloc.endswith(allowed_domain):
                urls.add(page_url)

    return sorted(urls)


def sanitize_filename(url: str) -> str:
    parsed = urllib.parse.urlparse(url)
    path = parsed.path.strip("/") or "home"
    path = re.sub(r"[^a-zA-Z0-9\-_\/]+", "-", path)
    path = path.replace("/", "_")
    digest = hashlib.md5(url.encode("utf-8")).hexdigest()[:8]
    return f"{path}-{digest}.txt"


def extract_text_from_html(html_data: bytes) -> str:
    decoded = html_data.decode("utf-8", errors="ignore")
    extractor = TextExtractor()
    extractor.feed(decoded)
    return extractor.get_text()


def ingest_urls(urls: Iterable[str], max_pages: int | None = None) -> list[PageResult]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    results: list[PageResult] = []
    for index, url in enumerate(urls):
        if max_pages is not None and index >= max_pages:
            break

        try:
            html_data = http_get(url)
            text = extract_text_from_html(html_data)
            if len(text) < 200:
                continue

            out_name = sanitize_filename(url)
            (OUT_DIR / out_name).write_text(f"Källa: {url}\n\n{text}", encoding="utf-8")
            results.append(PageResult(url=url, output_file=out_name, chars=len(text)))
            print(f"[{index + 1}] Importerad {url}")
        except Exception as exc:
            print(f"[{index + 1}] Misslyckades {url}: {exc}")

    return results


def write_manifest(results: list[PageResult], source_sitemap: str) -> None:
    payload = {
        "sourceSitemap": source_sitemap,
        "totalPages": len(results),
        "pages": [result.__dict__ for result in results],
    }
    MANIFEST_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Importera allt innehåll från botrygg.se sitemap")
    parser.add_argument("--sitemap", default=DEFAULT_SITEMAP)
    parser.add_argument("--domain", default="botrygg.se")
    parser.add_argument("--max-pages", type=int, default=None)
    args = parser.parse_args()

    print(f"Läser sitemap: {args.sitemap}")
    try:
        urls = collect_urls_from_sitemap(args.sitemap, args.domain)
    except (urllib.error.URLError, ET.ParseError) as exc:
        print(f"Kunde inte läsa sitemap: {exc}")
        return

    print(f"Hittade {len(urls)} URL:er inom {args.domain}")

    results = ingest_urls(urls, max_pages=args.max_pages)
    write_manifest(results, args.sitemap)
    print(f"Klart. Sparade {len(results)} sidor i {OUT_DIR}")


if __name__ == "__main__":
    main()
