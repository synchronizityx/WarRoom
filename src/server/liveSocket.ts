import crypto from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

export function isWebSocketUpgrade(req: IncomingMessage) {
  return String(req.headers.upgrade || "").toLowerCase() === "websocket" && Boolean(req.headers["sec-websocket-key"]);
}

export function acceptWebSocket(req: IncomingMessage, socket: Duplex) {
  const key = String(req.headers["sec-websocket-key"] || "");
  const accept = crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
      "Upgrade: websocket\r\n" +
      "Connection: Upgrade\r\n" +
      `Sec-WebSocket-Accept: ${accept}\r\n` +
      "\r\n",
  );
}

export function encodeWsText(text: string) {
  const payload = Buffer.from(text, "utf8");
  const len = payload.length;
  if (len < 126) return Buffer.concat([Buffer.from([0x81, len]), payload]);
  if (len < 65536) {
    const header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
    return Buffer.concat([header, payload]);
  }
  const header = Buffer.alloc(10);
  header[0] = 0x81;
  header[1] = 127;
  header.writeBigUInt64BE(BigInt(len), 2);
  return Buffer.concat([header, payload]);
}

function encodeWsFrame(opcode: number, payload: Buffer) {
  const len = payload.length;
  if (len < 126) return Buffer.concat([Buffer.from([0x80 | opcode, len]), payload]);
  const header = Buffer.alloc(4);
  header[0] = 0x80 | opcode;
  header[1] = 126;
  header.writeUInt16BE(len, 2);
  return Buffer.concat([header, payload]);
}

export function sendWsText(socket: Duplex, text: string) {
  socket.write(encodeWsText(text));
}

export function attachWs(
  socket: Duplex,
  onText: (text: string) => void,
  onClose: () => void,
) {
  let buf = Buffer.alloc(0);
  let closed = false;
  const finish = () => {
    if (closed) return;
    closed = true;
    onClose();
  };
  socket.on("data", (chunk) => {
    buf = Buffer.concat([buf, Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }
      const maskBytes = masked ? 4 : 0;
      if (buf.length < offset + maskBytes + len) return;
      let payload = buf.subarray(offset + maskBytes, offset + maskBytes + len);
      if (masked) {
        const mask = buf.subarray(offset, offset + 4);
        const decoded = Buffer.alloc(len);
        for (let i = 0; i < len; i++) decoded[i] = payload[i] ^ mask[i % 4];
        payload = decoded;
      }
      buf = buf.subarray(offset + maskBytes + len);
      if (opcode === 0x8) {
        try { socket.end(encodeWsFrame(0x8, payload.subarray(0, 2))); } catch { /* already closed */ }
        finish();
        return;
      }
      if (opcode === 0x9) {
        try { socket.write(encodeWsFrame(0xa, payload)); } catch { /* already closed */ }
        continue;
      }
      if (opcode === 0x1) onText(payload.toString("utf8"));
    }
  });
  socket.on("close", finish);
  socket.on("error", finish);
}
