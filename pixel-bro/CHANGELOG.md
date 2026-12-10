# Changelog

## 1.11.0
- Pixel Bro hat jetzt ein eigenes Zuhause auf GitHub (brokartell/pixel-bro) – Updates kommen ab jetzt von dort, an der App ändert sich nichts

## 1.10.5
- „Über Pixel Bro“: entwickelt für Bro Kartell Games

## 1.10.4
- Dithering-Schalter beim Verlauf im grauen Kasten wie die anderen Symbole
- Spiegel ↔/↕: gestrichelte Linie ragt auf beiden Seiten gleich weit über die Pfeile

## 1.10.3
- Lupe lässt sich auch ohne offenes Bild an- und ausschalten (Knopf und Taste Z)
- Pixel-Perfect-Symbol als saubere Pixel-Diagonale
- Dithering-Symbol beim Verlauf neu: voller Block → Schachbrett → ausdünnend

## 1.10.2
- „Neues Bild“: Vorlagen-Liste als eigene Aufklappliste mit höchstens 300 px Höhe – scrollt, statt bis zur Taskleiste zu reichen; klappt nach oben auf, wenn unten kein Platz ist

## 1.10.1
- Lupe zeigt die Pinselgröße statt immer nur einen Pixel (Sprühdose: ihr Kreis)
- Neue Symbole für Fläche / alle Pixel dieser Farbe: 2×2-Kästchen, eins gefüllt / alle gefüllt

## 1.10.0 – Optionsleiste mit Symbolen
- Pixel-Perfect, Spiegel ↔/↕, Füll-Vorschau, Dithering, Raster, Mitte, Zwiebelhaut und Kachel-Modus als Symbol-Knöpfe – lila = an, Name beim Drüberfahren
- „Zusammenhängend“ wird zur Wahl aus zwei Symbolen: Fläche oder alle Pixel dieser Farbe; „Gefüllt“ zur Wahl Rahmen oder gefüllt
- Pinselgröße und Regler bleiben links mit Schrift

## 1.9.11
- „Neues Bild“: Vorlagen in einem Aufklappmenü mit Gruppen (Sprites & Icons, Game Boy, Godot & andere Engines, Eigene Größe)
- „Benutzte Farben (live)“: + speichert alle Farben des Bildes als eigene Palette – auch in anderen Tabs auswählbar
- Spiegel ↔ / ↕ nur noch bei Zeichenwerkzeugen sichtbar und wirksam (nicht bei Radierer, Füllen, Pipette, Hand …)
- Werkzeugleiste: Trennstrich über Lupe und Hand

## 1.9.10
- „+“ an den Tabs und Strg+T öffnen das Fenster „Neues Bild“ – Größe wählen statt immer 32 × 32

## 1.9.9 – Neues Bild & Vorlagen
- „Neues Bild“ statt „Neues Sprite“ (Menü, Startbildschirm, Import, Anleitung)
- Vorlagen nach Gruppen: Sprites & Icons · Game Boy (Bildschirm, Kachel, Hintergrund max.) · Godot & andere Engines in 16:9 (320 × 180 bis 960 × 540)

## 1.9.8
- GB-Studio-Übersicht: Sind die Linien aus, werden auch keine Zahlen gezeigt – der Knopf „Zahlen“ ist dann ausgegraut; mit „Linien an“ kommen sie wie eingestellt zurück

## 1.9.7
- GB-Studio-Übersicht: Knopf „Linien aus / an“ blendet die bunten Kachelränder aus – die Palettenliste bleibt, Probleme bleiben rot markiert (auch im klassischen Modus)

## 1.9.6
- „Was ist neu?“ zeigt bei kleinen Updates oben einen kurzen Eintrag „Feinschliff & Fehlerbehebungen“ für die aktuelle Version – so steht dort nie eine ältere Nummer ganz oben

## 1.9.5
- Schalter „Füll-Vorschau“ oben in der Leiste beim Füllen (neben „Zusammenhängend“) – Standard an, die Einstellung wird gemerkt

## 1.9.4 – Füll-Vorschau
- Füll-Eimer: Beim Drüberfahren wird die Fläche, die ein Klick füllen würde, lila hervorgehoben – beachtet „Zusammenhängend“, Umschalt und die Auswahl
- Bessere Erklärung am Schalter „Zusammenhängend“ und in der Anleitung, mit Tipp „erst Auswahl (M), dann Füllen“

