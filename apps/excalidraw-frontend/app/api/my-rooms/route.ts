import { NextResponse } from "next/server";
import { prismaClient } from "@/lib/prisma";
import { getUserId } from "@/lib/api-auth";
import { openRoomPassword } from "@/lib/room-access";

export async function GET(req: Request) {
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ message: "Unauthorized" }, { status: 403 });

  const rooms = await prismaClient.room.findMany({
    where: { adminId: userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      name: true,
      adminId: true,
      password: true,
      passwordSealed: true,
      createdAt: true,
      updateAt: true,
    },
  });
  // Only the owner's own rooms are listed (adminId above), so the password can
  // be shown here. Rooms made before it was kept encrypted have only the hash:
  // hasPassword true with password null.
  return NextResponse.json({
    rooms: rooms.map(({ password, passwordSealed, ...r }) => ({
      ...r,
      hasPassword: !!password,
      password: password ? openRoomPassword(passwordSealed) : null,
    })),
  });
}
