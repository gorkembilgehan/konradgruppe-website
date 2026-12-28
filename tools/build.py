#!/usr/bin/env python3
"""Baut den KONRAD-Ratgeber aus posts/*.html.

Jede Datei in posts/ heißt JJJJ-MM-TT-slug.html. Die erste Zeile ist ein
HTML-Kommentar mit JSON-Metadaten:
<!--{"title": "...", "description": "...", "date": "2026-12-28", "image": "assets/hero.jpg"}-->
Danach folgt der Artikel als HTML (h2, p, ul, table ...), ohne h1.

Erzeugt: ratgeber-<slug>.html, ratgeber.html, die Box auf index.html,
sitemap.xml und robots.txt. Aufruf: python3 tools/build.py (im Repo-Stammordner).
"""
import glob, html, json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://www.konradgruppe.com/"
# Feste Produktseiten (werden nicht gebaut, nur in die Sitemap aufgenommen)
PRODUCT_PAGES = ["plattenheizkoerper-typ-22.html", "plattenheizkoerper-typ-33.html",
                 "fussbodenheizungsrohr-pe-rt.html", "heizkreisverteiler-edelstahl.html",
                 "heizkoerper-rechner.html"]
MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
          "August", "September", "Oktober", "November", "Dezember"]


def de_date(iso):
    d = datetime.date.fromisoformat(iso)
    return f"{d.day}. {MONTHS[d.month-1]} {d.year}"


def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()


def write(p, s):
    with open(os.path.join(ROOT, p), "w", encoding="utf-8") as f:
        f.write(s)


def load_posts():
    posts = []
    for path in sorted(glob.glob(os.path.join(ROOT, "posts", "*.html"))):
        name = os.path.basename(path)[:-5]
        m = re.match(r"(\d{4}-\d{2}-\d{2})-(.+)", name)
        if not m:
            sys.exit(f"Dateiname ungültig: {name}")
        raw = open(path, encoding="utf-8").read()
        hm = re.match(r"\s*<!--(.*?)-->\s*", raw, re.S)
        if not hm:
            sys.exit(f"Metadaten fehlen: {name}")
        meta = json.loads(hm.group(1))
        for k in ("title", "description"):
            if not meta.get(k):
                sys.exit(f"{k} fehlt: {name}")
        meta.setdefault("date", m.group(1))
        meta.setdefault("image", "assets/hero.jpg")
        meta["slug"] = m.group(2)
        meta["url"] = f"ratgeber-{m.group(2)}.html"
        meta["body"] = raw[hm.end():].strip()
        if "<h1" in meta["body"]:
            sys.exit(f"Bitte kein h1 im Artikel: {name}")
        posts.append(meta)
    posts.sort(key=lambda p: p["date"], reverse=True)
    return posts


def shell():
    """Kopf und Fuß von datenschutz.html als Vorlage."""
    t = read("datenschutz.html")
    head = t[:t.index("<main")]
    foot = t[t.index("<footer"):]
    return head, foot


def page(head, foot, title, desc, path, main, extra_head="", image="assets/hero.jpg"):
    h = re.sub(r"<title>.*?</title>", f"<title>{html.escape(title)}</title>", head, count=1, flags=re.S)
    h = re.sub(r'<meta name="description" content="[^"]*">',
               f'<meta name="description" content="{html.escape(desc, quote=True)}">', h, count=1)
    h = re.sub(r'<link rel="canonical" href="[^"]*">',
               f'<link rel="canonical" href="{BASE}{path}">', h, count=1)
    og = (f'<meta property="og:title" content="{html.escape(title, quote=True)}">\n'
          f'<meta property="og:description" content="{html.escape(desc, quote=True)}">\n'
          f'<meta property="og:url" content="{BASE}{path}">\n<meta property="og:type" content="article">\n'
          f'<meta property="og:image" content="{BASE}{image}">\n')
    h = h.replace("</head>", og + extra_head + "</head>", 1)
    return h + main + "\n\n" + foot


ARTICLE_CSS = """<style>
.post h2{margin:32px 0 0;font-size:28px;line-height:1.2;font-weight:700}
.post h3{margin:24px 0 0;font-size:21px;font-weight:700}
.post p,.post li{font-size:18px;line-height:1.7;color:#3d4852}
.post p{margin:14px 0 0}.post ul,.post ol{margin:14px 0 0;padding-left:22px}
.post table{width:100%;border-collapse:collapse;margin:18px 0 0;font-size:16px}
.post th,.post td{border-bottom:1px solid #e4e9ee;padding:10px 8px;text-align:left}
.post th{background:#f3f6f9;font-weight:600}
@media (max-width:720px){.post h2{font-size:24px!important}}
</style>
"""


def card(p):
    return (f'<a href="{p["url"]}" style="text-decoration: none; color: inherit; background: #ffffff; border-radius: 10px; '
            f'border: 1px solid #e4e9ee; padding: 28px; display: flex; flex-direction: column; gap: 10px">'
            f'<span style="font-size: 14px; color: #5b6773">{de_date(p["date"])}</span>'
            f'<span style="font-size: 21px; font-weight: 700; line-height: 1.3; color: #141a1f">{html.escape(p["title"])}</span>'
            f'<span style="font-size: 16px; line-height: 1.55; color: #3d4852">{html.escape(p["description"])}</span>'
            f'<span style="font-size: 16px; font-weight: 600; color: #0f6fa6">Weiterlesen →</span></a>')