## 1.9.3 – Große Bilder
- Zoom unter 100 % (75 %, 50 %, 25 %) – „Einpassen“ zeigt große Bilder (z. B. 960 × 859) komplett; Kachelränder der GB-Prüfung und Kachelraster werden bei kleinem Zoom ausgeblendet
- GB-Studio-Prüfung bei großen, bunten Bildern viel schneller (hing vorher): Paletten werden weiter genau wie in GB Studio zusammengelegt, nur ohne unnötige Wiederholungen; Tausch-Tipps nur bei knapp zu vielen Paletten; lange Listen gekürzt
- Schatten-Fenster: mehr Abstand zwischen Farbfeld und Hinweis

## 1.9.2
- Farbe überall ersetzen: neues Feld „Transparent“ (kariert) löscht eine Farbe im ganzen Bild – z. B. den Hintergrund eines Logos; mehr Abstand im Fenster
- Hilfe → Was ist neu? funktioniert auch auf dem Startbildschirm (ohne offenes Bild)
- „Was ist neu?“: bei vielen Einträgen scrollt nur die Liste, höchstens 6 Einträge
- Kontur und Schatten: mehr Abstand unter den Umschaltern, Hinweis „(Helligkeit −35 %, …)“ in eigener Zeile

## 1.9.1 – Was ist neu?
- Nach einem Update erscheint beim ersten Start einmal ein Fenster mit den Neuerungen – in der Sprache, die zuletzt eingestellt war (Deutsch oder Englisch)
- Übersprungene Versionen werden zusammen gezeigt, bei einer Neuinstallation erscheint nichts
- Jederzeit wieder aufrufbar: Hilfe → Was ist neu?

## 1.9.0 – Kontur, Schatten & Farbrampe
- Bild → Kontur …: 1-Pixel-Kontur um alle nicht-transparenten Pixel der aktuellen Ebene bzw. Auswahl (oben/unten/links/rechts) – feste Farbe oder „farbig“ (dunklere Version der Nachbarfarbe: Helligkeit −35 %, Farbton leicht Richtung Blau). Ersetzt „Umriss hinzufügen“
- Bild → Schatten …: Schlagschatten (Form um X/Y versetzt, Standard 1/1) oder Bodenschatten (flache Ellipse unter dem Objekt), nur auf transparente Pixel, eigene Schattenfarbe
- Kontur und Schatten wahlweise auf alle Frames; Einstellungen werden gemerkt; Rückgängig wie gewohnt
- Farbrampe (Knopf bei „Farbe & Palette“ oder Bild → Farbrampe …): Grundfarbe und 3–7 Stufen, dunkler → Richtung 240°, heller → Richtung 60°, Mitteltöne etwas satter; Klick auf eine Stufe = Primärfarbe, „In Palette übernehmen“ fügt alle hinzu
- Die Ergebnisse sind normale Pixel und werden von der GB-Studio-Prüfung (Farbe und klassisch) erfasst

## 1.8.4
- Spritesheet-Export: „Anordnung“ steht oben, Skalierung und Hinweis zeigen die Größe des ganzen Spritesheets (z. B. 3 Frames → 48 × 16 px)
- Haken bei Ansicht → „Kachelraster …“ passt sich sofort an (blieb nach „Aus“ stehen)
- Fenster „Neues Sprite“: richtiger Hinweis – öffnet sich in einem neuen Tab, das aktuelle Bild bleibt offen

## 1.8.3
- Lupe vergrößert stärker (etwa 15 × 15 Pixel) und ist etwas größer
- Neuer Regler „Lupen-Zoom“ oben in der Leiste (4× bis 32×), sichtbar solange die Lupe an ist

## 1.8.2 – Lupe
- Neuer Lupen-Knopf in der Werkzeugleiste über der Hand (oder Taste Z): unten links erscheint ein Fenster, das die Stelle unter dem Mauszeiger stark vergrößert zeigt – mit Pixelraster, Koordinaten, Auswahlrahmen und verschobenem Inhalt
- Funktioniert mit jedem Werkzeug, weicht nach rechts aus, wenn der Mauszeiger darunter ist

## 1.8.1
- Animations-Balken: Name und ▶ mittig im Balken (auch der Name in der Vorschau)
- Frames einer Animation haben beim Drüberfahren und ausgewählt einen Rahmen in der Farbe der Animation

