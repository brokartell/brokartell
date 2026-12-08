#!/usr/bin/env python3
"""Baut Test-Seiten der Homepage: bro-kartell.com/test-start.html, test-games.html, test-pixelbro.html

So kann izec313 Änderungen an der Homepage (z. B. die Navigationsleiste unten) auf dem Handy ausprobieren,
bevor die echten Seiten geändert werden. Die Test-Seiten sind für Suchmaschinen gesperrt und haben einen
roten Hinweis „TESTVERSION“. Fertig getestete Änderungen kommen danach in die echten Seiten.

Aufruf (im Repository-Ordner):  python3 tools/make-homepage-test.py
"""
import os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pages = [('index.html', 'test-start.html', 'clan'), ('games.html', 'test-games.html', 'games'), ('pixel-bro.html', 'test-pixelbro.html', 'pixelbro')]
badge = ('<div style="position:fixed;right:6px;top:4px;z-index:9999;padding:2px 8px;border-radius:999px;'
         'background:#ff3250;color:#fff;font:700 11px system-ui,sans-serif;letter-spacing:.04em;pointer-events:none">TESTVERSION</div>\n')
for src, dst, page in pages:
    s = open(os.path.join(root, src), encoding='utf-8').read()
    s = s.replace('<head>', '<head>\n  <meta name="robots" content="noindex, nofollow">', 1)
    if 'appnav.js' not in s:
        s = s.replace('</head>', '  <link rel="stylesheet" href="appnav.css?v=5">\n</head>', 1)
        s = s.replace('</body>', f'<script src="appnav.js?v=3" data-page="{page}" defer></script>\n</body>', 1)
    s = re.sub(r'(<body[^>]*>\n?)', lambda m: m.group(1) + badge, s, count=1)
    assert 'noindex' in s and 'appnav.js' in s and 'TESTVERSION' in s, dst
    open(os.path.join(root, dst), 'w', encoding='utf-8').write(s)
    print('Test-Seite:', dst)
