import dgram from 'node:dgram';

const STUN_BINDING_REQUEST = 0x0001;
const STUN_BINDING_RESPONSE = 0x0101;
const STUN_MAGIC_COOKIE = 0x2112a442;
const ATTR_XOR_MAPPED_ADDRESS = 0x0020;

export async function startLocalStunServer(): Promise<{
  url: string;
  close: () => Promise<void>;
}> {
  const socket = dgram.createSocket('udp4');
  await new Promise<void>((resolve) => socket.bind(0, '127.0.0.1', resolve));
  const address = socket.address();
  const port = typeof address === 'object' ? address.port : 0;

  socket.on('message', (msg, rinfo) => {
    if (msg.length < 20) return;
    const msgType = msg.readUInt16BE(0);
    const cookie = msg.readUInt32BE(4);
    if (msgType !== STUN_BINDING_REQUEST || cookie !== STUN_MAGIC_COOKIE) return;

    const txId = msg.subarray(8, 20);
    const resp = Buffer.alloc(32);
    resp.writeUInt16BE(STUN_BINDING_RESPONSE, 0);
    resp.writeUInt16BE(12, 2);
    resp.writeUInt32BE(STUN_MAGIC_COOKIE, 4);
    txId.copy(resp, 8);

    // XOR-MAPPED-ADDRESS (IPv4)
    resp.writeUInt16BE(ATTR_XOR_MAPPED_ADDRESS, 20);
    resp.writeUInt16BE(8, 22);
    resp.writeUInt8(0, 24);
    resp.writeUInt8(0x01, 25);
    resp.writeUInt16BE(rinfo.port ^ (STUN_MAGIC_COOKIE >>> 16), 26);

    const octets = rinfo.address.split('.').map(Number);
    const ipInt =
      (((octets[0] ?? 127) << 24) |
        ((octets[1] ?? 0) << 16) |
        ((octets[2] ?? 0) << 8) |
        (octets[3] ?? 1)) >>>
      0;
    resp.writeUInt32BE((ipInt ^ STUN_MAGIC_COOKIE) >>> 0, 28);

    socket.send(resp, rinfo.port, rinfo.address);
  });

  return {
    url: `stun:127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve) => {
        socket.close(() => resolve());
      }),
  };
}