## 1.8.0 – Animationen benennen
- Frames zu Animationen zusammenfassen und benennen (wie Tags in Aseprite): Etikett-Knopf in der Zeitleiste oder Rechtsklick auf einen Frame → „Animation benennen …“, z. B. Idle 1–4, Laufen 5–8
- Farbige Balken mit dem Namen über den Frames; Klick spielt in der Vorschau nur diese Animation in Schleife, Doppelklick bearbeitet (Name, Frames, Farbe, Löschen)
- Neue oder duplizierte Frames am Ende einer Animation gehören automatisch dazu; Animationen werden im Projekt gespeichert
- Spritesheet- und GIF-Export für eine einzelne Animation
- Bild importieren: als neues Sprite gleich in Wunschgröße (Breite/Höhe, Seitenverhältnis optional) – z. B. ein 510 × 510-Logo als 50 × 50-Plakat; Frame-Größe nur noch bei Spritesheet
- Große Auswahl stark verkleinern friert nicht mehr ein
- Tabs per Ziehen verschieben

## 1.7.6
- Kreuz zum Schließen eines Tabs sitzt mittig in seiner Fläche
- Scrollleiste in Dialogen (z. B. Tastenkürzel) bleibt innerhalb der abgerundeten Ecken

## 1.7.5
- „+“ für einen neuen Tab sitzt mittig in seiner Fläche
- Startbildschirm: Logo näher am Schriftzug

## 1.7.4 – Stauchen in Pixel-Schritten
- Auswahl an den Ecken oder Seiten ziehen ändert die Größe jetzt Pixel für Pixel: Pixel Bro nimmt gleichförmige Zeilen und Spalten weg (bzw. verdoppelt sie) – aus der längsten einfarbigen Strecke, Räder, Ränder und Details bleiben. Z. B. ein Kart 2 Pixel kürzer machen
- Neue Anfasser auch in der Mitte der Seiten (nur Breite oder nur Höhe)
- ×2 / ÷2 bleiben für doppelte bzw. halbe Größe

## 1.7.3
- Startbildschirm ohne die Zeile mit den Tastenkürzeln (die Knöpfe reichen)
- Anleitung um den Startbildschirm ergänzt, Tastenkürzel um Strg+N / Strg+O / Strg+I

## 1.7.2
- Wird der letzte Tab geschlossen, erscheint ein Startbildschirm mit abgedunkeltem Logo und den Knöpfen Neues Sprite, Projekt öffnen, Bild importieren und Zuletzt geöffnet – statt eines leeren „unbenannt“-Tabs. Pixel Bro merkt sich das auch beim nächsten Start
- „+“ und Strg+T öffnen jetzt immer einen neuen Tab, auch wenn der aktuelle leer ist (vorher ging das manchmal nicht)

## 1.7.1
- „Fast gleiche Kacheln“ wieder entfernt – die Markierungen waren eher verwirrend; einzelne Paletten lassen sich weiter per Klick in der Übersicht zeigen
- Vorlage gehört jetzt zum Tab: ein neuer Tab startet ohne Vorlage, und wird der Vorlagen-Tab geschlossen, verschwindet sie überall

## 1.7.0 – Fünf neue Funktionen
- GB-Prüfung (Game Boy Color): Fast gleiche Kacheln – Kacheln, die sich nur in 1–2 Pixeln von einer anderen unterscheiden (auch gespiegelt). „Fast gleich: n“ in der Übersicht oben links hebt sie hervor, die abweichenden Pixel sind pink. Angleichen spart Kacheln
- Vorlage aus anderem Tab (Ansicht): ein anderes Bild scheint halb durchsichtig über dem aktuellen – zum Abzeichnen oder Vergleichen, Deckkraft einstellbar
- Zuletzt geöffnet (Datei, Windows-App): die letzten 10 Projekte und Bilder
- Neues Werkzeug „Farbe ersetzen“ (Q): malt wie ein Pinsel, färbt aber nur die Farbe um, auf die zuerst geklickt wurde
- Auswahl skalieren: an den lila Ecken ziehen oder ×2 / ÷2 – nur saubere Stufen ½ · 2× · 3× · 4×, Pixel bleiben scharf

## 1.6.1
- Aktiver Tab einheitlich hellila hinterlegt (wie in der Anleitung)
- GB-Prüfung: bei leerem Bild nur die Anzeige oben – Paletten-Übersicht und „Zahlen an / aus“ erscheinen mit der ersten Farbe

