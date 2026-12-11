import { createServer, type IncomingMessage } from "http";
import { WebSocket, WebSocketServer } from "ws";
import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "@repo/backend-common/config";
import { prismaClient } from "@repo/db/client";
import { startBus, publish, markPresent, markAbsent, presentIn, busEnabled } from "./bus";
import { runAI } from "./ai-relay";

const PORT = Number(process.env.PORT) || 8080;

// HTTP server — serves /health for uptime monitors and for the frontend to poll
// while waiting for a sleeping Render free-tier instance to wake up.
const metrics = { connections: 0, messages: 0, startedAt: Date.now() };

const server = createServer((req, res) => {
  if (req.url === "/metrics") {
    const rooms = new Set(users.flatMap((u) => u.rooms));
    res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
    res.end(JSON.stringify({
      openSockets: users.filter((u) => u.ws.readyState === WebSocket.OPEN).length,
      connectionsTotal: metrics.connections,
      rooms: rooms.size,
      boardMessages: metrics.messages,
      uptimeSeconds: Math.round((Date.now() - metrics.startedAt) / 1000),
      busEnabled: busEnabled(),
    }));
    return;
  }

  if (req.url === "/health") {
    // Cross-origin: the frontend (Vercel) polls this from a different origin.
    res.writeHead(200, { "Content-Type": "text/plain", "Access-Control-Allow-Origin": "*" });
    res.end("ok");
    return;
  }
  res.writeHead(404);
  res.end();
});

// The login is checked during the handshake, so a bad or revoked token gets a
// 401 and never opens. Closing an already-open socket right away was lost by
// Render's proxy: the browser was left holding a dead socket for ~13 seconds.
const authOf = new WeakMap<IncomingMessage, { userId: string; expiresAt: number }>();
const wss = new WebSocketServer({
  server,
  verifyClient: (info, done) => {
    const token = new URLSearchParams((info.req.url ?? "").split("?")[1]).get("token") ?? "";
    checkUser(token).then(
      (auth) => {
        if (!auth) return done(false, 401, "invalid token");
        authOf.set(info.req, auth);
        done(true);
      },
      () => done(false, 401, "invalid token"),
    );
  },
});

server.listen(PORT, () =>
  console.log(`WS + HTTP server listening on port ${PORT}`)
);

interface User {
  ws: WebSocket;
  rooms: string[];
  userId: string;
  name: string;
}

const users: User[] = [];

// Everything the room should see goes through here: published to the bus so
// other instances deliver it too, then handed to our own sockets.
function toRoom(roomId: string, payload: string) {
  publish(roomId, payload);
  deliverLocally(roomId, payload);
}

function deliverLocally(roomId: string, payload: string) {
  users.forEach((u) => {
    if (!u.rooms.includes(roomId) || u.ws.readyState !== WebSocket.OPEN) return;
    // A slow reader must not grow an unbounded send buffer.
    if (u.ws.bufferedAmount > 1_000_000) return;
    u.ws.send(payload);
  });
}

startBus(deliverLocally);

// Distinct close codes so the client can tell "log in again" from "bad token".
// setTimeout's ceiling: larger delays wrap and fire immediately.
const MAX_TIMEOUT = 2_147_483_647;
const CLOSE_INVALID = 4001;
const CLOSE_EXPIRED = 4002;

// Same rule as the web app's getUserId: a login token carries a fingerprint of
// the password hash, so a password change ends every socket's login too.
const fingerprint = (hash: string) => createHash("sha256").update(hash).digest("base64url").slice(0, 16);

async function checkUser(token: string): Promise<{ userId: string; expiresAt: number } | null> {
  let decoded: jwt.JwtPayload;
  try {
    const d = jwt.verify(token, JWT_SECRET);
    if (typeof d === "string" || !d) return null;
    decoded = d;
  } catch {
    return null;
  }
  // Reset links and room passes share the secret; neither is a login.
  if (decoded.purpose || typeof decoded.userId !== "string" || typeof decoded.pw !== "string") return null;
  const user = await prismaClient.user.findUnique({ where: { id: decoded.userId }, select: { password: true } });
  if (!user || fingerprint(user.password) !== decoded.pw) return null;
  // exp is seconds since epoch; no exp means a token that never lapses.
  return { userId: decoded.userId, expiresAt: (decoded.exp ?? 0) * 1000 };
}

// Room ids are positive integers; the key everything is filed under is its string form.
function roomKey(raw: unknown): string | null {
  const s = String(raw ?? "");
  return /^[1-9]\d{0,8}$/.test(s) ? s : null;
}

