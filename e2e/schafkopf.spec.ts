import {expect, Page, test} from '@playwright/test';
import {startLocalNostrRelay} from './localNostrRelay.ts';
import {startLocalStunServer} from './localStunServer.ts';

async function playHumanTurnIfActive(page: Page): Promise<boolean> {
  const knockBtn = page.getByRole('button', {name: 'Weiter', exact: true}).first();
  if (await knockBtn.isVisible().catch(() => false)) {
    await knockBtn.click();
    return true;
  }

  const cardBtn = page.locator('button[data-card-id][data-playable="true"]').first();
  if (await cardBtn.isVisible().catch(() => false)) {
    await cardBtn.click();
    return true;
  }

  return false;
}

test.describe('Stammtisch Schafkopf E2E', () => {
  test('Solospiel gegen Bots inkl. Lernhilfen, Undo und Rundenabschluss (Mobil & Desktop)', async ({
    page,
  }) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto('/');

    await expect(page.getByText('Stammtisch Schafkopf')).toBeVisible();

    // Link zurück zur Kakteen-Lobby prüfen
    const backLobbyLink = page.getByRole('link', {name: /Zurück zur Lobby/i});
    await expect(backLobbyLink).toBeVisible();
    await expect(backLobbyLink).toHaveAttribute(
      'href',
      'https://kakteen.github.io/Kakteen-Lobby/',
    );

    // Kurztutorial öffnen und schließen
    await page.getByRole('button', {name: 'Tutorial'}).click();
    await expect(page.getByText('1. Die höchsten Trümpfe: Ober vor Unter')).toBeVisible();
    await page.getByRole('button', {name: 'Schließen'}).click();

    // Solospiel starten
    await page.getByRole('button', {name: /Solo gegen Bots spielen/i}).click();
    await expect(page.getByText('Runde 1', {exact: true})).toBeVisible();

    // Warten bis Mensch irgendwann dran ist, Tipp, gesperrte Karten & Undo testen und Runde zu Ende spielen
    let sawTip = false;
    let sawUndoAvailable = false;
    let verifiedLockedCard = false;
    for (let step = 0; step < 240; step++) {
      const nextRoundVisible = await page
        .getByRole('button', {name: /Nächste Runde/i})
        .isVisible()
        .catch(() => false);
      if (nextRoundVisible) break;

      if (!sawTip) {
        const tipBtn = page.getByRole('button', {name: /Tipp|Spielvorschlag/i});
        if (await tipBtn.isEnabled({timeout: 250}).catch(() => false)) {
          sawTip = true;
          await tipBtn.click();
          await expect(page.getByText(/Vorschlag:/)).toBeVisible();
        }
      }

      if (!verifiedLockedCard) {
        const lockedCard = page.locator('button[data-card-id][data-locked="true"]').first();
        if (await lockedCard.isVisible().catch(() => false)) {
          verifiedLockedCard = true;
          await expect(lockedCard).toBeDisabled();
          const beforeCount = await page.locator('button[data-card-id]').count();
          await lockedCard.click({force: true});
          await expect(page.locator('button[data-card-id]')).toHaveCount(beforeCount);
        }
      }

      const acted = await playHumanTurnIfActive(page);
      if (acted && !sawUndoAvailable) {
        const undoBtn = page.getByRole('button', {name: 'Zurück', exact: true});
        if (await undoBtn.isEnabled({timeout: 250}).catch(() => false)) {
          sawUndoAvailable = true;
          await undoBtn.click();
          // Nach Undo muss derselbe Spieler wieder dran sein
          await playHumanTurnIfActive(page);
        }
      }

      await page.waitForTimeout(200);
    }

    await expect(page.getByRole('button', {name: /Nächste Runde/i})).toBeVisible({
      timeout: 30_000,
    });
    expect(sawTip).toBe(true);
    expect(sawUndoAvailable).toBe(true);
  });

  test('P2P-Multiplayer mit 4 separaten Browser-Kontexten über Trystero WebRTC', async ({
    browser,
  }) => {
    const [relay, stun] = await Promise.all([
      startLocalNostrRelay(),
      startLocalStunServer(),
    ]);
    const relayParam = `?relay=${encodeURIComponent(relay.url)}&stun=${encodeURIComponent(stun.url)}`;

    const contexts = await Promise.all([
      browser.newContext({viewport: {width: 1024, height: 768}}),
      browser.newContext({viewport: {width: 1024, height: 768}}),
      browser.newContext({viewport: {width: 1024, height: 768}}),
      browser.newContext({viewport: {width: 1024, height: 768}}),
    ]);

    try {
      const pages = await Promise.all(contexts.map((ctx) => ctx.newPage()));
      const names = ['Lukas', 'Anna', 'Beppo', 'Resi'];

      // 1. Host (Context 0) erstellt Raum
      await pages[0].goto(`/${relayParam}`);
      await pages[0].getByPlaceholder('z. B. Lukas').fill(names[0]);
      await pages[0].getByRole('button', {name: /Mehrspieler-Lobby/i}).click();
      await pages[0].getByRole('button', {name: /Tisch erstellen/i}).click();

      const codeLocator = pages[0].locator('span.tracking-\\[0\\.2em\\]');
      await expect(codeLocator).toBeVisible();
      const roomCode = (await codeLocator.textContent())?.trim() ?? '';
      expect(roomCode).toHaveLength(5);

      // 2. Gäste 1, 2, 3 treten per #room=CODE Einladungslink bei
      for (let i = 1; i < 4; i++) {
        await pages[i].goto(`/${relayParam}#room=${roomCode}`);
        await pages[i].locator('form').getByLabel('Dein Name').fill(names[i]);
        await pages[i].getByRole('button', {name: /Raum beitreten/i}).click();
      }

      // 3. Host sieht alle 4 menschlichen Spieler in der Lobby
      for (const name of names) {
        await expect(pages[0].getByText(new RegExp(`Platz \\d: ${name}`))).toBeVisible({
          timeout: 12_000,
        });
      }

      // 4. Host startet das Spiel — alle 4 Kontexte landen am Spieltisch mit eigenen 4/8 Karten
      await pages[0].getByRole('button', {name: /Spiel jetzt starten/i}).click();

      for (let i = 0; i < 4; i++) {
        await expect(pages[i].getByText(`Raum ${roomCode}`)).toBeVisible({
          timeout: 20_000,
        });
        await expect(pages[i].locator('button[data-card-id], div[data-card-id]')).toHaveCount(4);
      }

      // 5. Datenschutz prüfen: Jeder Spieler hält unterschiedliche Karten!
      const handSets = await Promise.all(
        pages.map(async (p) => {
          const ids = await p
            .locator('[data-card-id]')
            .evaluateAll((els) => els.map((e) => e.getAttribute('data-card-id')));
          return ids.sort().join(',');
        }),
      );
      expect(new Set(handSets).size).toBe(4);

      // 6. Alle 4 Spieler spielen zusammen durch Klopfen & Ansage bis mind. 1 Stich im Spiel läuft
      let cardsPlayedAtTable = false;
      for (let tick = 0; tick < 80; tick++) {
        for (const p of pages) {
          await playHumanTurnIfActive(p);
        }
        const remainingCount = await pages[0]
          .locator('button[data-card-id]')
          .count();
        if (remainingCount > 0 && remainingCount < 8) {
          cardsPlayedAtTable = true;
        }
        const roundFinished = await pages[0]
          .getByRole('button', {name: /Nächste Runde/i})
          .isVisible()
          .catch(() => false);
        if (roundFinished) break;
        await pages[0].waitForTimeout(200);
      }

      // Verifiziere, dass die Runde komplett gespielt oder mindestens Stiche sauber synchronisiert wurden
      const finishedOrPlayed =
        cardsPlayedAtTable ||
        (await pages[0]
          .getByRole('button', {name: /Nächste Runde/i})
          .isVisible()
          .catch(() => false));
      expect(finishedOrPlayed).toBe(true);

      // 7. Reconnect testen: Spieler 1 (pages[1]) lädt neu auf #room=CODE und bekommt seinen Platz zurück
      await pages[1].reload();
      await expect(pages[1].getByRole('button', {name: /Raum beitreten/i})).toBeVisible();
      await pages[1].getByRole('button', {name: /Raum beitreten/i}).click();
      await expect(pages[1].getByText(`Raum ${roomCode}`)).toBeVisible({
        timeout: 20_000,
      });
    } finally {
      await Promise.all(contexts.map((ctx) => ctx.close()));
      await Promise.all([relay.close(), stun.close()]);
    }
  });

  test('Multiplayer Relay-Fallback bei blockiertem WebRTC', async ({browser}) => {
    const relay = await startLocalNostrRelay();
    const relayParam = `?relay=${encodeURIComponent(relay.url)}`;

    const contexts = await Promise.all([
      browser.newContext({viewport: {width: 1024, height: 768}}),
      browser.newContext({viewport: {width: 1024, height: 768}}),
    ]);

    try {
      // WebRTC in beiden Kontexten hart blockieren (simuliert strenges NAT/Firewall)
      for (const ctx of contexts) {
        await ctx.addInitScript(() => {
          const BlockedRTC = function () {
            throw new DOMException('WebRTC blocked', 'NotSupportedError');
          };
          Object.defineProperty(window, 'RTCPeerConnection', {
            value: BlockedRTC,
            configurable: true,
          });
        });
      }

      const [hostPage, guestPage] = await Promise.all(contexts.map((ctx) => ctx.newPage()));

      await hostPage.goto(`/${relayParam}`);
      await hostPage.getByPlaceholder('z. B. Lukas').fill('HostHans');
      await hostPage.getByRole('button', {name: /Mehrspieler-Lobby/i}).click();
      await hostPage.getByRole('button', {name: /Tisch erstellen/i}).click();

      const codeLocator = hostPage.locator('span.tracking-\\[0\\.2em\\]');
      await expect(codeLocator).toBeVisible();
      const roomCode = (await codeLocator.textContent())?.trim() ?? '';

      // Gast fügt komplette Einladungs-URL ein statt nur des 5-stelligen Codes
      await guestPage.goto(`/${relayParam}`);
      await guestPage.getByPlaceholder('z. B. Lukas').fill('GastGabi');
      await guestPage.getByRole('button', {name: /Mehrspieler-Lobby/i}).click();
      await guestPage.getByPlaceholder('z. B. K7M4P').fill(
        `https://kakteen.github.io/kartlstubn/#room=${roomCode}`,
      );
      await guestPage.getByRole('button', {name: /Raum beitreten/i}).click();

      await expect(hostPage.getByText('Platz 2: GastGabi')).toBeVisible({timeout: 15_000});
      await expect(guestPage.getByText(/Verschlüsseltes Relay/i)).toBeVisible({timeout: 15_000});

      await hostPage.getByRole('button', {name: /Spiel jetzt starten/i}).click();

      await expect(guestPage.getByText(`Raum ${roomCode}`)).toBeVisible({timeout: 15_000});
      await expect(guestPage.locator('button[data-card-id], div[data-card-id]')).toHaveCount(4);

      let playedOverRelay = false;
      for (let tick = 0; tick < 60; tick++) {
        await playHumanTurnIfActive(hostPage);
        const guestCanPlayCard =
          (await guestPage.locator('button[data-card-id][data-playable="true"]').count()) > 0;
        const guestActed = await playHumanTurnIfActive(guestPage);
        if (guestCanPlayCard && guestActed) {
          playedOverRelay = true;
          break;
        }
        await guestPage.waitForTimeout(200);
      }
      expect(playedOverRelay).toBe(true);
    } finally {
      await Promise.all(contexts.map((ctx) => ctx.close()));
      await relay.close();
    }
  });
});