## 1.6.0 – Tabs
- Neu: Tabs über der Zeichenfläche – mehrere Bilder gleichzeitig offen, jedes mit eigener Größe, eigenen Ebenen, Frames und eigenem Rückgängig. Klick auf einen Tab wechselt das Bild, + oder Strg+T öffnet einen neuen Tab, × oder Strg+W schließt ihn (fragt bei ungespeicherten Änderungen), Strg+Tab springt zum nächsten
- Zwischen Tabs kopieren: auswählen, Strg+C, Tab wechseln, Strg+V
- Neues Sprite, Projekt öffnen und Bild importieren öffnen ein neues Tab (ein leerer „unbenannt“-Tab wird wiederverwendet); eine schon offene Datei springt zu ihrem Tab
- Die automatische Sicherung merkt sich alle offenen Tabs
- Zeichenfläche: Scrollleisten erscheinen, sobald ein Teil des Bildes aus dem Fenster ragt
- „Über Pixel Bro“: Link zur Pixel Bro Homepage und Feedback-Adresse pixelbro@bro-kartell.com (öffnet das Mailprogramm)
- Schrift der GB-Anzeige oben links und des Umschalters Color / klassisch korrigiert

## 1.5.15 – Feinschliff (gesammelt)
- Kopfzeile wie in anderen Programmen: Datei · Bearbeiten · Bild · Ansicht · Hilfe links, Pixel Bro mittig (ohne Versionsnummer – die steht unter „Über Pixel Bro“), Schriftzug mittig zum Logo
- Import: Bilder über 1024 × 1024 px werden gleich im Fenster gemeldet und lassen sich verkleinert als neues Sprite importieren (Pixel bleiben scharf)
- GB-Übersicht: „Alle Paletten zeigen“ und „Zahlen an / aus“ untereinander, so breit wie die Palettenzeilen
- Anleitung: einheitlicher Menüknopf, Link „Alle Tastenkürzel“ entfernt (steht unter Hilfe)
- Optionsleiste: einzelner Trennstrich vor „Auswahl“ entfernt

## 1.5.14 – Feinschliff (gesammelt)
- Auswahl drehen und spiegeln per Knopf: Solange etwas ausgewählt oder eingefügt ist, zeigt die Leiste oben „Auswahl: Drehen · ↔ · ↕“
- Infoleiste unten zeigt den aktuellen Zoom
- GB-Prüfung im Bild: Knopf „Zahlen aus / an“ unter der Paletten-Übersicht – blendet die Palettennummern aus, die Prüfung bleibt an
- Vorschau: beim Zoomen die lila Pixel-Bro-Hand statt der weißen Windows-Hand
- Anleitung: Hinweis, dass Spiegeln und Drehen bei einer Auswahl nur für die Auswahl gelten

## 1.5.13 – Anleitung
- Neu unter Hilfe → Anleitung: großes Fenster mit Kapiteln – Erste Schritte, alle Werkzeuge mit Symbol und Taste, Farben & Paletten, Ebenen & Animation, Bild & Ansicht, Import & Export und ausführlich die GB-Studio-Prüfung. Auf Deutsch und Englisch

## 1.5.12 – Palette im Bild finden
- Game Boy Color: Klick auf eine Palettennummer in der Übersicht oben links zeigt nur die Kacheln, denen GB Studio diese Palette gibt – alles andere wird abgedunkelt. Nochmal klicken oder „Alle Paletten zeigen“ schaltet zurück

## 1.5.11 – Klassisch wie GB Studio & Korrekturen per Knopf
- Game Boy (klassisch): Die Prüfung rechnet jetzt wie GB Studio – jede Farbe wird nach ihrem Grünanteil einer der 4 Stufen zugeordnet. Leicht abweichende HEX-Codes sind kein Fehler mehr, sondern ein grüner Hinweis mit „wird in GB Studio zu …“. Rot nur noch, wenn eine Farbe genau an einer Grenze liegt oder zwei deutlich verschiedene Farben im Spiel gleich werden
- Kacheln werden auch im klassischen Modus wie GB Studio gezählt (nach Farbstufe)
- Korrekturen direkt im Prüf-Fenster: „Angleichen“ (klassisch, setzt die genauen 4 Farben), „Übernehmen“ bei geprüften Tausch-Tipps (Game Boy Color), „Wie GB Studio übernehmen“ für überzählige Pixel und Grenzfälle. Alles mit Strg+Z rückgängig