// Who may join: the owner, anyone when the room has no password, and anyone
// holding a room pass the web app issued after checking the password.
async function mayJoin(roomId: number, userId: string, roomToken: unknown): Promise<boolean> {
  const room = await prismaClient.room.findUnique({ where: { id: roomId }, select: { adminId: true, password: true } });
  if (!room) return false;
  if (!room.password || room.adminId === userId) return true;
  try {
    const d = jwt.verify(String(roomToken ?? ""), JWT_SECRET) as jwt.JwtPayload;
    return d.purpose === "room" && d.roomId === roomId && d.userId === userId;
  } catch {
    return false;
  }
}

async function broadcastPresence(roomId: string) {
  // Reconnects can leave a stale entry overlapping the new one, so dedupe by userId.
  const roomUsers = users.filter((u) => u.rooms.includes(roomId) && u.ws.readyState === WebSocket.OPEN);
  const local = Array.from(new Map(roomUsers.map((u) => [u.userId, u])).values())
    .map((u) => ({ userId: u.userId, name: u.name }));

  const everyone = busEnabled()
    ? Array.from(new Map((await presentIn(roomId)).map((u) => [u.userId, u])).values())
    : local;

  toRoom(roomId, JSON.stringify({ type: "presence", roomId, users: everyone }));
}

