#!/usr/bin/env python3
"""Génère sitemap.xml et robots.txt pour les versions FR et PT-BR."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "translation" / "config.json"
SITEMAP_PATH = ROOT / "sitemap.xml"
ROBOTS_PATH = ROOT / "robots.txt"


def load_config() -> dict:
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    cfg.setdefault("site_base", "https://bloxnewsfr.github.io/BloxNews-FR/")
    cfg.setdefault("suffix", ".pt-br")
    cfg.setdefault("exclude", [])
    return cfg


def normalise_base(base: str) -> str:
    return base.rstrip("/") + "/"


def site_base_from_env(cfg: dict) -> str:
    explicit = (os.environ.get("SITE_BASE") or "").strip()
    if explicit:
        return normalise_base(explicit)
    repo = (os.environ.get("GITHUB_REPOSITORY") or "").strip()
    if "/" in repo:
        owner, name = repo.split("/", 1)
        if name.lower() == owner.lower() + ".github.io":
            return "https://%s.github.io/" % owner.lower()
        return "https://%s.github.io/%s/" % (owner.lower(), name)
    return normalise_base(cfg["site_base"])


def rel_posix(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def pt_rel(rel: str, suffix: str) -> str:
    return rel[:-5] + suffix + ".html" if rel.endswith(".html") else rel + suffix + ".html"


def collect_pages(cfg: dict) -> List[Path]:
    excluded = set(cfg.get("exclude") or [])
    pages: List[Path] = []
    for path in ROOT.rglob("*.html"):
        if ".git" in path.parts or "node_modules" in path.parts:
            continue
        rel = rel_posix(path)
        if rel.endswith(".pt-br.html"):
            continue
        if rel in excluded:
            continue
        pages.append(path)
    return sorted(pages)


def git_lastmod(rel: str) -> Optional[str]:
    try:
        result = subprocess.run(
            ["git", "log", "-1", "--format=%cs", "--", rel],
            cwd=str(ROOT),
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=15,
        )
        value = result.stdout.strip()
        if value:
            return value
    except Exception:
        pass
    return None


def file_lastmod(path: Path) -> str:
    try:
        stamp = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
        return stamp.date().isoformat()
    except Exception:
        return date.today().isoformat()


def lastmod_for(rel: str, path: Path) -> str:
    return git_lastmod(rel) or file_lastmod(path)


def build_sitemap(cfg: dict) -> str:
    base = site_base_from_env(cfg)
    suffix = cfg["suffix"]

    entries: List[Tuple[str, str, str, str]] = []  # fr_url, pt_url, lastmod, alternates
    for page in collect_pages(cfg):
        rel = rel_posix(page)
        pt_path = page.with_name(page.stem + suffix + ".html")
        pt_exists = pt_path.exists()
        fr_url = base + rel
        pt_url = base + pt_rel(rel, suffix)
        lastmod = lastmod_for(rel, page)
        if pt_exists:
            pt_lastmod = lastmod_for(rel_posix(pt_path), pt_path)
            lastmod = max(lastmod, pt_lastmod)
            entries.append((fr_url, pt_url, lastmod, "both"))
        else:
            entries.append((fr_url, "", lastmod, "fr"))

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ]
    for fr_url, pt_url, lastmod, mode in entries:
        if mode == "both":
            alternates = [
                ('fr', fr_url),
                ('pt-BR', pt_url),
                ('x-default', fr_url),
            ]
            for loc in (fr_url, pt_url):
                lines.append("  <url>")
                lines.append("    <loc>%s</loc>" % escape(loc))
                lines.append("    <lastmod>%s</lastmod>" % escape(lastmod))
                for lang, href in alternates:
                    lines.append(
                        '    <xhtml:link rel="alternate" hreflang="%s" href="%s"/>'
                        % (escape(lang), escape(href))
                    )
                lines.append("  </url>")
        else:
            lines.append("  <url>")
            lines.append("    <loc>%s</loc>" % escape(fr_url))
            lines.append("    <lastmod>%s</lastmod>" % escape(lastmod))
            lines.append("  </url>")
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


def build_robots(cfg: dict) -> str:
    base = site_base_from_env(cfg)
    return "User-agent: *\nAllow: /\n\nSitemap: %ssitemap.xml\n" % base


def main(argv: Optional[Sequence[str]] = None) -> int:
    cfg = load_config()
    sitemap = build_sitemap(cfg)
    robots = build_robots(cfg)
    SITEMAP_PATH.write_text(sitemap, encoding="utf-8")
    ROBOTS_PATH.write_text(robots, encoding="utf-8")
    print("sitemap.xml : %d URL" % sitemap.count("<loc>"))
    print("robots.txt  : écrit")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