## 1.5.10 – Neues Prüf-Fenster
- Das Fenster „Paletten prüfen“ ist neu gestaltet: oben groß das Ergebnis (grün „Passt in GB Studio“ oder rot), darunter zwei Kacheln für Paletten und Kacheln mit Balken
- Paletten als Liste mit Nutzungsbalken, die betroffene Palette rot umrandet mit „In GB Studio: Farbe → Farbe“
- Probleme (rot) und geprüfte Tipps (grün) getrennt und kürzer formuliert, die Erklärung steckt eingeklappt unter „So prüft Pixel Bro“
- Palette 8 (Text/UI) in einer Reihe mit Farbpunkt im Feld, Zurücksetzen als kleiner Knopf
- Game Boy (klassisch) im selben Stil: erlaubte und fremde Farben als Chips mit HEX bzw. Pixelzahl

## 1.5.9 – Eigene Palette 8 (Text/UI)
- Game Boy Color: Im Prüf-Fenster lässt sich die Palette 8 (Text/UI) der Szene eintragen – so, wie GB Studio die HEX-Werte anzeigt. Die Prüfung sucht damit genau wie GB Studio aus, welche Palette bei 8 Paletten ersetzt wird
- Neben der betroffenen Palette steht jetzt jede Farbe mit ihrer Farbe in GB Studio (z. B. Blau → Grau). Sind alle fast gleich, gilt das Bild als passend
- Tausch-Tipp: Pixel Bro rechnet jeden Vorschlag vorher wie GB Studio durch und zeigt nur Tausche, mit denen 7 Paletten reichen (mit Richtung)

## 1.5.8 – Richtige Palette rot markiert
- Game Boy Color: Bei 8 Paletten braucht GB Studio Platz 8 für Text und Menüs und ersetzt still die Palette, die der Text-Palette am ähnlichsten ist – ohne Warnung. Genau diese Palette wird jetzt rot markiert (bisher immer Palette 8, die in GB Studio aber einfach aufrückt und richtig aussieht)
- Im Prüf-Fenster steht neben der betroffenen Palette, welche Farben ihre Kacheln in GB Studio bekommen

## 1.5.7 – Kacheln zählen wie GB Studio
- Game Boy Color: „Verschiedene Kacheln“ wird jetzt genau wie in GB Studio gezählt. Gleiches Muster mit einer anderen Palette (z. B. dasselbe Auto in Rot und Blau) ist nur eine Kachel, und gespiegelte Kacheln (waagerecht, senkrecht oder beides) zählen nur einmal – wie mit „Auto Tile Flip“ in GB Studio. Das Prüf-Fenster zeigt zusätzlich die Zahl ohne Spiegeln
- Reste am Rand, die keine ganze 8×8-Kachel sind, zählen nicht mit (GB Studio schneidet sie ab)

## 1.5.6 – Prüfung rechnet wie GB Studio
- Game Boy Color: Die Paletten werden jetzt genau so aufgeteilt wie in GB Studio („Automatisch“) – gleiche Reihenfolge, gleiches Zusammenlegen, gleiche Farbkorrektur. Bisher fand Pixel Bro manchmal eine geschicktere Aufteilung mit 7 Paletten, während GB Studio 8 braucht – dann bekamen Kacheln in GB Studio falsche Farben (z. B. Teich grau statt blau), obwohl Pixel Bro „passt“ meldete
- Bei zu vielen Paletten zeigt das Prüf-Fenster fast gleiche Farben an, deren Zusammenlegen oft eine Palette spart

## 1.5.5
- „Farbe überall ersetzen“ (Doppelklick in „Benutzte Farben“) überarbeitet: HEX-Feld zum Eintippen und Einfügen (Strg+V), alle Farben aus dem Bild zum Anklicken – praktisch, um zwei ähnliche Farben zu einer zusammenzulegen und so eine Palettenfarbe zu sparen. Der Windows-Farbwähler bleibt als Knopf

## 1.5.4
- Game Boy Color: Passt eine Kachel in mehrere Paletten (z. B. nur Weiß und Dunkel), bekommt sie jetzt die Palette ihrer Nachbarn – vor allem der Nachbarn, in die ihre Farben über die Kante weiterlaufen. So zeigt z. B. der Sockel eines Hauses dieselbe Nummer wie das Haus
- Solche Kacheln haben ein „+“ hinter der Nummer (z. B. „6+“): Sie würden auch in andere Paletten passen

