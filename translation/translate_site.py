#!/usr/bin/env python3
"""Traduction automatique FR -> PT-BR du site BloxNews-FR.

Le script ne traduit que le texte visible et les attributs utiles (alt, title,
aria-label, meta description...). Le HTML, les scripts, les styles et les icônes
sont conservés tels quels.

Utilisation :
    DEEPL_API_KEY=... python3 translation/translate_site.py
    python3 translation/translate_site.py --mock --dry-run
    python3 translation/translate_site.py --only 028/bulletin-028.html

Options :
    --force          Re-génère toutes les pages (le cache de traduction reste utilisé).
    --only PATH      Ne traite que ce fichier (répétable).
    --limit N        Limite le nombre de pages traitées.
    --dry-run        N'écrit aucun fichier.
    --mock           Traducteur factice (identité), pour tester sans clé API.
    --output-dir DIR Écrit les pages PT-BR dans ce dossier au lieu du dépôt.
    --no-cache       N'utilise pas translation/cache.json.
"""

from __future__ import annotations

import argparse
import hashlib
import html as html_lib
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Set, Tuple
from urllib.parse import urlsplit, urlunsplit

try:
    import requests
except ImportError:  # pragma: no cover
    print("Le module 'requests' est requis : pip install requests beautifulsoup4", file=sys.stderr)
    raise

from bs4 import BeautifulSoup, Comment, NavigableString, Tag

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "translation" / "config.json"
CACHE_PATH = ROOT / "translation" / "cache.json"
GLOSSARY_PATH = ROOT / "translation" / "glossary-pt-br.tsv"

# Balises de bloc utilisées pour découper le contenu en unités traduisibles.
BLOCK_TAGS = {
    "address", "article", "aside", "blockquote", "button", "caption", "dd",
    "details", "dialog", "div", "dl", "dt", "fieldset", "figcaption", "figure",
    "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "label",
    "legend", "li", "main", "nav", "ol", "option", "p", "section", "summary",
    "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul",
}
BLOCK_TAGS_LIST = sorted(BLOCK_TAGS)

# Éléments dont le contenu ne doit jamais être traduit.
PROTECTED_TAGS = {
    "script", "style", "pre", "code", "kbd", "samp", "var", "svg", "math",
    "noscript", "template",
}
PROTECTED_CLASSES = {"material-symbols-outlined", "notranslate", "no-translate"}

# Ces éléments empêchent leur parent d'être considéré comme une unité de texte :
# on évite ainsi d'envoyer de gros blocs de JavaScript ou de CSS à DeepL.
BOUNDARY_TAGS = {"script", "style", "template", "noscript"}
BOUNDARY_TAGS_LIST = sorted(BOUNDARY_TAGS)

TRANSLATABLE_ATTRS = (
    "alt", "title", "placeholder", "aria-label", "data-tooltip", "data-title",
)
META_KEYS = {
    "description", "twitter:title", "twitter:description", "og:title",
    "og:description", "og:site_name",
}

PLACEHOLDER_RE = re.compile(r"\ue000\d{6}\ue001")
PROTECTED_PLACEHOLDER_RE = re.compile(r"\ue100\d{6}\ue101")

# À incrémenter dès que le rendu change, pour forcer la régénération des pages
# déjà en cache (sans reconsommer le quota DeepL grâce au cache de textes).
RENDER_VERSION = 1


# ---------------------------------------------------------------------------
# Utilitaires
# ---------------------------------------------------------------------------

def sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def has_letters(text: str) -> bool:
    return bool(re.search(r"[^\W\d_]", text, re.UNICODE))


def make_placeholder(index: int) -> str:
    return "\ue000%06d\ue001" % index


def load_config() -> dict:
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    cfg.setdefault("site_base", "https://bloxnewsfr.github.io/BloxNews-FR/")
    cfg.setdefault("source_lang", "FR")
    cfg.setdefault("target_lang", "PT-BR")
    cfg.setdefault("suffix", ".pt-br")
    cfg.setdefault("exclude", [])
    return cfg


def normalise_base(base: str) -> str:
    return base.rstrip("/") + "/"


