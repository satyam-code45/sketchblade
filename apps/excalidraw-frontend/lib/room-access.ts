import { seal, open } from "@repo/ai";
import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import { prismaClient } from "@/lib/prisma";
import { getUserId, JWT_SECRET } from "@/lib/api-auth";

// A room pass: proof that this user got into this room (owner, open room, or
// the right password). Sent as x-room-token to the board and chat APIs and to
// the realtime server's join, so knowing a room's number is never enough.
export function signRoomToken(roomId: number, userId: string): string {
  return jwt.sign({ purpose: "room", roomId, userId }, JWT_SECRET, { expiresIn: "30d" });
}

function roomTokenOk(token: string | null, roomId: number, userId: string): boolean {
  try {
    const d = jwt.verify(token ?? "", JWT_SECRET) as jwt.JwtPayload;
    return d.purpose === "room" && d.roomId === roomId && d.userId === userId;
  } catch {
    return false;
  }
}

// Room ids are positive integers; anything else ("1e20", "-1", "abc") is not a room.
export function parseRoomId(raw: unknown): number | null {
  const s = String(raw ?? "");
  return /^[1-9]\d{0,8}$/.test(s) ? Number(s) : null;
}

export const hashRoomPassword = (pw: string) => bcrypt.hash(pw, 10);

// Rooms made before hashing hold the password in plain text; both kinds verify.
export async function roomPasswordOk(stored: string, given: string): Promise<boolean> {
  if (stored.startsWith("$2")) return bcrypt.compare(given, stored);
  const a = Buffer.from(stored), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Room = NonNullable<Awaited<ReturnType<typeof prismaClient.room.findUnique>>>;

// Who may read or write a room: its owner, anyone signed in when it has no
// password, and anyone holding a pass for it. Returns the reason as a response otherwise.
export async function roomAccess(req: Request, rawRoomId: unknown): Promise<{ userId: string; room: Room } | NextResponse> {
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const id = parseRoomId(rawRoomId);
  if (!id) return NextResponse.json({ message: "Invalid room ID" }, { status: 400 });
  const room = await prismaClient.room.findUnique({ where: { id } });
  if (!room) return NextResponse.json({ message: "Room not found." }, { status: 404 });
  if (room.password && room.adminId !== userId && !roomTokenOk(req.headers.get("x-room-token"), id, userId)) {
    return NextResponse.json({ message: "This room is password protected.", needsPassword: true }, { status: 403 });
  }
  return { userId, room };
}

// The owner's copy of a room password: encrypted with the same AES-GCM key as
// users' AI keys, so the owner's room list can show it while joins still check
// the hash. A missing or bad key only means the owner cannot see it; the room
// still works, so neither side throws.
export function sealRoomPassword(plain: string): string | null {
  try {
    const s = seal(plain);
    return [s.iv, s.authTag, s.ciphertext].map((b) => b.toString("base64")).join(".");
  } catch {
    return null;
  }
}

export function openRoomPassword(sealed: string | null): string | null {
  if (!sealed) return null;
  try {
    const [iv, authTag, ciphertext] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
    return open({ iv: iv!, authTag: authTag!, ciphertext: ciphertext!, keyVersion: 1 });
  } catch {
    return null;
  }
}