## 1.5.3
- Game Boy Color: Braucht ein Bild mehr als 7 Paletten, werden die überzähligen Paletten rot markiert – die mit den wenigsten Kacheln, weil sie sich am leichtesten einsparen lassen. Rot in der Übersicht oben links, im Prüf-Fenster („zu viel“) und auf ihren Kacheln im Bild

## 1.5.2
- GB-Studio-Prüfung im Bild: Unter der Anzeige oben links steht jetzt eine kleine Paletten-Übersicht – Nummer und die 4 Farben jeder Palette, in denselben Farben wie die Nummern im Bild (beim klassischen Game Boy: erlaubte und fremde Farben). Klick auf eine Farbe = Primärfarbe, Rechtsklick = Sekundärfarbe
- Die Zahl neben „Farbe & Palette“ (bei „Benutzte Farben“) ist weg – sie wirkte wie eine Palettenzahl
- Game Boy Color: Bei Kacheln mit mehr als 4 Farben werden jetzt genau die überzähligen Pixel rot markiert (die Farbe, bei der am wenigsten Pixel geändert werden müssen). Prüf-Fenster und Paletten-Übersicht zeigen, welche Farben zu viel sind

## 1.5.1
- Neuer Knopf „Einpassen“ oben rechts neben Rückgängig/Wiederholen: Bild wieder mittig und ganz sichtbar (auch Taste 0)
- Der Knopf „Exportieren“ öffnet ein Fenster mit Umschalter **PNG · Spritesheet · GIF** – Pixel Bro merkt sich das zuletzt benutzte Format. Die Einträge im Menü Datei bleiben
- Spritesheet: „Spalten“ ist automatisch mit der Anzahl der Frames vorbelegt und erscheint nur noch bei der Anordnung „Raster“
- Vorschau-Zoom: Mausrad über der Vorschau zoomt bis 32× zur Mausposition, Ziehen verschiebt den Ausschnitt, Doppelklick oder Klick auf die Zoom-Anzeige zeigt wieder das ganze Bild – so sieht man auch kleine Bewegungen in großen Bildern

## 1.5.0 – Game Boy Color / Game Boy (klassisch)
- Prüf-Dialog (Bild → GB-Studio-Paletten prüfen, Umschalt+G) mit Umschalter **Game Boy Color / Game Boy (klassisch)** – die Auswahl wird gespeichert, die Überschrift zeigt den Modus
- **Game Boy Color:** wie bisher Paletten pro 8×8-Kachel (höchstens 7 für Hintergründe, „X von 7“), dazu die Zahl der verschiedenen Kacheln (Grenze 384)
- **Game Boy (klassisch):** prüft, ob nur die 4 Farben #E0F8CF, #86C06C, #306850 und #071821 vorkommen (mit Schalter „Sprite“ zusätzlich #65FF00 als Transparenz). Fremde Farben werden gezählt und im Bild rot markiert, dazu die Zahl der verschiedenen Kacheln (Grenze 192). Grüner Haken, wenn alles passt, sonst Warnung
- Die Anzeige oben links auf der Zeichenfläche zeigt den gewählten Modus und rechnet beim Zeichnen live mit

## 1.4.1
- Pipette und Verschieben haben jetzt auch eigene lila Mauszeiger mit Rand (Pipette und Kreuzpfeil) – passend zu Stift, Hand und Text

## 1.4.0 – GB-Studio-Paletten prüfen
- **Bild → GB-Studio-Paletten prüfen** (Umschalt+G): zerlegt das Bild in 8×8-Kacheln und fasst die Farben zu möglichst wenigen Paletten mit je 4 Farben zusammen – so wie GB Studio im Farbmodus. Zeigt, wie viele der 7 freien Paletten das Bild braucht, welche 4 Farben jede Palette hat und in wie vielen Kacheln sie vorkommt
- Warnungen bei Kacheln mit mehr als 4 Farben, bei mehr als 7 Paletten und wenn das Bild nicht aus ganzen 8×8-Kacheln besteht
- „Im Bild zeigen“: jede Kachel bekommt die Nummer ihrer Palette, Problem-Kacheln werden rot. Eine kleine Anzeige oben links rechnet beim Zeichnen live mit
- „Paletten speichern“ legt die gefundenen Paletten als eigene Paletten an
- Pixelraster leicht lila – jetzt auch auf hellen Bildern gut zu sehen