def site_base_from_env(cfg: dict) -> str:
    """Déduit l'URL Pages du dépôt GitHub quand SITE_BASE n'est pas fourni."""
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


def output_path_for(page: Path, suffix: str) -> Path:
    return page.with_name(page.stem + suffix + ".html")


def strip_extras(html_text: str) -> str:
    """Retire les ajouts idempotents pour calculer une empreinte stable."""
    text = re.sub(
        r"[ \t]*<!-- hreflang:start -->.*?<!-- hreflang:end -->\s*",
        "",
        html_text,
        flags=re.S,
    )
    text = re.sub(
        r"[ \t]*<script\b[^>]*language-switcher\.js[^>]*>\s*</script>\s*",
        "",
        text,
        flags=re.I,
    )
    text = re.sub(
        r"[ \t]*<link\b(?=[^>]*\brel=[\"']canonical[\"'])[^>]*>\s*",
        "",
        text,
        flags=re.I,
    )
    text = re.sub(
        r"[ \t]*<link\b(?=[^>]*\bhreflang=)[^>]*>\s*",
        "",
        text,
        flags=re.I,
    )
    return text


def is_protected(element: Tag) -> bool:
    node: Optional[Tag] = element
    while isinstance(node, Tag):
        if node.name in PROTECTED_TAGS:
            return True
        classes = node.get("class") or []
        if isinstance(classes, str):
            classes = [classes]
        if any(c in PROTECTED_CLASSES for c in classes):
            return True
        if str(node.get("translate", "")).lower() == "no":
            return True
        node = node.parent if isinstance(node.parent, Tag) else None
    return False


def mark_protected(soup: BeautifulSoup) -> None:
    # DeepL ignore déjà script/style/template ; on ne les annote pas pour
    # éviter de modifier inutilement le HTML. On marque en revanche les
    # éléments dont le texte doit rester strictement identique.
    for element in soup.find_all(True):
        if element.name in {"code", "pre", "kbd", "samp", "var", "svg", "math"}:
            element["translate"] = "no"
            continue
        classes = element.get("class") or []
        if isinstance(classes, str):
            classes = [classes]
        if any(c in PROTECTED_CLASSES for c in classes):
            element["translate"] = "no"


def protect_inline_elements(units: Sequence[Tag]) -> Dict[str, str]:
    """Remplace les éléments non traduisibles par des jetons opaques.

    DeepL respecte ``translate="no"``, mais peut déplacer les balises
    imbriquées. Le jeton garantit que l'icône, le SVG ou le code reste à sa
    place et strictement identique.
    """
    protected: Dict[str, str] = {}
    for unit in units:
        for element in list(unit.find_all(True)):
            if not is_protected(element):
                continue
            if not any(parent is unit for parent in element.parents):
                continue
            token = "\ue100%06d\ue101" % len(protected)
            protected[token] = str(element)
            element.replace_with(token)
    return protected


def collect_units(soup: BeautifulSoup) -> List[Tag]:
    """Retourne les blocs de texte feuilles, sans descendants de type bloc."""
    units: List[Tag] = []
    unit_ids: Set[int] = set()

    for element in soup.find_all(BLOCK_TAGS_LIST):
        if is_protected(element):
            continue
        if element.find(BLOCK_TAGS_LIST) is not None:
            continue
        if element.find(BOUNDARY_TAGS_LIST) is not None:
            continue
        if not has_letters(element.get_text(" ", strip=False)):
            continue
        units.append(element)
        unit_ids.add(id(element))

    # Filet de sécurité : texte directement dans un conteneur inline (hors bloc).
    for element in soup.find_all(True):
        if element.name in ("html", "body", "head", "title") or element.name in BLOCK_TAGS:
            continue
        if id(element) in unit_ids or is_protected(element):
            continue
        if element.find_parent(BLOCK_TAGS_LIST) is not None:
            continue
        parent = element.parent
        if (
            isinstance(parent, Tag)
            and parent.name not in ("html", "body")
            and has_letters(parent.get_text(" ", strip=False))
        ):
            continue
        if not has_letters(element.get_text(" ", strip=False)):
            continue
        units.append(element)
        unit_ids.add(id(element))

    return units


# ---------------------------------------------------------------------------
# DeepL
# ---------------------------------------------------------------------------

