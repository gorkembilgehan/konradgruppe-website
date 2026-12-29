#!/usr/bin/env python3
"""Setzt auf allen Seiten denselben Kopf (Header), Fuß (Footer) und das
gemeinsame Stylesheet assets/site.css ein. Wird von build.py aufgerufen.
Kopf und Fuß liegen in tools/partials/. Idempotent."""
import glob, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "tools", "partials")
CSS = '<link rel="stylesheet" href="/assets/site.css?v=5">'


def _read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def apply(t, active=None):
    header = _read(os.path.join(P, "header.html")).strip()
    footer = _read(os.path.join(P, "footer.html")).strip()
    if active:
        header = header.replace(f'<a href="/{active}">', f'<a href="/{active}" aria-current="page">', 1)
    # Stylesheet: alten Inline-Grundstil (Schriften) entfernen, site.css einbinden
    t = re.sub(r'<style>\s*@font-face.*?</style>\s*', '', t, count=1, flags=re.S)
    t = re.sub(r'<link rel="stylesheet" href="/assets/site\.css[^"]*">\s*', '', t)
    t = t.replace("</head>", CSS + "\n</head>", 1)
    # Header / Footer ersetzen
    t = re.sub(r'<a href="#inhalt" class="k-skip"[^>]*>.*?</a>\s*', '', t, flags=re.S)
    t = re.sub(r'<header\b.*?</header>', lambda m: header, t, count=1, flags=re.S)
    t = re.sub(r'<footer\b.*?</footer>', lambda m: footer, t, count=1, flags=re.S)
    # gemeinsames Script
    t = re.sub(r'<script src="/assets/js/site\.js[^"]*" defer></script>\s*', '', t)
    t = t.replace("</body>", '<script src="/assets/js/site.js?v=4" defer></script>\n</body>', 1)
    # Sprungziel
    if 'id="inhalt"' not in t:
        t = re.sub(r'<main\b', '<main id="inhalt"', t, count=1)
    return t


def apply_all():
    for path in sorted(glob.glob(os.path.join(ROOT, "*.html"))):
        name = os.path.basename(path)
        t = _read(path)
        if "<header" not in t or "<footer" not in t:
            continue
        n = apply(t, active=name if name != "index.html" else None)
        if n != t:
            with open(path, "w", encoding="utf-8") as f:
                f.write(n)


if __name__ == "__main__":
    apply_all()
    print("Shell OK")
