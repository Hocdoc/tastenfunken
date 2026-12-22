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

- Visualisierung oben wählen oder mit den Zifferntasten 1 bis 5, voreingestellt ist das Notenband
- Ohne Klavier: Buchstaben A bis L (mit Umschalttaste lauter) oder die gezeichneten Tasten
- Die Bedienleiste verschwindet beim Spielen und kommt bei Mausbewegung oder Tippen zurück

Die App erzeugt selbst keinen Ton.

## Neue Visualisierung

In `src/visuals/` eine Klasse anlegen, die `Visual` aus `visual.ts` umsetzt, und
sie in `src/visuals/index.ts` eintragen. `frame.voices` enthält alle klingenden
Töne mit Anschlagstärke, Lautstärke und Zeiten. Die Farben kommen aus einer `Palette`
(`src/color.ts`), sie färbt auch das Licht auf den Tasten. Bei Partikeln `frame.detail`
berücksichtigen, der Wert sinkt auf langsamen Geräten.