class QuotaExceeded(RuntimeError):
    pass


class DeepLTranslator:
    def __init__(
        self,
        api_key: str,
        cfg: dict,
        glossary_id: Optional[str],
        cache: Dict[str, str],
        glossary_hash: str,
        mock: bool = False,
        use_cache: bool = True,
    ) -> None:
        self.api_key = api_key
        self.cfg = cfg
        self.glossary_id = glossary_id
        self.cache = cache
        self.glossary_hash = glossary_hash
        self.mock = mock
        self.use_cache = use_cache
        self.billed_characters = 0
        self.requests_made = 0
        self.api_calls = 0
        base = os.environ.get("DEEPL_API_URL") or (
            "https://api-free.deepl.com" if api_key.endswith(":fx") else "https://api.deepl.com"
        )
        self.endpoint = base.rstrip("/") + "/v2/translate"

    def _key(self, text: str) -> str:
        return sha256(
            "|".join([
                self.cfg["source_lang"],
                self.cfg["target_lang"],
                self.glossary_hash,
                text,
            ])
        )

    def translate_many(self, texts: Sequence[str]) -> Dict[str, str]:
        unique: List[str] = []
        seen: Set[str] = set()
        for text in texts:
            if not isinstance(text, str) or not text.strip():
                continue
            if text in seen:
                continue
            seen.add(text)
            unique.append(text)

        result: Dict[str, str] = {}
        missing: List[str] = []

        for text in unique:
            key = self._key(text)
            if self.use_cache and key in self.cache:
                result[text] = self.cache[key]
            else:
                missing.append(text)

        if self.mock:
            for text in missing:
                result[text] = text
            return result

        for batch in self._batches(missing):
            translated = self._request(batch)
            for source, target in zip(batch, translated):
                result[source] = target
                if self.use_cache:
                    self.cache[self._key(source)] = target

        return result

    @staticmethod
    def _batches(items: Sequence[str], max_items: int = 40, max_bytes: int = 100_000) -> Iterable[List[str]]:
        batch: List[str] = []
        size = 0
        for item in items:
            item_size = len(item.encode("utf-8"))
            if batch and (len(batch) >= max_items or size + item_size > max_bytes):
                yield batch
                batch = []
                size = 0
            batch.append(item)
            size += item_size
        if batch:
            yield batch

    def _request(self, texts: List[str]) -> List[str]:
        payload = {
            "text": texts,
            "source_lang": self.cfg["source_lang"],
            "target_lang": self.cfg["target_lang"],
            "tag_handling": "html",
            "tag_handling_version": "v2",
            "preserve_formatting": True,
            "formality": "prefer_less",
            "show_billed_characters": True,
        }
        if self.glossary_id:
            payload["glossary_id"] = self.glossary_id

        headers = {
            "Authorization": "DeepL-Auth-Key " + self.api_key,
            "Content-Type": "application/json",
        }

        last_error = ""
        for attempt in range(6):
            response = requests.post(self.endpoint, json=payload, headers=headers, timeout=180)
            self.api_calls += 1
            if response.status_code == 200:
                data = response.json()
                translations = data.get("translations") or []
                if len(translations) != len(texts):
                    raise RuntimeError(
                        "DeepL a renvoyé %d traductions pour %d textes." % (len(translations), len(texts))
                    )
                for item in translations:
                    self.billed_characters += int(item.get("billed_characters") or 0)
                self.requests_made += 1
                return [item.get("text", "") for item in translations]

            trace = response.headers.get("X-Trace-ID", "")
            detail = ""
            try:
                detail = (response.json() or {}).get("message", "")
            except Exception:
                detail = response.text[:300]

            if response.status_code == 456:
                raise QuotaExceeded(
                    "Quota DeepL épuisé. Message : %s (X-Trace-ID: %s)" % (detail, trace)
                )
            if response.status_code in (429, 500, 502, 503, 504, 529):
                wait = min(60, 2 ** attempt) + (attempt * 0.5)
                print(
                    "  DeepL %s, nouvelle tentative dans %.1fs (%s)" % (response.status_code, wait, trace),
                    file=sys.stderr,
                )
                time.sleep(wait)
                last_error = "HTTP %s : %s (X-Trace-ID: %s)" % (response.status_code, detail, trace)
                continue

            raise RuntimeError(
                "DeepL a refusé la requête (HTTP %s) : %s (X-Trace-ID: %s)"
                % (response.status_code, detail, trace)
            )

        raise RuntimeError("DeepL est indisponible après plusieurs tentatives. " + last_error)


