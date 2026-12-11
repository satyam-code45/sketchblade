import { NextResponse } from "next/server";
import { prismaClient } from "@/lib/prisma";
import { getUserId, readJson } from "@/lib/api-auth";
import { hashRoomPassword, roomPasswordOk, signRoomToken } from "@/lib/room-access";

// Join by room code. Answers with the room's number and a pass for it, which
// the canvas, the board and chat APIs and the realtime server all require.
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ message: "Sign in to join a room." }, { status: 401 });
  const { slug } = await params;
  const { password } = (await readJson(req)) ?? {};
  const room = await prismaClient.room.findFirst({ where: { slug } });
  if (!room) return NextResponse.json({ message: "Room not found." }, { status: 404 });
  if (room.password && room.adminId !== userId) {
    if (typeof password !== "string" || !password) {
      return NextResponse.json({ message: "This room is password protected." }, { status: 401 });
    }
    if (!(await roomPasswordOk(room.password, password))) {
      return NextResponse.json({ message: "Incorrect room password." }, { status: 401 });
    }
    // Rooms from before hashing: hash the plain password on its first good use.
    if (!room.password.startsWith("$2")) {
      await prismaClient.room.update({ where: { id: room.id }, data: { password: await hashRoomPassword(password) } });
    }
  }
  return NextResponse.json({ roomId: room.id, roomToken: signRoomToken(room.id, userId) });
}
