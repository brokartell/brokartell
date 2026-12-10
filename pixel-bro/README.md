# Pixel Bro – Browser-Version für die Homepage

Pixel Bro wird im eigenen Repo **[brokartell/pixel-bro](https://github.com/brokartell/pixel-bro)** entwickelt und veröffentlicht
(Windows-App, Updates, Changelog).

Hier liegt nur, was die Homepage braucht:
- `src/` – die Browser-Version hinter „Im Browser testen“ auf [bro-kartell.com/pixel-bro.html](https://bro-kartell.com/pixel-bro.html)
- `screens/` – die Screenshots der Pixel-Bro-Seite

Nach einem neuen Pixel-Bro-Release `src/` aus dem Pixel-Bro-Repo hierher kopieren.
Testseite bauen: `python3 tools/make-pixel-bro-test.py`

**Wichtig:** In diesem Repo keine Pixel-Bro-Releases mehr erstellen – ältere installierte Versionen
würden sonst hier nach Updates suchen.
