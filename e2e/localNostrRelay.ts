import {WebSocketServer, WebSocket} from 'ws';

interface NostrEvent {
  id: string;
  kind: number;
  tags: string[][];
  created_at: number;
  content: string;
  pubkey: string;
  sig: string;
}

interface Filter {
  kinds?: number[];
  since?: number;
  '#x'?: string[];
}

export async function startLocalNostrRelay(): Promise<{
  url: string;
  close: () => Promise<void>;
}> {
  const wss = new WebSocketServer({host: '127.0.0.1', port: 0});
  const subscriptions = new Map<WebSocket, Map<string, Filter>>();
  const recentEvents: NostrEvent[] = [];

  await new Promise<void>((resolve) => wss.once('listening', resolve));
  const address = wss.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  const matchesFilter = (ev: NostrEvent, filter: Filter): boolean => {
    if (filter.kinds && !filter.kinds.includes(ev.kind)) return false;
    if (filter.since && ev.created_at < filter.since) return false;
    if (filter['#x']) {
      const topicTags = ev.tags.filter((t) => t[0] === 'x').map((t) => t[1]);
      if (!topicTags.some((t) => filter['#x']!.includes(t))) return false;
    }
    return true;
  };

  wss.on('connection', (socket) => {
    const clientSubs = new Map<string, Filter>();
    subscriptions.set(socket, clientSubs);

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as unknown[];
        if (!Array.isArray(msg)) return;
        const type = msg[0];

        if (type === 'REQ' && typeof msg[1] === 'string' && msg[2]) {
          const subId = msg[1];
          const filter = msg[2] as Filter;
          clientSubs.set(subId, filter);
          for (const ev of recentEvents) {
            if (matchesFilter(ev, filter)) {
              socket.send(JSON.stringify(['EVENT', subId, ev]));
            }
          }
          socket.send(JSON.stringify(['EOSE', subId]));
        } else if (type === 'CLOSE' && typeof msg[1] === 'string') {
          clientSubs.delete(msg[1]);
        } else if (type === 'EVENT' && msg[1] && typeof msg[1] === 'object') {
          const ev = msg[1] as NostrEvent;
          recentEvents.push(ev);
          if (recentEvents.length > 500) recentEvents.shift();
          socket.send(JSON.stringify(['OK', ev.id, true, '']));

          for (const [peerSocket, peerSubs] of subscriptions.entries()) {
            if (peerSocket.readyState !== WebSocket.OPEN) continue;
            for (const [subId, filter] of peerSubs.entries()) {
              if (matchesFilter(ev, filter)) {
                peerSocket.send(JSON.stringify(['EVENT', subId, ev]));
              }
            }
          }
        }
      } catch {
        // ignore malformed frames
      }
    });

    socket.on('close', () => {
      subscriptions.delete(socket);
    });
  });

  return {
    url: `ws://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve) => {
        for (const client of wss.clients) {
          client.terminate();
        }
        wss.close(() => resolve());
      }),
  };
}
