import { NextResponse } from "next/server";
import { prismaClient } from "@/lib/prisma";
import { readJson } from "@/lib/api-auth";
import { hashRoomPassword, parseRoomId, roomAccess, roomPasswordOk, signRoomToken } from "@/lib/room-access";

// The canvas page calls this before connecting: with a pass it already holds
// (x-room-token), or with the room password the person just typed.
export async function POST(req: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const access = await roomAccess(req, roomId);
  let granted = access instanceof NextResponse ? null : access;
  if (access instanceof NextResponse) {
    const { password } = (await readJson(req)) ?? {};
    if (access.status !== 403 || typeof password !== "string" || !password) return access;
    const room = await prismaClient.room.findUnique({ where: { id: parseRoomId(roomId)! } });
    if (!room?.password || !(await roomPasswordOk(room.password, password))) {
      return NextResponse.json({ message: "Incorrect room password.", needsPassword: true }, { status: 403 });
    }
    if (!room.password.startsWith("$2")) {
      await prismaClient.room.update({ where: { id: room.id }, data: { password: await hashRoomPassword(password) } });
    }
    const { getUserId } = await import("@/lib/api-auth");
    granted = { userId: (await getUserId(req))!, room };
  }
  const { room, userId } = granted!;
  return NextResponse.json({
    roomToken: signRoomToken(room.id, userId),
    room: { id: room.id, slug: room.slug, name: room.name, hasPassword: !!room.password },
  });
}