def ensure_glossary(api_key: str, cfg: dict) -> Tuple[Optional[str], str]:
    """Crée (ou réutilise) le glossaire DeepL. Retourne (id, empreinte)."""
    if not GLOSSARY_PATH.exists():
        return None, "no-glossary"

    raw = GLOSSARY_PATH.read_text(encoding="utf-8")
    entries: List[Tuple[str, str]] = []
    for line in raw.splitlines():
        line = line.rstrip("\n")
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) < 2:
            continue
        source, target = parts[0].strip(), parts[1].strip()
        if source and target and source != target:
            entries.append((source, target))

    glossary_hash = sha256(raw + "|" + cfg["source_lang"] + "|" + cfg["target_lang"])
    if not entries:
        return None, glossary_hash

    base = os.environ.get("DEEPL_API_URL") or (
        "https://api-free.deepl.com" if api_key.endswith(":fx") else "https://api.deepl.com"
    )
    base = base.rstrip("/")
    headers = {"Authorization": "DeepL-Auth-Key " + api_key}
    name = cfg.get("glossary_name") or "blox-fruits-fr-ptbr"

    try:
        response = requests.get(base + "/v2/glossaries", headers=headers, timeout=60)
        if response.ok:
            for glossary in response.json().get("glossaries", []):
                if glossary.get("name") == name:
                    return glossary.get("glossary_id"), glossary_hash
    except Exception as exc:
        print("  Glossaire : impossible de lister les glossaires (%s)." % exc, file=sys.stderr)

    entries_text = "\n".join("%s\t%s" % pair for pair in entries)
    for target_lang in (cfg["target_lang"], cfg["target_lang"].split("-")[0]):
        data = {
            "name": name,
            "source_lang": cfg["source_lang"],
            "target_lang": target_lang,
            "entries": entries_text,
            "entries_format": "tsv",
        }
        try:
            response = requests.post(base + "/v2/glossaries", headers=headers, data=data, timeout=60)
            if response.ok:
                glossary_id = response.json().get("glossary_id")
                print("  Glossaire DeepL créé : %s (%d entrées)." % (name, len(entries)))
                return glossary_id, glossary_hash
            print(
                "  Glossaire : création refusée (HTTP %s) : %s"
                % (response.status_code, response.text[:300]),
                file=sys.stderr,
            )
        except Exception as exc:
            print("  Glossaire : erreur de création (%s)." % exc, file=sys.stderr)

    print("  Glossaire : on continue sans glossaire.", file=sys.stderr)
    return None, glossary_hash


# ---------------------------------------------------------------------------
# Traduction d'une page
# ---------------------------------------------------------------------------

def collect_attribute_jobs(
    soup: BeautifulSoup, units: Sequence[Tag]
) -> Tuple[List[Tuple[str, str]], List[Tuple[Tag, str, str]], Dict[str, str]]:
    unit_ids = {id(unit) for unit in units}
    placeholders: List[Tuple[str, str]] = []
    direct: List[Tuple[Tag, str, str]] = []
    placeholder_values: Dict[str, str] = {}

    for element in soup.find_all(True):
        if is_protected(element):
            continue

        if element.name == "meta":
            key = (element.get("name") or element.get("property") or "").lower()
            if key in META_KEYS:
                value = element.get("content") or ""
                if has_letters(value):
                    direct.append((element, "content", value))
            continue

        if element.name == "input":
            input_type = (element.get("type") or "").lower()
            if input_type in ("button", "submit", "reset"):
                value = element.get("value") or ""
                if has_letters(value):
                    direct.append((element, "value", value))

        for attr in TRANSLATABLE_ATTRS:
            if not element.has_attr(attr):
                continue
            value = element.get(attr)
            if not isinstance(value, str) or not has_letters(value):
                continue
            owner = element.find_parent(lambda tag: id(tag) in unit_ids)
            if owner is not None:
                placeholder = make_placeholder(len(placeholders))
                placeholders.append((placeholder, value))
                placeholder_values[placeholder] = value
                element[attr] = placeholder
            else:
                direct.append((element, attr, value))

    return placeholders, direct, placeholder_values


