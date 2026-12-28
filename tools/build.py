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
.k-skip{}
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
    img = "/" + p["image"].lstrip("/")
    return (f'<a class="k-card reveal" href="/{p["url"]}">'
            f'<div class="k-card__media" style="aspect-ratio:16/10"><img class="k-card__img" src="{img}" alt="" loading="lazy"></div>'
            f'<div class="k-card__body"><span class="k-tag">{de_date(p["date"])}</span>'
            f'<h3 class="k-h3">{html.escape(p["title"])}</h3>'
            f'<p class="k-text">{html.escape(p["description"])}</p>'
            f'<span class="k-card__more">Weiterlesen →</span></div></a>')


def main():
    posts = load_posts()
    head, foot = shell()
    for f in glob.glob(os.path.join(ROOT, "ratgeber-*.html")):
        os.remove(f)
    for i, p in enumerate(posts):
        others = [q for q in posts if q is not p][:3]
        more = ""
        if others:
            more = ('<section class="k-section k-section--tint"><div class="k-container">'
                    '<div class="k-head"><p class="k-eyebrow">Weiterlesen</p><h2 class="k-h2">Weitere Ratgeber</h2></div>'
                    '<div class="k-grid k-grid--3">' + "".join(card(q) for q in others) + "</div></div></section>")
        ld = {"@context": "https://schema.org", "@type": "Article", "headline": p["title"],
              "description": p["description"], "datePublished": p["date"], "dateModified": p["date"],
              "inLanguage": "de", "image": BASE + p["image"], "mainEntityOfPage": BASE + p["url"],
              "author": {"@type": "Organization", "name": "KONRAD", "url": BASE},
              "publisher": {"@type": "Organization", "name": "Penza Trading GmbH",
                            "logo": {"@type": "ImageObject", "url": BASE + "assets/logo.png"}}}
        extra = ARTICLE_CSS + '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>\n"
        img = "/" + p["image"].lstrip("/")
        body = (f'<main id="inhalt">'
                f'<section class="k-phero"><div class="k-phero__inner"><div>'
                f'<nav class="k-crumbs" aria-label="Brotkrumen"><a href="/">Start</a> › <a href="/ratgeber.html">Ratgeber</a></nav>'
                f'<p class="k-eyebrow">Ratgeber · {de_date(p["date"])}</p>'
                f'<h1 class="k-h1" style="font-size:clamp(34px,4.4vw,58px)">{html.escape(p["title"])}</h1>'
                f'<p class="k-lead">{html.escape(p["description"])}</p></div>'
                f'<img src="{img}" alt="{html.escape(p.get("alt") or p["title"], quote=True)}"></div></section>'
                f'<div class="k-main"><article class="post" style="display: flex; flex-direction: column">'
                f'{p["body"]}</article>'
                f'<aside style="background: var(--k-bg); border-radius: 20px; padding: 32px; display: flex; flex-direction: column; gap: 10px; margin-top: 24px">'
                f'<strong style="font-size: 20px">Fragen zu KONRAD?</strong>'
                f'<span style="font-size: 17px; line-height: 1.6; color: #3d4852">Zu Größe, Technik oder Bezug beraten wir Sie gern: '
                f'<a href="mailto:info@konradgruppe.com">info@konradgruppe.com</a></span></aside></div>'
                f'{more}</main>')
        write(p["url"], page(head, foot, p["title"] + " | KONRAD Ratgeber", p["description"], p["url"], body, extra, p["image"]))

    listing = "".join(card(p) for p in posts) or '<p class="k-text">Bald finden Sie hier unsere ersten Beiträge.</p>'
    body = ('<main id="inhalt"><section class="k-phero k-phero--plain"><div class="k-phero__inner"><div>'
            '<nav class="k-crumbs" aria-label="Brotkrumen"><a href="/">Start</a> › Ratgeber</nav>'
            '<p class="k-eyebrow">Wissen</p><h1 class="k-h1">Ratgeber</h1>'
            '<p class="k-lead">Wissen rund um Plattenheizkörper, Fußbodenheizung und Heizkreisverteiler – verständlich erklärt.</p></div></div></section>'
            '<section class="k-section"><div class="k-container"><div class="k-grid k-grid--3">' + listing + "</div></div></section></main>")
    write("ratgeber.html", page(head, foot, "Ratgeber – KONRAD Heiztechnik",
                                "Ratgeber zu Plattenheizkörpern, Fußbodenheizung und Heizkreisverteilern von KONRAD.",
                                "ratgeber.html", body).replace('content="article"', 'content="website"'))

    idx = read("index.html")
    box = ""
    if posts:
        box = ('<section class="k-section k-section--tint" id="ratgeber"><div class="k-container">'
               '<div class="k-head reveal" style="max-width:none;flex-direction:row;justify-content:space-between;align-items:flex-end;flex-wrap:wrap">'
               '<div style="display:flex;flex-direction:column;gap:14px"><p class="k-eyebrow">Ratgeber</p><h2 class="k-h2">Wissen, das wärmt.</h2></div>'
               '<a class="k-link" href="/ratgeber.html">Alle Beiträge</a></div>'
               '<div class="k-grid k-grid--3">' + "".join(card(p) for p in posts[:3]) + "</div></div></section>")
    idx = re.sub(r"<!--RATGEBER-START-->.*?<!--RATGEBER-END-->",
                 lambda m: "<!--RATGEBER-START-->" + box + "<!--RATGEBER-END-->", idx, count=1, flags=re.S)
    write("index.html", idx)

    today = datetime.date.today().isoformat()
    urls = [("", today), ("produkte.html", today), ("ratgeber.html", posts[0]["date"] if posts else today),
            ("ueber-konrad.html", None), ("kontakt.html", None), ("impressum.html", None), ("datenschutz.html", None)]
    urls += [(u, None) for u in PRODUCT_PAGES]
    urls += [(p["url"], p["date"]) for p in posts]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, d in urls:
        sm.append(f"<url><loc>{BASE}{u}</loc>" + (f"<lastmod>{d}</lastmod>" if d else "") + "</url>")
    sm.append("</urlset>")
    write("sitemap.xml", "\n".join(sm) + "\n")
    write("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n")
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    import shell as shell_mod
    shell_mod.apply_all()
    print(f"OK: {len(posts)} Beiträge gebaut")


if __name__ == "__main__":
    main()