def main():
    posts = load_posts()
    head, foot = shell()
    for f in glob.glob(os.path.join(ROOT, "ratgeber-*.html")):
        os.remove(f)
    for i, p in enumerate(posts):
        others = [q for q in posts if q is not p][:3]
        more = ""
        if others:
            more = ('<section style="display: flex; flex-direction: column; gap: 18px; margin-top: 24px">'
                    '<h2 style="margin: 0; font-size: 24px; font-weight: 700">Weitere Ratgeber</h2>'
                    '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 18px">'
                    + "".join(card(q) for q in others) + "</div></section>")
        ld = {"@context": "https://schema.org", "@type": "Article", "headline": p["title"],
              "description": p["description"], "datePublished": p["date"], "dateModified": p["date"],
              "inLanguage": "de", "image": BASE + p["image"], "mainEntityOfPage": BASE + p["url"],
              "author": {"@type": "Organization", "name": "KONRAD", "url": BASE},
              "publisher": {"@type": "Organization", "name": "Penza Trading GmbH",
                            "logo": {"@type": "ImageObject", "url": BASE + "assets/logo.png"}}}
        extra = ARTICLE_CSS + '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>\n"
        body = (f'<main style="max-width: 820px; margin: 0 auto; padding: 56px 24px 96px; display: flex; flex-direction: column; gap: 28px">'
                f'<nav aria-label="Brotkrumen" style="font-size: 15px"><a href="/">Start</a> › <a href="ratgeber.html">Ratgeber</a></nav>'
                f'<article class="post" style="display: flex; flex-direction: column">'
                f'<p style="margin: 0; font-size: 15px; color: #5b6773">{de_date(p["date"])}</p>'
                f'<h1 style="margin: 8px 0 0; font-size: 44px; line-height: 1.1; font-weight: 800; letter-spacing: -0.02em">{html.escape(p["title"])}</h1>'
                f'<p style="margin: 18px 0 0; font-size: 20px; line-height: 1.55; color: #3d4852">{html.escape(p["description"])}</p>'
                f'<img src="{p["image"]}" alt="{html.escape(p.get("alt") or p["title"], quote=True)}" style="width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; margin-top: 28px">'
                f'{p["body"]}</article>'
                f'<aside style="background: #f3f6f9; border-radius: 10px; padding: 28px; display: flex; flex-direction: column; gap: 10px">'
                f'<strong style="font-size: 20px">KONRAD kaufen</strong>'
                f'<span style="font-size: 17px; line-height: 1.6; color: #3d4852">KONRAD-Produkte erhalten Sie bei unseren Fachhändlern. '
                f'<a href="/#haendler">Zu den Händlern</a> · Fragen? <a href="/#kontakt">Kontakt aufnehmen</a></span></aside>'
                f'{more}</main>')
        write(p["url"], page(head, foot, p["title"] + " | KONRAD Ratgeber", p["description"], p["url"], body, extra, p["image"]))

    listing = "".join(card(p) for p in posts) or '<p style="font-size: 18px; color: #3d4852">Bald finden Sie hier unsere ersten Beiträge.</p>'
    body = ('<main style="max-width: 1200px; margin: 0 auto; padding: 72px 24px 96px; display: flex; flex-direction: column; gap: 36px">'
            '<div style="display: flex; flex-direction: column; gap: 12px; max-width: 760px">'
            '<h1 style="margin: 0; font-size: 48px; line-height: 1.08; font-weight: 800; letter-spacing: -0.02em">Ratgeber</h1>'
            '<p style="margin: 0; font-size: 20px; line-height: 1.55; color: #3d4852">Wissen rund um Plattenheizkörper, Fußbodenheizung und Heizkreisverteiler – verständlich erklärt.</p></div>'
            '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px">' + listing + "</div></main>")
    write("ratgeber.html", page(head, foot, "Ratgeber – KONRAD Heiztechnik",
                                "Ratgeber zu Plattenheizkörpern, Fußbodenheizung und Heizkreisverteilern von KONRAD.",
                                "ratgeber.html", body).replace('content="article"', 'content="website"'))

    idx = read("index.html")
    box = ""
    if posts:
        box = ('<section id="ratgeber" style="background: #ffffff"><div style="max-width: 1200px; margin: 0 auto; padding: 96px 24px; display: flex; flex-direction: column; gap: 32px">'
               '<div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 16px">'
               '<h2 style="margin: 0; font-size: 42px; line-height: 1.1; font-weight: 800">Aus dem Ratgeber</h2>'
               '<a href="ratgeber.html" style="font-size: 17px; font-weight: 600">Alle Beiträge →</a></div>'
               '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px">'
               + "".join(card(p) for p in posts[:3]) + "</div></div></section>")
    idx = re.sub(r"<!--RATGEBER-START-->.*?<!--RATGEBER-END-->",
                 lambda m: "<!--RATGEBER-START-->" + box + "<!--RATGEBER-END-->", idx, count=1, flags=re.S)
    write("index.html", idx)

    today = datetime.date.today().isoformat()
    urls = [("", today), ("ratgeber.html", posts[0]["date"] if posts else today), ("datenschutz.html", None)]
    urls += [(u, None) for u in PRODUCT_PAGES]
    urls += [(p["url"], p["date"]) for p in posts]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, d in urls:
        sm.append(f"<url><loc>{BASE}{u}</loc>" + (f"<lastmod>{d}</lastmod>" if d else "") + "</url>")
    sm.append("</urlset>")
    write("sitemap.xml", "\n".join(sm) + "\n")
    write("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n")
    print(f"OK: {len(posts)} Beiträge gebaut")


if __name__ == "__main__":
    main()
