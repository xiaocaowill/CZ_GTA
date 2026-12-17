#!/usr/bin/env node
'use strict';

// 桥境局域网联机服务器：零第三方依赖，提供静态文件 + WebSocket 房间/状态转发
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || Number(process.argv[2]) || 8787;
const MAX_PLAYERS = 8;
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function getLanUrls(port) {
  const urls = [];
  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const item of list || []) {
      if (item.family === 'IPv4' && !item.internal) urls.push(`http://${item.address}:${port}`);
    }
  }
  if (!urls.length) urls.push(`http://127.0.0.1:${port}`);
  return urls;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch (_) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  if (relative === '/') relative = '/index.html';
  const filePath = path.resolve(ROOT, '.' + relative);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const mime = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => { res.destroy(); });
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/info') {
    sendJson(res, 200, {
      name: '桥境局域网服务器',
      port: PORT,
      urls: getLanUrls(PORT),
      maxPlayers: MAX_PLAYERS,
      rooms: [...rooms.values()].map(roomSummary)
    });
    return;
  }
  serveStatic(req, res, url.pathname);
});

// ------------------------- WebSocket server (RFC 6455 subset) -------------------------
const clients = new Map();
const rooms = new Map();
let nextClientId = 0;

function encodeFrame(payload, opcode = 0x1) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload || ''), 'utf8');
  let header;
  if (data.length < 126) {
    header = Buffer.from([0x80 | opcode, data.length]);
  } else if (data.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(data.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(data.length), 2);
  }
  return Buffer.concat([header, data]);
}

function parseFrame(buffer) {
  if (buffer.length < 2) return null;
  const first = buffer[0], second = buffer[1];
  const fin = (first & 0x80) !== 0;
  const opcode = first & 0x0f;
  const masked = (second & 0x80) !== 0;
  let length = second & 0x7f;
  let offset = 2;
  if (length === 126) {
    if (buffer.length < 4) return null;
    length = buffer.readUInt16BE(2);
    offset = 4;
  } else if (length === 127) {
    if (buffer.length < 10) return null;
    const big = buffer.readBigUInt64BE(2);
    if (big > BigInt(2 * 1024 * 1024)) throw new Error('frame too large');
    length = Number(big);
    offset = 10;
  }
  if (length > 2 * 1024 * 1024) throw new Error('frame too large');
  let mask = null;
  if (masked) {
    if (buffer.length < offset + 4) return null;
    mask = buffer.subarray(offset, offset + 4);
    offset += 4;
  }
  if (buffer.length < offset + length) return null;
  const payload = Buffer.from(buffer.subarray(offset, offset + length));
  if (masked) {
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
  }
  return { fin, opcode, payload, consumed: offset + length };
}

function wsSend(socket, data) {
  if (!socket || socket.destroyed || !socket.writable) return;
  try { socket.write(encodeFrame(data)); } catch (_) {}
}

function wsSendJson(socket, obj) {
  wsSend(socket, JSON.stringify(obj));
}

function roomSummary(room) {
  const host = room.players.get(room.hostId);
  return {
    code: room.code,
    name: room.name,
    count: room.players.size,
    maxPlayers: MAX_PLAYERS,
    hostName: host ? host.name : ''
  };
}

function roomInfo(room) {
  return { code: room.code, name: room.name, hostId: room.hostId, players: [...room.players.values()].map((p) => ({ id: p.id, name: p.name })), maxPlayers: MAX_PLAYERS };
}

function broadcast(room, obj, exceptId = null) {
  for (const player of room.players.values()) {
    if (player.id === exceptId) continue;
    wsSendJson(player.socket, obj);
  }
}

function sanitizeName(name, fallback) {
  const clean = String(name == null ? '' : name).replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 20);
  return clean || fallback;
}

function leaveRoom(client) {
  const code = client.roomCode;
  if (!code) return;
  client.roomCode = null;
  const room = rooms.get(code);
  if (!room) return;
  room.players.delete(client.id);
  if (!room.players.size) {
    rooms.delete(code);
    console.log(`[房间 ${code}] 已关闭`);
    return;
  }
  if (room.hostId === client.id) room.hostId = room.players.values().next().value.id;
  broadcast(room, { type: 'room', room: roomInfo(room) });
}

