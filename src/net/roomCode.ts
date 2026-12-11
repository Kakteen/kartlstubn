/**
 * Room-code helpers with no heavy imports (no trystero), so the app shell
 * can use them without pulling the whole P2P stack into the initial bundle.
 */

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  const hashMatch = input.match(/room=([A-Za-z0-9]{5})/i);
  if (hashMatch) return hashMatch[1].toUpperCase();
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
}

export function buildInviteUrl(roomCode: string): string {
  if (typeof window === 'undefined') return `#room=${roomCode}`;
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#room=${roomCode}`;
}

export function parseRoomCodeFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.hash.match(/room=([A-Za-z0-9]{5})/i);
  return match ? match[1].toUpperCase() : null;
}