def translate_page(
    page: Path,
    html_text: str,
    translator: DeepLTranslator,
    cfg: dict,
    translatable_pages: Set[str],
) -> Tuple[str, int]:
    soup = BeautifulSoup(html_text, "html.parser")

    html_tag = soup.find("html")
    if html_tag is not None:
        html_tag["lang"] = "pt-BR"

    mark_protected(soup)
    units = collect_units(soup)
    protected_elements = protect_inline_elements(units)
    # Un bloc qui ne contenait qu'une icône n'a plus rien à traduire.
    units = [unit for unit in units if has_letters(unit.get_text(" ", strip=False))]
    placeholders, direct_attrs, placeholder_values = collect_attribute_jobs(soup, units)

    title_tag = soup.find("title")
    title_text = title_tag.get_text() if title_tag is not None else ""

    unit_sources: List[Tuple[Tag, str]] = []
    for unit in units:
        unit_sources.append((unit, "".join(str(child) for child in unit.contents)))

    texts: List[str] = [source for _, source in unit_sources]
    texts.extend(text for _, text in placeholders)
    texts.extend(text for _, _, text in direct_attrs)
    if title_tag is not None and has_letters(title_text):
        texts.append(title_text)

    translations = translator.translate_many(texts)

    # Remplace le contenu des unités.
    for unit, source in unit_sources:
        translated = translations.get(source, source)
        # Filet de sécurité : si DeepL a perdu un jeton (icône, attribut), on
        # conserve la version française plutôt que de casser la page.
        tokens = PLACEHOLDER_RE.findall(source) + PROTECTED_PLACEHOLDER_RE.findall(source)
        if not translated.strip() or any(token not in translated for token in tokens):
            translated = source
        fragment = BeautifulSoup(translated, "html.parser")
        unit.clear()
        for child in list(fragment.contents):
            unit.append(child.extract())

    # Attributs directs (hors unité).
    for element, attr, source in direct_attrs:
        element[attr] = translations.get(source) or source

    if title_tag is not None and has_letters(title_text):
        title_tag.string = translations.get(title_text) or title_text

    # Restaure les placeholders d'attributs après traduction.
    placeholder_translations = {
        placeholder: translations.get(source) or source
        for placeholder, source in placeholders
    }

    def restore_value(value: str) -> str:
        def replace(match: re.Match) -> str:
            placeholder = match.group(0)
            return placeholder_translations.get(
                placeholder, placeholder_values.get(placeholder, "")
            )

        return PLACEHOLDER_RE.sub(replace, value)

    for element in soup.find_all(True):
        for attr, value in list(element.attrs.items()):
            if isinstance(value, list):
                continue
            if isinstance(value, str) and "\ue000" in value:
                element[attr] = restore_value(value)

    for node in list(soup.find_all(string=True)):
        text = str(node)
        if "\ue100" not in text:
            if "\ue000" in text:
                node.replace_with(restore_value(text))
            continue
        # Réinsère les éléments protégés sous forme de vrais nœuds HTML.
        parts = re.split(r"(\ue100\d{6}\ue101)", text)
        inserted = []
        for index, part in enumerate(parts):
            if index % 2:
                fragment = BeautifulSoup(protected_elements.get(part, ""), "html.parser")
                inserted.extend(child.extract() for child in list(fragment.contents))
            elif part:
                inserted.append(NavigableString(restore_value(part)))
        node.replace_with(*inserted)

    # og:locale
    for meta in soup.find_all("meta"):
        prop = (meta.get("property") or "").lower()
        if prop == "og:locale":
            meta["content"] = "pt_BR"
    if not soup.find("meta", attrs={"property": "og:locale:alternate"}):
        og_locale = soup.find("meta", attrs={"property": "og:locale"})
        if og_locale is not None:
            alternate = soup.new_tag("meta")
            alternate["property"] = "og:locale:alternate"
            alternate["content"] = "fr_FR"
            og_locale.insert_after(alternate)

    rewrite_links(soup, page, translatable_pages, cfg)

    return str(soup), len(units)