## 1.3.3
- Werkzeugleiste: kleiner Abstand zwischen den Werkzeugen, damit Markierung und Hover nicht mehr aneinanderkleben – passt weiterhin ohne Scrollbalken
- Farbfelder: Der Pfeil zum Tauschen der Farben klebt nicht mehr am Farbfeld
- Mauszeiger auf der Zeichenfläche (Kreuz, Hand, Text) jetzt lila mit weißem Rand – auch auf hellen Bildern gut zu sehen

## 1.3.2
- Werkzeugleiste wieder neben der Zeichenfläche (wie vor 1.3.1), dafür kompakter: kleinere Abstände und Trennlinien – alle Werkzeuge passen ohne Scrollbalken (ab ca. 768 Pixel Bildschirmhöhe). Bei noch kleineren Fenstern scrollt die Leiste per Mausrad, ohne sichtbaren Balken

## 1.3.1
- Text: neue Auswahl **Schriftgröße** 1× bis 10× (5 bis 50 Pixel hohe Buchstaben) – passend auch für große Bilder. Der Zeichenabstand wächst mit
- Text: Nach dem Festsetzen (Enter oder Werkzeugwechsel) bleibt keine gestrichelte Umrandung mehr stehen – Stift und Pinsel malen sofort wieder überall
- Text: Rückgängig entfernt den Text komplett, ohne übrig gebliebene Umrandung
- Werkzeugleiste geht jetzt bis ganz nach unten, die Zeitleiste rückt nach rechts – die Werkzeuge haben mehr Platz und müssen nicht mehr scrollen

## 1.3.0 – Neue Werkzeuge & Englisch
- **Verlauf** (J): Linie ziehen – Übergang von Primär- zu Sekundärfarbe, wahlweise mit Dithering-Muster oder in harten Stufen (2–16). Füllt die Auswahl oder wie das Füllen-Werkzeug die Fläche unter dem Startpunkt. Umschalt rastet in 45°-Schritten ein
- **Sprühdose** (S): sprüht zufällige Pixel im Pinselbereich, Dichte einstellbar – für Gras, Rauch oder Schmutz
- **Text** (K): eingebaute 5 px hohe Pixel-Schrift mit Umlauten, Ziffern und Satzzeichen, mehrzeilig. Der Text lässt sich vor dem Festsetzen mit der Maus verschieben
- **Mittellinien**: Schalter „Mitte“ neben „Raster“ (oder Umschalt+M) zeigt eine waagerechte und eine senkrechte Linie durch die Bildmitte
- **Englisch** als zweite Sprache: Ansicht → English. Alle Menüs, Dialoge, Tooltips und Meldungen werden sofort umgestellt, Deutsch bleibt Standard

## 1.2.6
- Rechte Seitenleiste: Bei vielen Ebenen scrollt nur noch die Ebenen-Liste, nicht mehr die ganze Leiste. Die Ebenen nutzen den Platz bis ganz unten
- Deckkraft: Der Regler ist etwas kürzer, damit „100 %“ immer ins Feld passt

## 1.2.5
- Frames in der Zeitleiste: Das Vorschaubild verzerrt beim Drüberfahren nicht mehr, große Bilder werden sauber verkleinert
- Vorschau zeigt jetzt auch große Bilder (z. B. 160 × 144) komplett
- Paletten-Auswahl: ohne eigene Paletten steht dort nur noch „Noch keine“

## 1.2.4
- Fehler behoben: Gelöschte eigene Paletten kamen nach einem Neustart wieder zurück (die einmalige Übernahme der alten „Eigene Palette“ lief bei jeder leeren Palettenliste erneut)

## 1.2.3
- Rechte Seitenleiste etwas breiter: Paletten-Auswahl zeigt auch „GB Studio – Hintergründe“ vollständig
- Update-Hinweis sitzt jetzt unten rechts über der Zeitleiste und verdeckt weder Zeichenfläche noch Ebenen

