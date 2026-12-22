# Ideen

Gesammelt im Dezember 2026. Umgesetzt sind bisher die ersten Versionen
von „Tastenhüpfer“ und „Klangwunder“.

## Das adsilent 2 einbinden

Laut MIDI-Tabelle im Handbuch (S. 26) empfängt das adsilent 2:

- Noten auf allen 16 Kanälen
- Programmwechsel 0 bis 127 (Instrumente)
- Lautstärke (CC 7), Hall (CC 91) und Chorus (CC 93)

Es könnte also mit dem Spieler zusammen spielen, in einem anderen Instrument.

### Vorher am Klavier zu testen

- Klingen auf Kanal 5 bis 16 eigene Instrumente, während man normal weiterspielt?
- Ändert ein Programmwechsel auf Kanal 1 den Klang der Tastatur? Laut Handbuch
  können Daten auf Kanal 1 bis 4 den gewählten Klang ändern, die TON-Taste stellt
  ihn zurück.
- Welche Programmnummer ist welches Instrument? Das Handbuch nennt nur die Namen.

Dafür genügt eine kleine Testseite.

### Klangwelten

Klang, Hall, Farben und Visualisierung wechseln gemeinsam: Nordlicht mit Chor und
viel Hall, Saiten mit Harfe, Quintenkreis mit Kirchenorgel.

- Nutzen: Stimmung, Lust am Ausprobieren
- Aufwand: klein. Klärt nebenbei die Programmnummern.

### Echo-Spiel

Das Klavier spielt eine kurze Tonfolge, man spielt sie nach. Sie wird immer länger,
jede Stufe bringt ein neues Instrument.

- Nutzen: Gehör und Gedächtnis, auch für Kinder
- Aufwand: mittel. Wiedergabe und Tastenerkennung gibt es schon, ohne Klavier
  übernimmt der eingebaute Klang.

### Loop-Orchester

Eine Basslinie einspielen, sie läuft als Schleife weiter. Dann Streicher darüberlegen
und die Melodie dazu spielen.

- Nutzen: Improvisieren, Taktgefühl
- Aufwand: mittel bis groß, braucht sauberes Timing. Grundlage ist die Aufnahme.

### Übungspartner

Die Noten fallen von oben, die App wartet auf die richtige Taste. Die andere Hand
übernimmt das adsilent, zum Beispiel als Cello.

- Nutzen: Stücke lernen, Hände einzeln üben
- Aufwand: groß. Programme wie Synthesia können das schon gut, daher zurückgestellt.

### Reihenfolge

Testseite, Klangwelten, Echo-Spiel, später das Loop-Orchester.

## Jump & Run: „Tastenhüpfer“

Die erste Version ist fertig (siehe README). Offen sind Stampfer, Superhüpfer, die
Spielarten „Noten“ und „Eigene Lieder“ sowie weitere Welten.

Eine Figur läuft von selbst, jede Taste lässt sie springen: je höher der Ton, desto
höher der Sprung. Unterwegs sammelt sie Münzen.

### Der Kern: Die Münzen sind die Melodie

Jede Münze hängt genau in der Höhe ihres Tons. Wer alle einsammelt, hat ein Lied
gespielt, etwa „Alle meine Entchen“ oder „Für Elise“. Das Klavier liefert den Klang,
gutes Spiel belohnt sich also von selbst. Eine falsche Taste springt sichtbar zu hoch
oder zu tief, so lernt man die Abstände ohne Erklärung.

### Steuerung

| Spielweise | Wirkung |
|---|---|
| Tonhöhe | Sprunghöhe |
| Taste halten | schweben, für lange Noten und breite Gräben |
| Neuer Ton in der Luft | weiterspringen, damit auch schnelle Läufe gehen |
| Fester Anschlag | Stampfer, zerbricht Kisten |
| Akkord | Superhüpfer mit Magnet für Münzen in der Nähe |

Für den Anfang reichen Tonhöhe, Halten und Weiterspringen.

### Damit es sich gut anfühlt

