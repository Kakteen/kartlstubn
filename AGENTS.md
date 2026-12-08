# AGENTS.md — Stammtisch Schafkopf

## Architektur

- `src/engine/` — Reine, deterministische TypeScript-Regel-Engine ohne Browser- oder UI-Abhängigkeiten:
  - `types.ts`: Karten, Farben (`eichel`, `gras`, `herz`, `schellen`), Ränge (`7`–`sau`), Spielarten (`sauspiel`, `wenz`, `geier`, `farbsolo`, `ramsch`, `sie`), Lobby-Optionen, Zustandstypen, Aktionen, Abrechnungsergebnisse.
  - `deck.ts`: 32-Karten-Deck, Augenwerte (Sau 11, Zehner 10, König 4, Ober 3, Unter 2, 9/8/7 = 0; gesamt 120), Mischfunktion, Kartenvergleich, Trumpf- und Farbsortierung.
  - `rules.ts`: Erlaubte Ansagen, Ansagerangfolge, erlaubte Karten pro Zug inkl. **Ruf-Sau-Sonderregeln** (Zugabepflicht, Schmierverbot, Davonlaufen ab 4 Nicht-Trumpf-Karten der Ruffarbe), Stichauswertung, **Sie**-Sofortgewinn.
  - `scoring.ts`: Augenauswertung (61 für Spieler, bzw. >60; Ramsch: niedrigste Punktzahl gewinnt bzw. Jungfrau/Durchmarsch), Schneider (<31 / >=90), Schwarz (0 Stiche), Laufende (ab 3 bei Sauspiel/Farbsolo/Geier, ab 2 bei Wenz), Klopfen, Kontra/Re, Tout, Sie, Tarifberechnung (Standard 10/50, Zuschlag 10).
  - `game.ts`: Zustandsautomat (`dealing` -> `knocking` -> `bidding` -> `kontra` -> `playing` -> `finished`), Reduzierer / autoritative Aktionsvalidierung (`applyAction`), Projektion auf Spieleransicht (`toPlayerView` — versteckt fremde Handkarten für Clients).
  - `bot.ts`: Drei Schwierigkeitsstufen (`leicht`, `mittel`, `schwer`), arbeiten ausschließlich mit der sichtbaren `PlayerView` (perfekte Informationsdisziplin), liefern auch Lernhilfen-Empfehlungen (Spielvorschlag, Zugvorschlag).
- `src/net/` — P2P-Multiplayer über `trystero` (v0.27+, Nostr-Relays, WebRTC DataChannels):
  - Host-autoritativer Spielleiter, nur der Host mischt, validiert Züge und verwaltet den vollständigen `GameState`.
  - Clients erhalten ausschließlich ihre `PlayerView` (eigene Hand + öffentliche Tischinfos).
  - Persistente `playerId` in `localStorage` für Reconnect; Bot-Übernahme bei Verbindungsabbruch; lokale Zustandssicherung beim Host (`localStorage`); konfigurierbare TURN-Server; Schnellnachrichten.
- `src/store/` — Zustand-Stores (`useGameStore.ts`) für Solo- und Multiplayer-Sitzungen, Spielverlauf, Punktestand, Undo im Solomodus, Einstellungen.
- `src/components/` — Mobile-first Wirtshaustisch-UI:
  - `cards/`: Selbst erstellte bayerische SVG-Karten (Eichel, Gras, Herz, Schellen mit klassischer deutscher Blatt-Optik, Eicheln, Laub, Herz, Schellen, Hofkarten-Motiven).
  - `table/`: Spieltisch, Gegnerzonen, Stichbereich, Handfächer mit Touch-Zielgröße und Ausgrauen ungültiger Karten, Ansage- und Abrechnungsdialoge, Letzter Stich, Spielverlauf.
  - `lobby/`: Solo-Setup, Multiplayer-Lobby (5-stelliger Raumcode, `#room=CODE`, QR-Code, TURN-Konfiguration), Regel- und Tarif-Optionen.
  - `help/`: Regelseite und interaktives Kurztutorial.
- `src/audio/` — Synthetisierte Web-Audio-API-Klänge (Kartenlegen, Stich einziehen, Klopfen, Ansage), global abschaltbar.

## Befehle

- `npm run dev` — Lokaler Entwicklungsserver auf Port 3000
- `npm run lint` — TypeScript-Typprüfung (`tsc --noEmit`)
- `npm test` — Unit-Tests der Engine und Bots via Vitest
- `npm run test:e2e` — Playwright E2E-Tests (inkl. 4-Spieler-Multiplayer-Kontexte)
- `npm run build` — Produktions-Build inkl. PWA-Service-Worker (`vite build`)

## Code-Richtlinien

- TypeScript mit `strict: true`, keine impliziten `any`.
- Engine-Module in `src/engine/` dürfen **keine** DOM-, React-, Store- oder Netzwerk-Imports enthalten.
- Styling ausschließlich mit Tailwind CSS v4 (`@import "tailwindcss";`) und Motion-Animationen (`transform`, `opacity`).
- Alle Texte in der Benutzeroberfläche auf Deutsch.
- Jede Phase wird erst abgeschlossen, wenn `npm run lint`, `npm test` und `npm run build` grün sind, und anschließend sauber per Git committed.

## Regelwerk-Zusammenfassung (Kurzes Blatt, 32 Karten)