def rewrite_links(
    soup: BeautifulSoup, page: Path, translatable_pages: Set[str], cfg: dict
) -> None:
    base = normalise_base(cfg["site_base"])

    for element in soup.find_all(["a", "area"], href=True):
        href = element.get("href")
        if isinstance(href, str):
            rewritten = rewrite_href(href, page, translatable_pages, base, cfg["suffix"])
            if rewritten != href:
                element["href"] = rewritten

    for meta in soup.find_all("meta"):
        prop = (meta.get("property") or "").lower()
        if prop in ("og:url",):
            value = meta.get("content") or ""
            if isinstance(value, str):
                meta["content"] = rewrite_absolute_url(value, translatable_pages, base, cfg["suffix"])

    for link in soup.find_all("link", href=True):
        rel = [str(item).lower() for item in (link.get("rel") or [])]
        if "canonical" in rel:
            value = link.get("href") or ""
            if isinstance(value, str):
                link["href"] = rewrite_absolute_url(value, translatable_pages, base, cfg["suffix"])


def rewrite_absolute_url(url: str, translatable_pages: Set[str], base: str, suffix: str) -> str:
    parts = urlsplit(url)
    base_parts = urlsplit(base)
    if (parts.scheme, parts.netloc) != (base_parts.scheme, base_parts.netloc):
        return url
    base_path = base_parts.path
    if not parts.path.startswith(base_path):
        return url
    rel = parts.path[len(base_path):]
    if rel in translatable_pages:
        new_path = base_path + pt_rel(rel, suffix)
        return urlunsplit((parts.scheme, parts.netloc, new_path, parts.query, parts.fragment))
    return url


def rewrite_href(
    href: str, page: Path, translatable_pages: Set[str], base: str, suffix: str
) -> str:
    stripped = href.strip()
    if not stripped or stripped.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
        return href

    parts = urlsplit(stripped)
    if parts.scheme or parts.netloc:
        base_parts = urlsplit(base)
        if (parts.scheme, parts.netloc) != (base_parts.scheme, base_parts.netloc):
            return href
        base_path = base_parts.path
        if not parts.path.startswith(base_path):
            return href
        rel = parts.path[len(base_path):]
        if rel not in translatable_pages:
            return href
        new_path = base_path + pt_rel(rel, suffix)
        return urlunsplit((parts.scheme, parts.netloc, new_path, parts.query, parts.fragment))

    if not parts.path.lower().endswith(".html"):
        return href

    target = (page.parent / parts.path).resolve()
    try:
        rel = target.relative_to(ROOT.resolve()).as_posix()
    except ValueError:
        return href
    if rel not in translatable_pages:
        return href

    new_rel = pt_rel(rel, suffix)
    new_path = os.path.relpath(ROOT / new_rel, page.parent).replace(os.sep, "/")
    return urlunsplit(("", "", new_path, parts.query, parts.fragment))


# ---------------------------------------------------------------------------
# Ajouts idempotents (sélecteur de langue, hreflang, canonical)
# ---------------------------------------------------------------------------

def hreflang_block(fr_url: str, pt_url: str, canonical_url: str) -> str:
    fr = html_lib.escape(fr_url, quote=True)
    pt = html_lib.escape(pt_url, quote=True)
    canonical = html_lib.escape(canonical_url, quote=True)
    return (
        "    <!-- hreflang:start -->\n"
        '    <link rel="canonical" href="%s">\n'
        '    <link rel="alternate" hreflang="fr" href="%s">\n'
        '    <link rel="alternate" hreflang="pt-BR" href="%s">\n'
        '    <link rel="alternate" hreflang="x-default" href="%s">\n'
        "    <!-- hreflang:end -->\n" % (canonical, fr, pt, fr)
    )


