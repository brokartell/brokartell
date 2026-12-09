#!/usr/bin/env python3
"""Baut die Test-Seiten der Homepage im Ordner test/:
   bro-kartell.com/test/start.html, test/games.html, test/pixel-bro.html

So kann izec313 Änderungen an der Homepage auf dem Handy ausprobieren, bevor die echten Seiten
geändert werden. Ablauf: Änderung in die echten Dateien schreiben, dieses Skript laufen lassen,
NUR den Ordner test/ veröffentlichen (echte Seiten bis zur Freigabe zurückhalten).

Die Test-Seiten liegen im Unterordner, benutzen aber dieselben Dateien wie die echten Seiten
(style.css, script.js, assets/ …) – dafür sorgt <base href="../">. Sie sind für Suchmaschinen
gesperrt und haben oben rechts einen roten Hinweis „TESTVERSION“.

Aufruf (im Repository-Ordner):  python3 tools/make-homepage-test.py
"""
import os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, 'test')
os.makedirs(out, exist_ok=True)
pages = [('index.html', 'start.html'), ('games.html', 'games.html'), ('pixel-bro.html', 'pixel-bro.html')]
badge = ('<div style="position:fixed;right:6px;top:4px;z-index:9999;padding:2px 8px;border-radius:999px;'
         'background:#ff3250;color:#fff;font:700 11px system-ui,sans-serif;letter-spacing:.04em;pointer-events:none">TESTVERSION</div>\n')
for src, dst in pages:
    s = open(os.path.join(root, src), encoding='utf-8').read()
    s = s.replace('<head>', '<head>\n  <base href="../">\n  <meta name="robots" content="noindex, nofollow">', 1)
    s = re.sub(r'(<body[^>]*>\n?)', lambda m: m.group(1) + badge, s, count=1)
    assert '<base href="../">' in s and 'noindex' in s and 'TESTVERSION' in s, dst
    open(os.path.join(out, dst), 'w', encoding='utf-8').write(s)
    print('Test-Seite: test/' + dst)