- **Farben**: Eichel > Gras > Herz > Schellen.
- **Werte**: Sau (11), Zehner (10), König (4), Ober (3), Unter (2), Neuner/Achter/Siebener (0). Gesamt: 120 Augen.
- **Trumpfreihenfolge**:
  - *Sauspiel / Farbsolo*: alle 4 Ober (Eichel, Gras, Herz, Schellen), alle 4 Unter (Eichel, Gras, Herz, Schellen), dann Trumpffarbe (Sau, 10, K, 9, 8, 7).
  - *Wenz*: nur alle 4 Unter (Eichel, Gras, Herz, Schellen); alle 4 Farben gleichberechtigt (A, 10, K, O, 9, 8, 7).
  - *Geier* (optional): nur alle 4 Ober (Eichel, Gras, Herz, Schellen); alle 4 Farben (A, 10, K, U, 9, 8, 7).
- **Rufen (Sauspiel)**:
  - Gerufen werden darf Eichel-, Gras- oder Schellen-Sau (nie Herz, da Herz Trumpf ist).
  - Voraussetzung: Mindestens eine Nicht-Trumpf-Karte der Ruffarbe auf der Hand, und die gerufene Sau selbst darf **nicht** auf der Hand sein.
  - **Zugabepflicht**: Wird die Ruffarbe angespielt, muss der Partner die gerufene Sau zugeben (außer er darf davonlaufen oder die Sau wurde bereits durch Davonlaufen entschärft — nach einmaligem Davonlaufen bleibt sie normale Farbkarte).
  - **Schmierverbot (Halten der Ruf-Sau)**: Der Besitzer der Ruf-Sau darf die Ruf-Sau nicht abwerfen/schmieren, wenn eine andere Farbe oder Trumpf angespielt wurde (es sei denn, sie ist die letzte verbliebene Karte der Ruffarbe und er muss nicht bedienen — halt: genau genommen darf man sie nicht abwerfen, wenn man abwerfen darf, solange sie noch nicht gesucht wurde und noch weitere Karten existieren; einzig wenn man sie als letzte Karte auf der Hand hat oder die Ruffarbe selbst angespielt wird oder man davonläuft). Präzise bayerische Turnierregel:
    1. Wird die Ruffarbe erstmals angespielt, muss der Ruf-Sau-Besitzer die Sau zugeben (sofern er nicht mindestens 4 Karten dieser Farbe hat und bereits davongelaufen ist).
    2. Solange die Ruffarbe noch nicht gesucht wurde, darf der Ruf-Sau-Besitzer die Ruf-Sau nicht abwerfen (Schmierverbot), außer sie ist seine einzige/letzte Karte auf der Hand oder er ist bereits davongelaufen!
    3. **Davonlaufen**: Hat der Ruf-Sau-Besitzer 4 oder mehr Nicht-Trumpf-Karten der Ruffarbe auf der Hand (im kurzen Blatt max. 5 möglich, praktisch 4), darf er eine andere Karte der Ruffarbe ausspielen ("davonlaufen"). Danach entfällt Zugabe- und Schmierzwang für die Ruf-Sau. (Auch beim Anspielen der Ruffarbe durch einen anderen Spieler mit >=4 Karten darf er statt der Sau eine andere Karte dieser Farbe zugeben, wenn nicht gesucht? Nein: Beim Anspielen durch andere muss die Sau fallen, wenn man nicht schon vorher davongelaufen ist — bzw. wenn er selbst anspielt, darf er eine andere Karte seiner Ruffarbe ausspielen! Danach ist sie frei.)
- **Ansagerangfolge**:
  - `Sie` (alle 4 Ober + alle 4 Unter, optional) > `Solo Tout` > `Wenz Tout` > `Geier Tout` > `Farbsolo` > `Wenz` > `Geier` > `Sauspiel`.
  - Bei gleicher Spielklasse sticht die frühere Position (Vorhand vor Mittelhand vor Hinterhand vor Geber).
  - Wenn alle 4 passen: **Ramsch** (wenn aktiviert) oder Neugeben/Zusammenwerfen.
- **Abrechnung**:
  - Spielerpartei gewinnt ab **61 Augen** (bei Tout: alle 8 Stiche nötig; bei Sie: automatischer Gewinn).
  - **Schneider**: Verliererpartei hat ≤ 30 Augen (bei Gleichstand 60:60 gewinnt die Nichtspielerpartei; ab 31 Augen der Verlierer kein Schneider).
  - **Schwarz**: Verliererpartei hat 0 Stiche gemacht (nicht nur 0 Augen!).
  - **Laufende**: Ununterbrochene Folge der höchsten Trümpfe im Besitz einer Partei (Spieler oder Nichtspieler), mind. 3 (bei Sauspiel/Farbsolo/Geier), mind. 2 (bei Wenz).
  - **Tarif**: Grundtarif Sauspiel = `sauspielTarif` (Standard 10), Solo/Wenz/Geier = `soloTarif` (Standard 50), Zuschlag je Stufe (Schneider, Schwarz, je Laufender) = `zuschlag` (Standard 10). Multiplikatoren: Klopfen (×2 je Klopfer), Kontra (×2), Re (×2), Tout (×2 auf Solo-Grundwert oder ×2 gesamt — Standard: Grundwert × 2 bzw. Gesamtwert × 2; wir verwenden ×2 für Tout und Sie = 4× Solo-Tarif).