def inject_head_block(html_text: str, block: Optional[str]) -> str:
    cleaned = re.sub(
        r"[ \t]*<!-- hreflang:start -->.*?<!-- hreflang:end -->\s*",
        "",
        html_text,
        flags=re.S,
    )
    # Supprime les canonical/hreflang déjà présents pour éviter les doublons.
    cleaned = re.sub(
        r"[ \t]*<link\b(?=[^>]*\brel=[\"']canonical[\"'])[^>]*>\s*",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"[ \t]*<link\b(?=[^>]*\bhreflang=)[^>]*>\s*",
        "",
        cleaned,
        flags=re.I,
    )
    if not block:
        return cleaned
    match = re.search(r"</head\s*>", cleaned, flags=re.I)
    if not match:
        return cleaned
    return cleaned[: match.start()] + block + cleaned[match.start():]


def inject_language_switcher(html_text: str, page: Path) -> str:
    if "language-switcher.js" in html_text:
        return html_text
    script_path = os.path.relpath(
        ROOT / "shared" / "language-switcher.js", page.parent
    ).replace(os.sep, "/")
    tag = '    <script src="%s" defer></script>\n' % script_path
    match = re.search(r"</body\s*>", html_text, flags=re.I)
    if match:
        return html_text[: match.start()] + tag + html_text[match.start():]
    return html_text + "\n" + tag


def fr_extras(html_text: str, page: Path, cfg: dict, pt_exists: bool) -> str:
    base = normalise_base(cfg["site_base"])
    rel = rel_posix(page)
    fr_url = base + rel
    pt_url = base + pt_rel(rel, cfg["suffix"])
    # Le canonical reste utile même si la page PT n'existe pas encore.
    if pt_exists:
        block = hreflang_block(fr_url, pt_url, fr_url)
    else:
        block = (
            "    <!-- hreflang:start -->\n"
            '    <link rel="canonical" href="%s">\n'
            "    <!-- hreflang:end -->\n" % html_lib.escape(fr_url, quote=True)
        )
    html_text = inject_head_block(html_text, block)
    html_text = inject_language_switcher(html_text, page)
    return html_text


def pt_extras(html_text: str, page: Path, cfg: dict) -> str:
    base = normalise_base(cfg["site_base"])
    rel = rel_posix(page)
    pt_path = output_path_for(page, cfg["suffix"])
    pt_rel_path = rel_posix(pt_path)
    fr_url = base + rel
    pt_url = base + pt_rel_path
    html_text = inject_head_block(html_text, hreflang_block(fr_url, pt_url, pt_url))
    html_text = inject_language_switcher(html_text, page)
    return html_text


# ---------------------------------------------------------------------------
# Programme principal
# ---------------------------------------------------------------------------

def collect_pages(cfg: dict) -> List[Path]:
    excluded = set(cfg.get("exclude") or [])
    pages: List[Path] = []
    for path in ROOT.rglob("*.html"):
        if ".git" in path.parts:
            continue
        rel = rel_posix(path)
        if rel.endswith(".pt-br.html"):
            continue
        if rel in excluded:
            continue
        if "node_modules" in path.parts:
            continue
        pages.append(path)
    return sorted(pages)


def load_cache() -> dict:
    if not CACHE_PATH.exists():
        return {"version": 1, "translations": {}, "pages": {}}
    try:
        data = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {"version": 1, "translations": {}, "pages": {}}
    data.setdefault("version", 1)
    data.setdefault("translations", {})
    data.setdefault("pages", {})
    return data


