#!/usr/bin/env python3
"""Baut die Test-Seiten der Homepage im Ordner test/:
   bro-kartell.com/test/start.html, test/games.html, test/pixel-bro.html, test/fx-bro.html

So kann izec313 Änderungen an der Homepage auf dem Handy ausprobieren, bevor die echten Seiten
geändert werden. Ablauf: Änderung in die echten Dateien schreiben, dieses Skript laufen lassen,
NUR den Ordner test/ veröffentlichen (echte Seiten bis zur Freigabe zurückhalten).

Die Test-Seiten liegen im Unterordner, benutzen aber dieselben Dateien wie die echten Seiten
(style.css, assets/ …) – dafür sorgt <base href="../">. Sie sind für Suchmaschinen
gesperrt und haben eine eigene Kopie von script.js (test/script.js) und oben rechts einen roten Hinweis „TESTVERSION“.

Aufruf (im Repository-Ordner):  python3 tools/make-homepage-test.py
"""
import os, re, shutil, hashlib
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, 'test')
os.makedirs(out, exist_ok=True)
pages = [('index.html', 'start.html'), ('games.html', 'games.html'), ('pixel-bro.html', 'pixel-bro.html'), ('fx-bro.html', 'fx-bro.html')]
# script.js bekommt eine eigene Test-Kopie (test/script.js), damit Änderungen daran erst auf den
# Test-Seiten landen und nicht sofort auf den echten Seiten. Der Hash im ?v= umgeht den Browser-Cache.
shutil.copy(os.path.join(root, 'script.js'), os.path.join(out, 'script.js'))
js_hash = hashlib.md5(open(os.path.join(out, 'script.js'), 'rb').read()).hexdigest()[:8]
badge = ('<div style="position:fixed;right:6px;top:4px;z-index:9999;padding:2px 8px;border-radius:999px;'
         'background:#ff3250;color:#fff;font:700 11px system-ui,sans-serif;letter-spacing:.04em;pointer-events:none">TESTVERSION</div>\n')
for src, dst in pages:
    s = open(os.path.join(root, src), encoding='utf-8').read()
    s = s.replace('<head>', '<head>\n  <base href="../">\n  <meta name="robots" content="noindex, nofollow">', 1)
    s = re.sub(r'src="script\.js(\?v=[^"]*)?"', 'src="test/script.js?v=' + js_hash + '"', s)
    s = re.sub(r'(<body[^>]*>\n?)', lambda m: m.group(1) + badge, s, count=1)
    assert '<base href="../">' in s and 'noindex' in s and 'TESTVERSION' in s and 'test/script.js' in s, dst
    open(os.path.join(out, dst), 'w', encoding='utf-8').write(s)
    print('Test-Seite: test/' + dst)