- **Gleiche Sprungdauer für jede Höhe.** Sonst kommt die Figur bei hohen Tönen später
  an, und das Spiel passt nicht mehr zum Rhythmus.
- **Zeitfenster statt Pixelgenauigkeit.** Richtiger Ton, ungefähr richtiger Moment:
  Die Münze zählt. Sehr genaues Timing gibt einen Bonus.
- **Kein Game Over.** Ein Fehler kostet die Serie, nicht den Lauf. Wer oft danebenliegt,
  für den wird es langsamer.
- **Serie sichtbar belohnen.** Je länger sie wird, desto mehr Funken und Farben, bis die
  Welt leuchtet. Ein Fehler lässt sie verblassen.
- **Kurze Läufe von 30 bis 60 Sekunden** mit ein bis drei Sternen und Rekord.

### Spielarten

1. **Frei:** endloser Lauf mit zufälligen Münzen aus einer wohlklingenden Tonleiter
   (Pentatonik). Es zählt nur tief, mittel oder hoch. Für kleine Kinder und zum
   Loslegen ohne Vorkenntnisse.
2. **Lied:** Die Münzen ergeben eine Melodie. Auf Wunsch leuchtet auf der Klaviatur
   die nächste Taste.
3. **Noten:** wie „Lied“, aber die Münzen hängen als Noten in einem Notensystem und die
   Hilfe ist aus. So übt man nebenbei Notenlesen, der größte Nutzen der Idee.
4. **Eigene Lieder:** Aus einer gespeicherten Aufnahme wird ein Level. Eltern oder
   Lehrende spielen vor, das Kind hüpft nach.

### Welten

Die Figur, ein kleiner Funke, läuft über Klaviertasten und gespannte Saiten. Neue
Welten nutzen die vorhandenen Farbwelten. Mit den Klangwelten bekäme jede ihr eigenes
Instrument.

### Umsetzung

- Eigene Seite im selben Projekt, zum Beispiel `huepfer.html`, mit Link in der
  Bedienleiste. Die Visualisierung lädt dadurch nichts zusätzlich.
- Wiederverwenden: MIDI-Verbindung, Computertastatur und Finger als Eingabe,
  Klavierklang, Farbwelten, Funken, „Für Elise“ aus der Demo.
- Gezeichnet auf Canvas, ohne Spiele-Engine.
- Tonumfang wählbar, voreingestellt eine Oktave ab C4. Passt zu Kinderhänden und zur
  Computertastatur.

### Erste Version

Spielart „Frei“ und ein Lied, eine Welt, Tonhöhe, Halten und Weiterspringen, Münzen,
Serie und Rekord. Danach mit echten Spielern ausprobieren, ob Sprunggefühl und
Zeitfenster stimmen, bevor weitere Spielarten dazukommen.

## Klangwunder: Akkorde lassen einen Garten blühen

Die erste Version ist fertig (siehe README): eine Szene, sechs Akkorde, drei Stufen.

- Nutzen: Akkorde schnell greifen, Dur und Moll nebenbei unterscheiden
- Noch offen: weitere Akkorde (D, A, E, B, g), Akkorde nur nach Gehör erkennen, der
  Garten spielt eine kurze Melodie vor und man spielt sie nach (Echo-Spiel), Begleitung
  zu einem bekannten Lied, fertigen Garten als Bild speichern

## Klanggarten

Freies Spiel ohne Aufgabe: tiefe Töne pflanzen Bäume, hohe Blumen, Akkorde ganze Beete.
Am Ende hat man ein Bild seines Stücks. Kann die Pflanzen aus „Klangwunder“ nutzen.

- Nutzen: Freude am freien Spiel, auch für kleine Kinder
- Aufwand: klein bis mittel

## Duett

Zwei Leute an einem Klavier, links steuert die eine Figur, rechts die andere. Sie kommen
nur gemeinsam weiter. Passt als Zwei-Spieler-Modus in den Tastenhüpfer.

- Nutzen: gemeinsam spielen, aufeinander hören
- Aufwand: mittel