def save_cache(cache: dict) -> None:
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(
        json.dumps(cache, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Traduit BloxNews-FR en PT-BR avec DeepL.")
    parser.add_argument("--force", action="store_true", help="Re-génère toutes les pages.")
    parser.add_argument("--only", action="append", default=[], help="Fichier source à traiter (répétable).")
    parser.add_argument("--limit", type=int, default=0, help="Nombre maximum de pages.")
    parser.add_argument("--dry-run", action="store_true", help="N'écrit aucun fichier.")
    parser.add_argument("--mock", action="store_true", help="Traducteur factice (identité).")
    parser.add_argument("--output-dir", default="", help="Dossier de sortie alternatif.")
    parser.add_argument("--no-cache", action="store_true", help="Désactive le cache de traduction.")
    args = parser.parse_args(argv)

    cfg = load_config()
    base = site_base_from_env(cfg)
    cfg["site_base"] = base

    api_key = os.environ.get("DEEPL_API_KEY", "").strip()
    if not args.mock and not api_key:
        print("DEEPL_API_KEY est absente. Utilise --mock pour tester sans clé.", file=sys.stderr)
        return 2

    pages = collect_pages(cfg)
    if args.only:
        wanted = set(args.only)
        pages = [page for page in pages if rel_posix(page) in wanted or str(page) in wanted]
    if args.limit:
        pages = pages[: args.limit]

    if not pages:
        print("Aucune page à traduire.")
        return 0

    translatable_pages = {rel_posix(page) for page in collect_pages(cfg)}

    cache = {"version": 1, "translations": {}, "pages": {}}
    if not args.no_cache and not args.output_dir and not args.mock:
        cache = load_cache()

    glossary_id = None
    glossary_hash = "mock"
    if not args.mock:
        glossary_id, glossary_hash = ensure_glossary(api_key, cfg)
        print("Glossaire : %s" % (glossary_id or "aucun"))

    force_render = bool(args.force)
    if cache.get("site_base") != base:
        force_render = True
    if cache.get("glossary_hash") != glossary_hash:
        force_render = True
    if cache.get("render_version") != RENDER_VERSION:
        force_render = True

    translator = DeepLTranslator(
        api_key=api_key,
        cfg=cfg,
        glossary_id=glossary_id,
        cache=cache["translations"],
        glossary_hash=glossary_hash,
        mock=args.mock,
        use_cache=not args.no_cache,
    )

    output_dir = Path(args.output_dir).resolve() if args.output_dir else None
    translated_count = 0
    skipped_count = 0
    total_units = 0

    for page in pages:
        rel = rel_posix(page)
        raw = page.read_text(encoding="utf-8")
        stable_hash = sha256(strip_extras(raw))
        out = output_path_for(page, cfg["suffix"])
        if output_dir is not None:
            out = output_dir / rel_posix(out)

        page_cache = cache["pages"].get(rel) or {}
        can_skip = (
            not force_render
            and page_cache.get("hash") == stable_hash
            and out.exists()
        )
        if can_skip:
            skipped_count += 1
            print("  = %s (inchangé)" % rel)
            continue

        try:
            translated_html, unit_count = translate_page(
                page, raw, translator, cfg, translatable_pages
            )
            translated_html = pt_extras(translated_html, page, cfg)

            if not args.dry_run:
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_text(translated_html, encoding="utf-8")
                if output_dir is None:
                    updated_fr = fr_extras(raw, page, cfg, pt_exists=True)
                    if updated_fr != raw:
                        page.write_text(updated_fr, encoding="utf-8")
                    cache["pages"][rel] = {"hash": stable_hash, "output": rel_posix(out)}

            translated_count += 1
            total_units += unit_count
            try:
                out_label = rel_posix(out)
            except ValueError:
                out_label = str(out)
            print("  + %s -> %s (%d blocs)" % (rel, out_label, unit_count))
        except QuotaExceeded as exc:
            print("\nERREUR : %s" % exc, file=sys.stderr)
            if not args.dry_run and output_dir is None:
                cache["site_base"] = base
                cache["glossary_hash"] = glossary_hash
                cache["render_version"] = RENDER_VERSION
                save_cache(cache)
            return 3
        except Exception as exc:
            print("\nERREUR sur %s : %s" % (rel, exc), file=sys.stderr)
            if not args.dry_run and output_dir is None:
                cache["site_base"] = base
                cache["glossary_hash"] = glossary_hash
                cache["render_version"] = RENDER_VERSION
                save_cache(cache)
            return 1

    if not args.dry_run and not args.no_cache and output_dir is None and not args.mock:
        cache["site_base"] = base
        cache["glossary_hash"] = glossary_hash
        cache["render_version"] = RENDER_VERSION
        save_cache(cache)

    print(
        "\nTerminé : %d page(s) traduite(s), %d ignorée(s), %d bloc(s), %d appel(s) API, %d caractère(s) facturé(s)."
        % (
            translated_count,
            skipped_count,
            total_units,
            translator.api_calls,
            translator.billed_characters,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