function handleMessage(client, msg) {
  if (!msg || typeof msg !== 'object') return;
  const socket = client.socket;
  if (msg.type === 'list') {
    wsSendJson(socket, { type: 'rooms', rooms: [...rooms.values()].map(roomSummary) });
    return;
  }
  if (msg.type === 'create') {
    leaveRoom(client);
    const name = sanitizeName(msg.name, `玩家${client.id}`);
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code;
    do {
      code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (rooms.has(code));
    const room = { code, name: sanitizeName(msg.roomName, `${name}的房间`), hostId: client.id, players: new Map(), chatHistory: [] };
    rooms.set(code, room);
    client.name = name;
    room.players.set(client.id, { id: client.id, name, socket });
    client.roomCode = code;
    wsSendJson(socket, { type: 'joined', room: roomInfo(room), you: { id: client.id, name } });
    wsSendJson(socket, { type: 'chat-history', messages: room.chatHistory });
    broadcast(room, { type: 'room', room: roomInfo(room) });
    console.log(`[房间 ${code}] ${name} 创建了房间`);
    return;
  }
  if (msg.type === 'join') {
    const code = String(msg.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      wsSendJson(socket, { type: 'error', message: `房间 ${code || '(空)'} 不存在` });
      return;
    }
    if (room.players.has(client.id)) {
      wsSendJson(socket, { type: 'joined', room: roomInfo(room), you: { id: client.id, name: client.name } });
      return;
    }
    if (room.players.size >= MAX_PLAYERS) {
      wsSendJson(socket, { type: 'error', message: '房间人数已满' });
      return;
    }
    leaveRoom(client);
    const name = sanitizeName(msg.name, `玩家${client.id}`);
    client.name = name;
    room.players.set(client.id, { id: client.id, name, socket });
    client.roomCode = code;
    wsSendJson(socket, { type: 'joined', room: roomInfo(room), you: { id: client.id, name } });
    wsSendJson(socket, { type: 'chat-history', messages: room.chatHistory || [] });
    broadcast(room, { type: 'room', room: roomInfo(room) });
    console.log(`[房间 ${code}] ${name} 加入了房间（${room.players.size} 人）`);
    return;
  }
  if (msg.type === 'leave') {
    leaveRoom(client);
    wsSendJson(socket, { type: 'left' });
    return;
  }
  if (msg.type === 'state') {
    if (!client.roomCode || !msg.state || typeof msg.state !== 'object') return;
    const room = rooms.get(client.roomCode);
    if (!room) return;
    broadcast(room, { type: 'state', id: client.id, state: msg.state }, client.id);
    return;
  }
  if (msg.type === 'chat') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room) return;
    const text = String(msg.text == null ? '' : msg.text).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text) return;
    const entry = { id: client.id, name: client.name || '玩家', text, at: Date.now() };
    if (!room.chatHistory) room.chatHistory = [];
    room.chatHistory.push(entry);
    if (room.chatHistory.length > 50) room.chatHistory.shift();
    broadcast(room, { type: 'chat', message: entry });
  }
}

function handleSocketData(client, chunk) {
  client.buffer = Buffer.concat([client.buffer, chunk]);
  while (true) {
    let frame;
    try {
      frame = parseFrame(client.buffer);
    } catch (_) {
      client.socket.destroy();
      return;
    }
    if (!frame) return;
    client.buffer = client.buffer.subarray(frame.consumed);
    if (frame.opcode === 0x9) { // ping
      if (!client.socket.destroyed) client.socket.write(encodeFrame(frame.payload, 0xa));
      continue;
    }
    if (frame.opcode === 0xa) continue; // pong
    if (frame.opcode === 0x8) { // close
      try { client.socket.end(encodeFrame(Buffer.alloc(0), 0x8)); } catch (_) {}
      return;
    }
    if (frame.opcode === 0x1 || frame.opcode === 0x0) {
      if (frame.opcode === 0x1 && !frame.fin) {
        client.fragment = frame.payload;
        continue;
      }
      if (frame.opcode === 0x0) {
        if (!client.fragment) continue;
        client.fragment = Buffer.concat([client.fragment, frame.payload]);
        if (!frame.fin) continue;
        frame.payload = client.fragment;
        client.fragment = null;
      }
      let msg;
      try {
        msg = JSON.parse(frame.payload.toString('utf8'));
      } catch (_) {
        continue;
      }
      handleMessage(client, msg);
    }
  }
}

server.on('upgrade', (req, socket) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname !== '/ws') {
    socket.destroy();
    return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade || '').toLowerCase() !== 'websocket') {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
  const client = {
    id: `p${++nextClientId}`,
    socket,
    name: '',
    roomCode: null,
    buffer: Buffer.alloc(0),
    fragment: null
  };
  clients.set(socket, client);
  const serverInfo = { urls: getLanUrls(PORT), port: PORT, maxPlayers: MAX_PLAYERS };
  wsSendJson(socket, { type: 'hello', id: client.id, server: serverInfo });
  let pingTimer = setInterval(() => {
    if (socket.destroyed) return;
    try { socket.write(encodeFrame(Buffer.alloc(0), 0x9)); } catch (_) {}
  }, 20000);
  socket.on('data', (chunk) => handleSocketData(client, chunk));
  socket.on('close', () => {
    clearInterval(pingTimer);
    leaveRoom(client);
    clients.delete(socket);
  });
  socket.on('error', () => {});
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，请关闭占用程序或设置环境变量 PORT 后重试。`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  const urls = getLanUrls(PORT);
  console.log('==============================================');
  console.log(' 桥境 · 局域网联机服务器已启动');
  console.log('==============================================');
  console.log('其他玩家用浏览器打开以下任一地址：');
  for (const url of urls) console.log('  ' + url);
  console.log('');
  console.log('房主在本机打开上面的地址，进入游戏后按 Y 打开联机面板并创建房间。');
  console.log('若其他电脑无法访问，请在 Windows 防火墙中允许 Node.js 的局域网连接。');
  console.log('按 Ctrl+C 停止服务器。');
});
