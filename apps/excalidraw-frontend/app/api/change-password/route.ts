import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { prismaClient } from "@/lib/prisma";
import { getUserId, readJson, signToken } from "@/lib/api-auth";

export async function POST(req: Request) {
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ message: "Unauthorized" }, { status: 403 });

  const { currentPassword, newPassword } = (await readJson(req)) ?? {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || !currentPassword || !newPassword) {
    return NextResponse.json({ message: "Current and new password are required" }, { status: 400 });
  }
  // Same rule as sign-up and reset.
  if (newPassword.length < 8 || newPassword.length > 72) {
    return NextResponse.json({ message: "Use 8 to 72 characters." }, { status: 400 });
  }

  const user = await prismaClient.user.findUnique({ where: { id: userId } });
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });

  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) {
    return NextResponse.json({ message: "Current password is incorrect" }, { status: 400 });
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await prismaClient.user.update({ where: { id: userId }, data: { password: hashedPassword } });

  // The new hash signs out every other session; this one gets a fresh token.
  return NextResponse.json({ message: "Password changed successfully", token: signToken(userId, hashedPassword) });
}