wss.on("connection", function connection(ws, request) {
  const url = request.url;
  if (!url) { ws.close(); return; }

  // Already checked in verifyClient; kept as a promise so the handlers below,
  // which wait on it, are unchanged.
  let userId = "";
  const ready = Promise.resolve(authOf.get(request) ?? null).then((auth) => {
    if (!auth) { ws.close(CLOSE_INVALID, "invalid token"); return false; }
    userId = auth.userId;
    users.push({ userId, rooms: [], ws, name: "Anonymous" });
    metrics.connections++;
    armExpiry(auth.expiresAt);
    return true;
  }, () => { ws.close(CLOSE_INVALID, "invalid token"); return false; });

  // The token was only ever checked at connect; without this a 30-day JWT is
  // trusted for 30 days of uninterrupted socket.
  let expiryTimer: NodeJS.Timeout | undefined;
  const armExpiry = (expiresAt: number) => {
    clearTimeout(expiryTimer);
    if (!expiresAt) return;
    const ms = expiresAt - Date.now();
    if (ms <= 0) { ws.close(CLOSE_EXPIRED, "token expired"); return; }
    // setTimeout silently clamps anything over ~24.8 days to 1ms, which closed
    // every socket instantly on our 30-day tokens. Re-arm in bounded chunks.
    expiryTimer = setTimeout(
      () => armExpiry(expiresAt),
      Math.min(ms, MAX_TIMEOUT),
    );
  };
  ws.on("close", () => clearTimeout(expiryTimer));

  ws.on("message", async function message(data) {
    if (!(await ready)) return;
    let parsedData: Record<string, unknown>;
    try {
      parsedData = JSON.parse(data as unknown as string);
    } catch {
      return; // malformed frame — ignore rather than crash the handler
    }

    // Keep-alive from an open room: receiving it is the point (it keeps the
    // Render instance awake), so there is nothing to do.
    if (parsedData.type === "ping") return;

    try {
      if (parsedData.type === "reauth") {
        const next = await checkUser(String(parsedData.token ?? ""));
        if (!next || next.userId !== userId) { ws.close(CLOSE_INVALID, "invalid token"); return; }
        armExpiry(next.expiresAt);
        return;
      }

      if (parsedData.type === "join_room") {
        const user = users.find((x) => x.ws === ws);
        if (!user) return;
        const roomId = roomKey(parsedData.roomId);
        if (!roomId || !(await mayJoin(Number(roomId), userId, parsedData.roomToken))) {
          ws.send(JSON.stringify({ type: "join_denied", roomId: parsedData.roomId }));
          return;
        }
        if (!user.rooms.includes(roomId)) user.rooms.push(roomId);
        if (typeof parsedData.name === "string") user.name = parsedData.name;
        await markPresent(roomId, user.userId, user.name);
        await broadcastPresence(roomId);
        return;
      }

      if (parsedData.type === "leave_room") {
        const user = users.find((x) => x.ws === ws);
        if (!user) return;
        const roomId = String(parsedData.roomId);
        if (!user.rooms.includes(roomId)) return;
        user.rooms = user.rooms.filter((r) => r !== roomId);
        await markAbsent(roomId, user.userId);
        await broadcastPresence(roomId);
        return;
      }

      // Ephemeral: tells the room why shapes are about to appear. Never stored.
      if (parsedData.type === "ai_activity") {
        const user = users.find((x) => x.ws === ws);
        const roomId = String(parsedData.roomId);
        if (!user || !user.rooms.includes(roomId)) return;
        const payload = JSON.stringify({
          type: "ai_activity",
          roomId: parsedData.roomId,
          name: user.name,
          state: parsedData.state,
        });
        toRoom(roomId, payload);
        return;
      }

      if (parsedData.type === "chat_message") {
        const user = users.find((x) => x.ws === ws);
        // Only into rooms this socket joined, which is where access is checked.
        if (!user || !user.rooms.includes(String(parsedData.roomId))) return;
        const roomId = Number(parsedData.roomId);
        const text = String(parsedData.text ?? "").slice(0, 2000).trim();
        if (!text) return;

        const row = await prismaClient.chat.create({
          data: { roomId, userId, message: text, kind: "user" },
          select: { id: true, createdAt: true },
        });

        toRoom(String(roomId), JSON.stringify({
          type: "chat_message",
          roomId,
          id: row.id,
          userId,
          name: user.name,
          kind: "user",
          text,
          createdAt: row.createdAt,
        }));

        if (/(^|\s)@ai\b/i.test(text)) {
          // Deliberately fire and forget: the reply streams on its own.
          void runAI({
            roomId,
            userId,
            name: user.name,
            question: text.replace(/(^|\s)@ai\b/i, " ").trim(),
            board: String(parsedData.board ?? "(not provided)"),
            emit: (payload) => toRoom(String(roomId), payload),
          });
        }
        return;
      }

      if (parsedData.type === "board") {
        const user = users.find((x) => x.ws === ws);
        if (!user || !user.rooms.includes(String(parsedData.roomId)) || typeof parsedData.message !== "string") return;
        metrics.messages++;
        const roomId = Number(parsedData.roomId);
        let message = parsedData.message;
        let body: Record<string, unknown>;
        try { body = JSON.parse(message); } catch { return; }
        if (!body || typeof body !== "object") return;
        // A snapshot is a message whose top level says snapshot: true, never one
        // that merely contains the word. Its upTo (the last event it covers) is
        // capped at the room's real last event, so a forged huge upTo cannot
        // hide every later change.
        const isSnapshot = body.snapshot === true;
        if (isSnapshot) {
          const last = await prismaClient.boardEvent.findFirst({
            where: { roomId, kind: { not: "snapshot" } }, orderBy: { id: "desc" }, select: { id: true },
          });
          body.upTo = Math.max(0, Math.min(Number(body.upTo) || 0, last?.id ?? 0));
          message = JSON.stringify(body);
        }

        // Neon (and Render, right after a cold start) can drop or time out the very
        // first query after a period of inactivity while compute resumes — retry once
        // with a short delay before giving up, instead of silently losing the draw.
        let persisted = false;
        let lastErr: unknown;
        for (let attempt = 0; attempt < 2 && !persisted; attempt++) {
          try {
            const kind = isSnapshot ? "snapshot" : "erase" in body ? "shape_erase" : "shape_upsert";
            await prismaClient.boardEvent.create({ data: { roomId, userId, kind, payload: message } });
            persisted = true;
          } catch (err) {
            lastErr = err;
            if (attempt === 0) await new Promise((r) => setTimeout(r, 500));
          }
        }

        if (!persisted) {
          console.error(`[ws] failed to persist board event for room ${roomId} after retry:`, lastErr);
          // Never broadcast what didn't actually save — otherwise everyone else sees the
          // shape live while a page refresh (which replays from the DB) never will,
          // silently diverging. Tell the sender instead so their client can react.
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "board_failed", roomId }));
          }
          return;
        }

        // Snapshots are a storage detail, not a board change — nobody needs them pushed.
        if (isSnapshot) return;

        toRoom(String(roomId), JSON.stringify({ type: "board", message, roomId }));
      }
    } catch (err) {
      console.error("[ws] message handler error:", err);
    }
  });

  ws.on("close", async () => {
    const user = users.find((u) => u.ws === ws);
    if (!user) return;
    const rooms = [...user.rooms];
    users.splice(users.indexOf(user), 1);
    for (const roomId of rooms) {
      await markAbsent(roomId, user.userId);
      await broadcastPresence(roomId);
    }
  });
});
