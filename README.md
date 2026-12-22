# Tastenfunken

Macht Klavierspiel sichtbar: Die Webapp empfängt die Anschläge über MIDI und
zeichnet sie live. Entwickelt für das adsilent 2, funktioniert aber mit jedem
Klavier, das MIDI über USB sendet.

## Starten

```sh
pnpm install
pnpm dev          # Entwicklung
pnpm test         # Tests
pnpm build        # Typprüfung und Build nach dist/
```

## Veröffentlichen

Jeder Push auf `main` testet, baut und veröffentlicht die App über GitHub Pages
(`.github/workflows/pages.yml`). Dafür muss im Repo unter „Settings“, „Pages“ als
Quelle „GitHub Actions“ gewählt sein.

## Klavier verbinden

USB-Kabel anstecken, Klavier einschalten, auf „Klavier verbinden“ klicken und
den Zugriff erlauben. Beim nächsten Mal verbindet sich die App von selbst.

Wahlweise geht es mit „Über Bluetooth verbinden“ ohne Kabel, zum Beispiel mit Chrome
auf Android. Beim Wechsel zwischen Visualisierung und Spielen bleibt es verbunden, nach
dem Schließen oder Neuladen der Seite muss man es wieder auswählen. Es darf
nicht in den Bluetooth-Einstellungen gekoppelt sein, das blockiert die Verbindung. Ist
Bluetooth am adsilent 2 ausgeschaltet, TON und PLAY beim Einschalten gedrückt halten.

- **Computer:** Chrome, Edge oder Firefox
- **Android:** Chrome, Handy mit USB-Host-Funktion (OTG)
- **iPhone/iPad:** nicht möglich, Safari unterstützt kein Web MIDI

Web MIDI braucht HTTPS oder `localhost`. `http://192.168.…` funktioniert am
Handy daher nicht.

## Bedienung

- Visualisierung oben wählen, mit den Pfeiltasten durchblättern oder die ersten zehn mit den Zifferntasten 1 bis 9 und 0 direkt aufrufen, voreingestellt ist das Notenband
- Farben über den bunten Kreis in der Bedienleiste wählen
- Ohne Klavier: Buchstaben A bis L (mit Umschalttaste lauter) oder die gezeichneten Tasten
- Die Bedienleiste verschwindet beim Spielen und kommt bei Mausbewegung oder Tippen zurück

## Ton

Das verbundene Klavier klingt selbst, die App bleibt dabei stumm. Für Demo,
Wiedergabe und das Spiel ohne Klavier berechnet sie einen einfachen Klavierklang.

## Aufnahmen

Der rote Punkt startet und beendet die Aufnahme. Sie hält Anschläge und Pedal
fest, keinen Ton. Gespeichert wird im `localStorage` des Browsers. Wer die
Websitedaten löscht, löscht auch die Aufnahmen.

## Tastenhüpfer

Jump and Run auf einer eigenen Seite (`huepfer.html`), in der Bedienleiste unter
„Spiele“. Je höher der Ton, desto höher der Sprung. Halten lässt die Figur schweben,
ein neuer Ton springt auch in der Luft weiter.

- **Freier Lauf:** Es zählt nur tief, mittel oder hoch. Läuft es gut, wird er schneller.
- **Lieder:** Die Münzen ergeben die Melodie, gespielt werden darf in jeder Oktave.

Über der Bahn läuft eine Notenzeile mit, jede Note steht genau über ihrer Münze. Sie lässt
sich wie die Tastenhilfe im Menü abschalten.

Bei den Liedern steht an jeder Münze der Finger der rechten Hand, 1 ist der Daumen, 5 der
kleine Finger. Auf breiten Bildschirmen zeigt neben der Klaviatur eine Hand, welcher dran
ist. Den Fingersatz gibt es auch im Klangwunder.

Sterne und Rekorde liegen im `localStorage`, die Farben kommen aus der Visualisierung.
Neue Lieder stehen in `src/game/levels.ts`, die Spielregeln in `src/game/run.ts`.

## Klangwunder

Akkorde lernen, ebenfalls unter „Spiele“ (`klangwunder.html`). Samen schweben in einen
nächtlichen Garten. Wer den angezeigten Ton oder Akkord spielt, bringt sie zum Blühen:
Dur als offene Blüten, Moll als leuchtende Glocken. Mit jeder Blüte wird es heller.

- **Drei Stufen:** einzelne Töne, zwei Töne, Dreiklänge (C, F, G, a, d, e)
- Oktave und Umkehrung sind frei, Töne dürfen auch kurz nacheinander kommen
- Kräftiger Anschlag ergibt größere Blüten, wer mehr Zeit braucht, bekommt sie

Akkorde und Stufen stehen in `src/wonder/chords.ts`, die Spielregeln in
`src/wonder/garden.ts`. Menü, Klavierverbindung und Klaviatur teilen sich beide Spiele
in `src/game/shell.ts` und `src/game/keyboard.ts`.

## Neue Visualisierung

In `src/visuals/` eine Klasse anlegen, die `Visual` aus `visual.ts` umsetzt, und
sie in `src/visuals/index.ts` eintragen. `frame.voices` enthält alle klingenden
Töne mit Anschlagstärke, Lautstärke und Zeiten. `frame.palette` ist die
gewählte Farbwelt, neue kommen in `src/color.ts` dazu. Bei Partikeln `frame.detail`
berücksichtigen, der Wert sinkt auf langsamen Geräten.