## 1.2.2
- Palette „GB Studio“ aufgeteilt in **„GB Studio – Sprites“** (#071821, #86C06C, #E0F8CF und **#65FF00 für Transparenz**) und **„GB Studio – Hintergründe“** (#071821, #306850, #86C06C, #E0F8CF) – genau so, wie GB Studio die Farben verlangt
- Wer bisher „GB Studio“ gewählt hatte, bekommt automatisch „GB Studio – Sprites“

## 1.2.1
- Neues App-Icon – gezeichnet von izec313 mit Pixel Bro selbst (Programm, Taskleiste, Startmenü, Installer)

## 1.2.0
- **Mehrere eigene Paletten:** bis zu 20 eigene Paletten, jede mit eigenem Namen
- Neue Knöpfe neben dem Paletten-Auswahlfeld: Neue Palette, Umbenennen, Löschen
- „Farben aus dem Bild übernehmen“ legt eine neue benannte Palette an (oder ersetzt die gewählte eigene Palette)
- Auswahlfeld mit den Gruppen „Vorlagen“ und „Eigene Paletten“
- Änderungen an einer Vorlage legen automatisch eine eigene Kopie an – die Vorlage bleibt unverändert
- Die bisherige „Eigene Palette“ wird automatisch als „Eigene Palette 1“ übernommen

## 1.1.5
- Update ohne Fehlermeldung: Hält z. B. ein Virenscanner beim Update eine Programmdatei fest, erscheint nicht mehr „Die alten Anwendungsdateien konnten nicht deinstalliert werden …: 2“ – der Installer überschreibt die Dateien einfach

## 1.1.4
- Neue Palette **„GB Studio“** mit den vier Standardfarben von GB Studio (#071821, #306850, #86C06C, #E0F8CF) – passt zu Sprites für GB-Studio-Spiele
- Die bisherige Palette „Game Boy“ (klassisches Erbsengrün) bleibt erhalten

## 1.1.3
- Automatisches Update: Der Installer startet erst ein paar Sekunden, nachdem sich Pixel Bro komplett beendet hat. Das verhindert die Meldung „Die alten Anwendungsdateien konnten nicht deinstalliert werden …: 2“
- Gilt für „Jetzt neu starten“ und für „Später“ (Installation beim Schließen)

## 1.1.2
- Versionsnummer immer sichtbar: kleines lila Schild neben „Pixel Bro“ oben links
- Menüs breiter: Einträge wie „Animiertes GIF exportieren …“ brechen nicht mehr um

## 1.1.1
- Schließen-Dialog verständlicher: „Dein Projekt ist noch nicht als Datei gespeichert“ mit den Knöpfen „Speichern …“, „Schließen“ und „Abbrechen“
- „Speichern …“ legt direkt die .pixelbro-Datei an und schließt danach
- Beim Schließen wird die Arbeit sofort gesichert, auch der letzte Strich

## 1.1.0
- **Automatische Updates:** Die installierte Version sucht beim Start nach einer neuen Version, lädt sie im Hintergrund und installiert sie nach einem Klick auf „Jetzt neu starten“ (oder beim Schließen)
- Portable EXE und ZIP zeigen einen Hinweis mit Download-Link, wenn es eine neue Version gibt
- Hilfe → „Nach Updates suchen“ und „Automatisch nach Updates suchen“ (abschaltbar)
- Hinweis: Diese Version einmal von Hand installieren – ab dann aktualisiert sich Pixel Bro selbst

## 1.0.3
- Scrollleisten an der Zeichenfläche (waagerecht und senkrecht): Beim Reinzoomen kann man das Bild verschieben, ohne rauszuzoomen
- Umschalt + Mausrad scrollt waagerecht
- Schalter in der oberen Leiste (Raster, Zwiebelhaut usw.) sind eingeschaltet jetzt komplett lila

## 1.0.2
- Neue Live-Palette **„Benutzte Farben“**: erkennt automatisch alle Farben im Sprite (alle Ebenen und Frames) und aktualisiert sich beim Zeichnen
- Tooltip zeigt, wie viele Pixel eine Farbe belegen
- Doppelklick auf eine Farbe ersetzt sie überall im Sprite
- Kleiner Darstellungsfehler in der Seitenleiste behoben

## 1.0.1
- „Über Pixel Bro“ mit Entwickler, Link zur Homepage und zum Impressum
- Hersteller und Copyright in den Dateieigenschaften der EXE

## 1.0.0
- Erste Version: Ebenen, Frames, Zwiebelhaut, Kachel-Modus, Pixel-Perfect-Stift, Spiegel-Zeichnen,
  Dithering, Zauberstab, Paletten sowie PNG-, Spritesheet- und GIF-Export
