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

## Klavier verbinden

USB-Kabel anstecken, Klavier einschalten, auf „Klavier verbinden“ klicken und
den Zugriff erlauben. Beim nächsten Mal verbindet sich die App von selbst.

- **Computer:** Chrome, Edge oder Firefox
- **Android:** Chrome, Handy mit USB-Host-Funktion (OTG)
- **iPhone/iPad:** nicht möglich, Safari unterstützt kein Web MIDI

Web MIDI braucht HTTPS oder `localhost`. `http://192.168.…` funktioniert am
Handy daher nicht.

## Bedienung

- Visualisierung oben wählen oder mit den Zifferntasten 1 bis 6, voreingestellt ist das Notenband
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

## Neue Visualisierung

In `src/visuals/` eine Klasse anlegen, die `Visual` aus `visual.ts` umsetzt, und
sie in `src/visuals/index.ts` eintragen. `frame.voices` enthält alle klingenden
Töne mit Anschlagstärke, Lautstärke und Zeiten. `frame.palette` ist die
gewählte Farbwelt, neue kommen in `src/color.ts` dazu. Bei Partikeln `frame.detail`
berücksichtigen, der Wert sinkt auf langsamen Geräten.
