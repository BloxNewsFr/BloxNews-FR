#!/usr/bin/env python3
"""Migre les URLs du site après le renommage du dépôt GitHub.

Exemple : le dépôt est renommé en « BloxNewsFr.github.io » et le site passe de
https://bloxnewsfr.github.io/BloxNews-FR/ à https://bloxnewsfr.github.io/.

Par défaut, le script affiche seulement les changements. Ajoute --write pour
les appliquer. Il ne touche pas au cache de traduction (translation/cache.json),
qui sera régénéré par le workflow.

Après la migration :
    1. python3 translation/build_sitemap.py
    2. mettre à jour la variable GitHub SITE_BASE (ou translation/config.json)
    3. mettre à jour GITHUB_REPO dans Cloudflare : BloxNewsFr/BloxNewsFr.github.io
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Iterable, List, Sequence, Tuple

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "translation" / "config.json"

OLD_BASE = "https://bloxnewsfr.github.io/BloxNews-FR"
NEW_BASE = "https://bloxnewsfr.github.io"

TEXT_EXTENSIONS = {
    ".html", ".htm", ".js", ".mjs", ".cjs", ".json", ".py", ".xml", ".md",
    ".yml", ".yaml", ".txt", ".css", ".webmanifest", ".svg", ".toml",
}

SKIP_NAMES = {"cache.json", "sitemap.xml", "robots.txt"}
SKIP_DIRS = {".git", "node_modules", ".wrangler", ".firebase", "functions/node_modules"}

REPLACEMENTS: List[Tuple[str, str]] = [
    (OLD_BASE + "/", NEW_BASE + "/"),
    (OLD_BASE, NEW_BASE),
    ("'/BloxNews-FR/", "'/"),
    ('"/BloxNews-FR/', '"/'),
    ("`/BloxNews-FR/", "`/"),
    ("BloxNewsFr/BloxNews-FR", "BloxNewsFr/BloxNewsFr.github.io"),
]


def should_skip(path: Path) -> bool:
    rel = path.relative_to(ROOT)
    if any(part in SKIP_DIRS for part in rel.parts):
        return True
    if path.name in SKIP_NAMES:
        return True
    if path.suffix.lower() not in TEXT_EXTENSIONS:
        return True
    return False


def iter_files() -> Iterable[Path]:
    for path in ROOT.rglob("*"):
        if path.is_file() and not should_skip(path):
            yield path


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Migre les URLs BloxNews-FR vers le domaine racine.")
    parser.add_argument("--write", action="store_true", help="Applique les changements.")
    parser.add_argument("--old", default=OLD_BASE, help="Ancienne base d'URL.")
    parser.add_argument("--new", default=NEW_BASE, help="Nouvelle base d'URL.")
    args = parser.parse_args(argv)

    replacements = [
        (args.old + "/", args.new.rstrip("/") + "/"),
        (args.old, args.new.rstrip("/")),
        ("'/BloxNews-FR/", "'/"),
        ('"/BloxNews-FR/', '"/'),
        ("`/BloxNews-FR/", "`/"),
        ("BloxNewsFr/BloxNews-FR", "BloxNewsFr/BloxNewsFr.github.io"),
    ]

    changed_files = 0
    total_changes = 0
    for path in iter_files():
        try:
            original = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        updated = original
        for old, new in replacements:
            if old in updated:
                updated = updated.replace(old, new)
        if updated != original:
            count = sum(original.count(old) for old, _ in replacements)
            changed_files += 1
            total_changes += count
            print("%s (%d remplacement(s))" % (path.relative_to(ROOT).as_posix(), count))
            if args.write:
                path.write_text(updated, encoding="utf-8")

    # Met à jour la configuration de traduction.
    if CONFIG_PATH.exists():
        try:
            cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        except Exception:
            cfg = None
        if isinstance(cfg, dict) and cfg.get("site_base") != args.new.rstrip("/") + "/":
            cfg["site_base"] = args.new.rstrip("/") + "/"
            print("translation/config.json (site_base)")
            if args.write:
                CONFIG_PATH.write_text(
                    json.dumps(cfg, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )

    print(
        "\n%d fichier(s), %d remplacement(s).%s"
        % (
            changed_files,
            total_changes,
            "" if args.write else " Relance avec --write pour appliquer.",
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
