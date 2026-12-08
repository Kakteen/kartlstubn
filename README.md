# Stammtisch Schafkopf

**Stammtisch Schafkopf** ist ein rein clientseitiges Schafkopf-Kartenspiel (Kurzes bayerisches Blatt mit 32 Karten für 4 Spieler) — gestaltet für eine flüssige mobile Touch-Bedienung sowie das Spiel am Desktop.

## Funktionen

- **Kurzes bayerisches Blatt & eigene SVG-Karten**: Handgezeichnete Vektor-Spielkarten (Eichel, Gras, Herz, Schellen) inklusive traditioneller Hofkarten (Sau, König, Ober, Unter) und Rauten-Kartenrücken ohne externe Bild-Assets.
- **Vollständige Schafkopf-Regel-Engine (`src/engine/`)**:
  - **Sauspiel (Rufspiel)** mit Eichel-, Gras- oder Schellen-Sau inkl. aller Ruf-Sau-Sonderfälle: *Zugabepflicht*, *Schmierverbot* und *Davonlaufen* ab 4 Nicht-Trumpf-Karten der Ruffarbe.
  - **Wenz** (nur Unter als Trumpf, Laufende ab 2), **Farbsolo** (Ober, Unter und gewählte Farbe als Trumpf) sowie optionale Lobby-Regeln: **Ramsch**, **Klopfen**, **Kontra & Re**, **Tout**, **Sie** und **Geier**.
  - **Abrechnung** auf ein Punktekonto ohne Echtgeld mit einstellbarem Tarif (Standard: Sauspiel 10 / Solo 50 / Zuschlag 10), Schneider, Schwarz und Laufenden.
- **Solospiel & Lernhilfen**:
  - Drei faire Bot-Schwierigkeitsstufen (*Leicht*, *Mittel*, *Schwer*), die strikt nur sichtbare Tischinformationen auswerten.
  - **Spielvorschlag & Zug-Tipp**, **Zug zurücknehmen**, optionale **Augen-Anzeige**, **Letzter Stich**, **Spielverlauf** sowie integrierte **Regelseite & Kurztutorial**.
- **P2P-Multiplayer ohne Backend**:
  - Serverless WebRTC-Verbindungen über **Trystero** (Nostr-Signalisierung), Raumbeitritt per **5-stelligem Code**, `#room=CODE`-Einladungslink oder **QR-Code**.
  - **Host-autoritative Spielleitung**: Nur der Host mischt, prüft Züge und verwaltet den Zustand; jeder Mitspieler erhält ausschließlich seine eigenen Karten und öffentliche Tischinfos.
  - Automatische **Bot-Füllung** freier Plätze, **Bot-Übernahme** bei Verbindungsabbruch, dauerhafte `playerId` für **Reconnect**, lokale Host-Rundensicherung sowie konfigurierbare **TURN-Server** und **Schnellnachrichten**.
- **Offline-fähige PWA**:
  - Installierbar auf Desktop, Android und iOS (inkl. In-App-Installationshinweis und Offline-Statusanzeige).
  - Solopartien gegen Bots funktionieren komplett ohne Internetverbindung.

## Tech-Stack

- **Frontend**: React 19, TypeScript (`strict`), Vite 8, Tailwind CSS v4, Zustand, Motion
- **Multiplayer**: Trystero (WebRTC + Nostr-Signalisierung), `qrcode`
- **PWA**: `vite-plugin-pwa` (Workbox Service Worker & Web App Manifest)
- **Qualitätssicherung**: Vitest (Unit-Tests der Regel-Engine), Playwright (E2E inkl. 4-Browser-Kontext-WebRTC-Tests)

## Lokale Entwicklung & Befehle

```bash
npm install
npm run dev        # Entwicklungsserver auf http://localhost:3000
npm run lint       # TypeScript-Prüfung (tsc --noEmit)
npm test           # Engine- & Bot-Tests mit Vitest
npm run build      # Produktions-Build inkl. Service Worker nach dist/
npm run test:e2e   # Playwright E2E-Tests (benötigt vorherigen Build)
```

## GitHub Pages Deployment

Das Projekt ist vollständig statisch und enthält einen GitHub-Actions-Workflow unter `.github/workflows/deploy.yml`:

1. Aktiviere in den Repository-Einstellungen unter **Settings → Pages** als Quelle **GitHub Actions**.
2. Bei jedem Push auf `main` laufen automatisch `lint`, `test`, `test:e2e`, der Build mit passendem `VITE_BASE_PATH=/<repo-name>/` und das Deployment auf GitHub Pages.
3. Einladungslinks nutzen das Hash-Format `#room=CODE` und funktionieren damit auf jeder Unterpfad-URL zuverlässig.

### Hinweis zu TURN-Servern im Mehrspieler-Modus

In den meisten Heim- und Mobilfunknetzen verbinden sich Spieler über WebRTC direkt miteinander. Bei strengen Unternehmens-Firewalls oder symmetrischem NAT kann direkt in der **Mehrspieler-Stube → TURN-Server** eine eigene `turn:`-Adresse samt Zugangsdaten hinterlegt werden.
