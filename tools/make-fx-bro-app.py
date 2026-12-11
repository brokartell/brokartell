#!/usr/bin/env python3
"""Bringt FX Bro (eigenes Repository brokartell/fx-bro) als Browser-Version auf die Homepage.

Zwei Ziele:
  --test     bro-kartell.com/test/fx-bro-app/   Testversion VOR dem Release (nicht verlinkt)
  --release  bro-kartell.com/fx-bro/app/        echte Browser-Version („Im Browser testen“ auf fx-bro.html)

Ablauf wie bei Pixel Bro: Änderung im fx-bro-Repo auf einem Branch bauen, mit --test die Testseite
aktualisieren, izec313 prüft sie. Nach dem „raus damit“ den fx-bro-PR mergen (Release für Windows) und
mit --release die echte Browser-Version nachziehen.

Unterschiede der Testversion:
- eigene Speicher-Schlüssel (fxbro-test.*) – Einstellungen und Projekt der echten Browser-Version bleiben unberührt
- roter Hinweis „TESTVERSION“ oben rechts neben dem Schriftzug „FX Bro“, Fenstertitel mit „(Testversion)“
Beide Ziele sind für Suchmaschinen gesperrt (noindex) und hängen an Skripte/CSS einen Hash (?v=…),
damit der Browser nach jedem Update sofort die neuen Dateien lädt.

Aufruf (im Repository-Ordner):  python3 tools/make-fx-bro-app.py --test [Pfad zu fx-bro/src]
                                python3 tools/make-fx-bro-app.py --release [Pfad zu fx-bro/src]
Standard-Pfad: ../fx-bro/src (fx-bro-Repo neben diesem Repo ausgecheckt)
"""
import os, re, sys, shutil, hashlib

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = [a for a in sys.argv[1:] if not a.startswith('--')]
mode = 'test' if '--test' in sys.argv else 'release' if '--release' in sys.argv else None
if not mode:
    sys.exit('Bitte --test oder --release angeben.')
src = os.path.abspath(args[0] if args else os.path.join(root, '..', 'fx-bro', 'src'))
if not os.path.isfile(os.path.join(src, 'app.js')):
    sys.exit('fx-bro/src nicht gefunden: ' + src)
dst = os.path.join(root, 'test', 'fx-bro-app') if mode == 'test' else os.path.join(root, 'fx-bro', 'app')
if os.path.isdir(dst):
    shutil.rmtree(dst)
os.makedirs(dst)
test = mode == 'test'

for name in sorted(os.listdir(src)):
    p = os.path.join(src, name)
    if not os.path.isfile(p):
        continue
    if not name.endswith(('.js', '.html', '.css')):
        shutil.copyfile(p, os.path.join(dst, name))
        continue
    s = open(p, encoding='utf-8').read()
    if name == 'app.js' and test:
        s = s.replace("'fxbro.", "'fxbro-test.")
        assert "'fxbro." not in s
        old = "document.title = `${dirty ? '• ' : ''}${fileName || t('untitled')} – FX Bro`;"
        assert old in s, 'Fenstertitel in app.js nicht gefunden'
        s = s.replace(old, "document.title = `${dirty ? '• ' : ''}${fileName || t('untitled')} – FX Bro (Testversion)`;")
    if name == 'index.html':
        title = 'FX Bro – Testversion' if test else 'FX Bro'
        s = s.replace('<title>FX Bro</title>',
                      f'<title>{title}</title>\n  <meta name="robots" content="noindex, nofollow">\n  <link rel="icon" href="icon.png">', 1)
        if test:
            # rechts neben dem Schriftzug „FX Bro“ oben in der Mitte; absolut, damit das Logo mittig bleibt
            badge = ('<span id="test-badge" style="position:absolute;left:100%;top:50%;transform:translateY(-50%);margin-left:8px;'
                     'white-space:nowrap;padding:2px 10px;border-radius:999px;background:#ff3250;color:#fff;-webkit-text-fill-color:#fff;'
                     'font:700 11px system-ui,sans-serif;letter-spacing:.04em;pointer-events:none">TESTVERSION<span class="tb-long"> – noch nicht veröffentlicht</span></span>'
                     '<style>@media (max-width: 1180px) { #test-badge .tb-long { display: none; } }</style>')
            anchor = '<span class="brand-name">FX Bro</span>'
            assert s.count(anchor) == 1, 'Schriftzug „FX Bro“ in index.html nicht gefunden'
            s = s.replace(anchor, anchor + badge, 1)
        for dep in sorted(f for f in os.listdir(src) if f.endswith(('.js', '.css'))):
            h = hashlib.md5(open(os.path.join(src, dep), 'rb').read()).hexdigest()[:8]
            s = s.replace(f'"{dep}"', f'"{dep}?v={h}"', 1)
        ih = hashlib.md5(open(os.path.join(src, 'icon.png'), 'rb').read()).hexdigest()[:8]
        s = s.replace('src="icon.png"', f'src="icon.png?v={ih}"').replace('href="icon.png"', f'href="icon.png?v={ih}"')
        assert 'noindex' in s and 'app.js?v=' in s and (not test or 'test-badge' in s)
    open(os.path.join(dst, name), 'w', encoding='utf-8').write(s)

print(('Testseite' if test else 'Browser-Version') + ' aktualisiert:', os.path.relpath(dst, root))
