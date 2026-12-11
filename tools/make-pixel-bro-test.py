#!/usr/bin/env python3
"""Baut die Test-Seite bro-kartell.com/test/pixel-bro-app/ aus pixel-bro/src.

So kann izec313 neue Funktionen im Browser ausprobieren, bevor ein echtes Update rauskommt.
Der Ordner liegt bewusst außerhalb von pixel-bro/ (in test/), damit der Release-Workflow nicht anspringt.

Unterschiede zur echten Version:
- eigene Speicher-Schlüssel (pixelbro-test.*) – Einstellungen, Paletten und Sicherung der echten
  Browser-Version auf bro-kartell.com bleiben unberührt
- Hinweis „Testversion“ unten in der Mitte, Fenstertitel „Pixel Bro – Testversion“
- für Suchmaschinen gesperrt (noindex)

Aufruf (im Repository-Ordner):  python3 tools/make-pixel-bro-test.py [Pfad zu src]
Pixel Bro wird seit 1.11.0 im eigenen Repo brokartell/pixel-bro entwickelt. Für eine Testversion VOR dem Release
den Branch dort auschecken und dessen src angeben, z. B.:  python3 tools/make-pixel-bro-test.py ../pixel-bro/src
Ohne Pfad wird pixel-bro/src aus diesem Repo genommen (= die veröffentlichte Browser-Version).
"""
import os, sys, shutil, re, hashlib

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(root, 'pixel-bro', 'src')
if not os.path.isfile(os.path.join(src, 'app.js')):
    sys.exit('src nicht gefunden: ' + src)
dst = os.path.join(root, 'test', 'pixel-bro-app')
os.makedirs(dst, exist_ok=True)

for name in os.listdir(src):
    p = os.path.join(src, name)
    if not os.path.isfile(p):
        continue
    if name.endswith(('.js', '.html', '.css')):
        s = open(p, encoding='utf-8').read()
        if name == 'app.js':
            s = s.replace("'pixelbro.", "'pixelbro-test.")
            assert "'pixelbro." not in s
            s = s.replace("document.title = emptyState ? 'Pixel Bro' : `${dirty ? '● ' : ''}${fileInfo.name === 'unbenannt' ? t('unbenannt') : fileInfo.name} – Pixel Bro`;",
                          "document.title = (emptyState ? 'Pixel Bro' : `${dirty ? '● ' : ''}${fileInfo.name === 'unbenannt' ? t('unbenannt') : fileInfo.name} – Pixel Bro`) + ' (Testversion)';")
            assert '(Testversion)' in s
        if name == 'index.html':
            s = s.replace('<title>Pixel Bro</title>',
                          '<title>Pixel Bro – Testversion</title>\n  <meta name="robots" content="noindex, nofollow">', 1)
            # roter Hinweis rechts neben dem Schriftzug „Pixel Bro“ oben in der Mitte (absolut, damit das Logo mittig bleibt;
            # schmale Fenster: nur „TESTVERSION“, damit nichts überdeckt wird)
            badge = ('<span id="test-badge" style="position:absolute;left:100%;top:50%;transform:translateY(-50%);margin-left:8px;'
                     'white-space:nowrap;padding:2px 10px;border-radius:999px;background:#ff3250;color:#fff;-webkit-text-fill-color:#fff;'
                     'font:700 11px system-ui,sans-serif;letter-spacing:.04em;pointer-events:none" data-i18n-skip>TESTVERSION'
                     '<span class="tb-long"> – noch nicht veröffentlicht</span></span>'
                     '<style>@media (max-width: 1240px) { #test-badge .tb-long { display: none; } }</style>')
            anchor = '<span class="brand-name">Pixel Bro</span>'
            assert s.count(anchor) == 1, 'Schriftzug „Pixel Bro“ in index.html nicht gefunden'
            s = s.replace(anchor, anchor + badge, 1)
            # Versionsnummer an Skripte/CSS hängen, damit der Browser nach jedem Update die neuen Dateien lädt
            # (sonst zeigt er bis zu 10 Minuten lang die alten aus dem Zwischenspeicher)
            for dep in ('style.css', 'gif.js', 'i18n.js', 'app.js'):
                h = hashlib.md5(open(os.path.join(src, dep), 'rb').read()).hexdigest()[:8]
                s = s.replace(f'"{dep}"', f'"{dep}?v={h}"', 1)
            assert 'test-badge' in s and 'noindex' in s and 'app.js?v=' in s
        open(os.path.join(dst, name), 'w', encoding='utf-8').write(s)
    else:
        shutil.copyfile(p, os.path.join(dst, name))
print('Test-Seite aktualisiert:', dst)
