import { NextResponse } from "next/server";
import { prismaClient } from "@/lib/prisma";
import { CreateRoomSchema } from "@repo/common/types";
import { getUserId, readJson } from "@/lib/api-auth";
import { hashRoomPassword, sealRoomPassword } from "@/lib/room-access";

export async function POST(req: Request) {
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ message: "Unauthorized" }, { status: 403 });

  const body = await readJson(req);
  const parsed = CreateRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Incorrect Inputs" },
      { status: 400 }
    );
  }

  const password = parsed.data.password?.trim();
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let slug: string;
  do {
    slug = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  } while (await prismaClient.room.findUnique({ where: { slug } }));

  const room = await prismaClient.room.create({
    data: {
      slug,
      name: parsed.data.name,
      adminId: userId,
      password: password ? await hashRoomPassword(password) : null,
      passwordSealed: password ? sealRoomPassword(password) : null,
    },
  });

  // The plain password goes back once, to the person who just chose it.
  return NextResponse.json({ roomId: room.id, slug: room.slug, password: password || null });
}
