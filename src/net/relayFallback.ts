import {schnorr} from '@noble/secp256k1';
import {defaultRelayUrls} from 'trystero';

export type RelayEnvelopeKind =
  | 'hello'
  | 'lobby'
  | 'state'
  | 'action'
  | 'error'
  | 'quick';

export interface RelayEnvelope {
  id: string;
  from: string;
  to?: string;
  kind: RelayEnvelopeKind;
  data: unknown;
}

interface SignedNostrEvent {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
}

const RELAY_EVENT_KIND = 27777;
const MAX_SEEN_IDS = 600;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function strHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

export function selectRelayUrls(appId: string, overrideUrls?: string[]): string[] {
  if (overrideUrls && overrideUrls.length > 0) {
    return overrideUrls;
  }
  const pool = [...defaultRelayUrls];
  let seed = strHash(appId) || 1;
  for (let i = pool.length - 1; i > 0; i--) {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    const j = (seed >>> 0) % (i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 5);
}

async function deriveRoomAesKey(appId: string, roomCode: string): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const raw = new TextEncoder().encode(`${appId}:relay-fb:${roomCode}`);
  const digest = await crypto.subtle.digest('SHA-256', raw);
  return crypto.subtle.importKey('raw', digest, {name: 'AES-GCM'}, false, [
    'encrypt',
    'decrypt',
  ]);
}

async function encryptEnvelope(
  key: CryptoKey | null,
  envelope: RelayEnvelope,
): Promise<string> {
  const json = JSON.stringify(envelope);
  if (!key || typeof crypto === 'undefined' || !crypto.subtle) {
    return `plain:${bytesToBase64(new TextEncoder().encode(json))}`;
  }
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const encoded = new TextEncoder().encode(json);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, encoded),
  );
  return `aes:${bytesToBase64(iv)}.${bytesToBase64(cipher)}`;
}

async function decryptEnvelope(
  key: CryptoKey | null,
  content: string,
): Promise<RelayEnvelope | null> {
  try {
    if (content.startsWith('plain:')) {
      const bytes = base64ToBytes(content.slice(6));
      return JSON.parse(new TextDecoder().decode(bytes)) as RelayEnvelope;
    }
    if (!content.startsWith('aes:') || !key || typeof crypto === 'undefined' || !crypto.subtle) {
      return null;
    }
    const [ivB64, cipherB64] = content.slice(4).split('.');
    if (!ivB64 || !cipherB64) return null;
    const iv = base64ToBytes(ivB64);
    const cipher = base64ToBytes(cipherB64);
    const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv}, key, cipher);
    return JSON.parse(new TextDecoder().decode(plain)) as RelayEnvelope;
  } catch {
    return null;
  }
}

export interface RelayFallbackChannel {
  send: (envelope: RelayEnvelope) => Promise<void>;
  hasOpenRelay: () => boolean;
  close: () => void;
}

export function createRelayFallbackChannel(params: {
  appId: string;
  roomCode: string;
  playerId: string;
  relayUrls?: string[];
  onEnvelope: (envelope: RelayEnvelope) => void;
  onOpen?: () => void;
  onAllFailed?: () => void;
}): RelayFallbackChannel {
  const urls = selectRelayUrls(params.appId, params.relayUrls);
  const topic = `sk-fb-${params.appId}-${params.roomCode}`;
  const {secretKey, publicKey} = schnorr.keygen();
  const pubkey = toHex(publicKey);
  const keyPromise = deriveRoomAesKey(params.appId, params.roomCode);

  const sockets = new Set<WebSocket>();
  const pendingFrames: string[] = [];
  const seenEventIds = new Set<string>();
  const subId = `sksub-${Math.random().toString(36).slice(2, 10)}`;

  let closed = false;
  let anyOpened = false;
  let failedCount = 0;

  const rememberSeen = (id: string): boolean => {
    if (seenEventIds.has(id)) return false;
    seenEventIds.add(id);
    if (seenEventIds.size > MAX_SEEN_IDS) {
      const oldest = seenEventIds.values().next().value;
      if (oldest) seenEventIds.delete(oldest);
    }
    return true;
  };

  const buildEventFrame = async (envelope: RelayEnvelope): Promise<string> => {
    const aesKey = await keyPromise;
    const content = await encryptEnvelope(aesKey, envelope);
    const created_at = Math.floor(Date.now() / 1000);
    const tags = [['x', topic]];
    const serialized = JSON.stringify([
      0,
      pubkey,
      created_at,
      RELAY_EVENT_KIND,
      tags,
      content,
    ]);
    const idBuf = new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized)),
    );
    const id = toHex(idBuf);
    const sigBytes = await schnorr.signAsync(idBuf, secretKey);
    const event: SignedNostrEvent = {
      id,
      pubkey,
      created_at,
      kind: RELAY_EVENT_KIND,
      tags,
      content,
      sig: toHex(sigBytes),
    };
    return JSON.stringify(['EVENT', event]);
  };

  const flushPending = (ws: WebSocket) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    for (const frame of pendingFrames) {
      ws.send(frame);
    }
  };

  for (const url of urls) {
    if (typeof WebSocket === 'undefined') break;
    try {
      const ws = new WebSocket(url);
      let openedThisSocket = false;
      sockets.add(ws);

      ws.addEventListener('open', () => {
        if (closed) {
          ws.close();
          return;
        }
        openedThisSocket = true;
        if (!anyOpened) {
          anyOpened = true;
          params.onOpen?.();
        }
        const since = Math.max(0, Math.floor(Date.now() / 1000) - 30);
        ws.send(
          JSON.stringify([
            'REQ',
            subId,
            {
              kinds: [RELAY_EVENT_KIND],
              since,
              '#x': [topic],
            },
          ]),
        );
        flushPending(ws);
      });

      ws.addEventListener('message', (ev) => {
        if (closed) return;
        try {
          const parsed = JSON.parse(String(ev.data)) as unknown[];
          if (!Array.isArray(parsed) || parsed[0] !== 'EVENT') return;
          const event = parsed[2] as SignedNostrEvent | undefined;
          if (!event || typeof event.content !== 'string' || !event.id) return;
          if (!rememberSeen(event.id)) return;

          void keyPromise.then(async (aesKey) => {
            if (closed) return;
            const env = await decryptEnvelope(aesKey, event.content);
            if (!env || env.from === params.playerId) return;
            if (env.to && env.to !== '*' && env.to !== params.playerId) return;
            params.onEnvelope(env);
          });
        } catch {
          // ignore malformed relay messages
        }
      });

      const handleFail = () => {
        if (closed || openedThisSocket) return;
        failedCount++;
        if (failedCount >= urls.length && !anyOpened) {
          params.onAllFailed?.();
        }
      };

      ws.addEventListener('error', handleFail);
      ws.addEventListener('close', handleFail);
    } catch {
      failedCount++;
    }
  }

  return {
    send: async (envelope) => {
      if (closed) return;
      const frame = await buildEventFrame(envelope);
      if (closed) return;

      let sentToAny = false;
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(frame);
          sentToAny = true;
        }
      }

      if (!sentToAny) {
        pendingFrames.push(frame);
        if (pendingFrames.length > 24) {
          pendingFrames.shift();
        }
      }
    },
    hasOpenRelay: () => {
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) return true;
      }
      return false;
    },
    close: () => {
      closed = true;
      pendingFrames.length = 0;
      for (const ws of sockets) {
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(['CLOSE', subId]));
          }
          ws.close();
        } catch {
          // ignore close errors
        }
      }
      sockets.clear();
    },
  };
}
