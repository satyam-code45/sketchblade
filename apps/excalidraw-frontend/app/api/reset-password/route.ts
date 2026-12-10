import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { prismaClient } from "@/lib/prisma";
import { readResetToken } from "@/lib/api-auth";

const EXPIRED = { message: "This reset link has expired or was already used. Ask for a new one." };

export async function POST(req: Request) {
  const { token, newPassword } = await req.json().catch(() => ({}));
  if (typeof token !== "string" || typeof newPassword !== "string" || !token) {
    return NextResponse.json({ message: "Token and new password are required" }, { status: 400 });
  }
  if (newPassword.length < 8 || newPassword.length > 72) {
    return NextResponse.json({ message: "Use 8 to 72 characters." }, { status: 400 });
  }

  const claim = readResetToken(token);
  if (!claim) return NextResponse.json(EXPIRED, { status: 400 });
  const user = await prismaClient.user.findUnique({ where: { email: claim.email } });
  // A token whose password has since changed is spent.
  if (!user || !claim.fresh(user.password)) return NextResponse.json(EXPIRED, { status: 400 });

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  // Conditional on the hash still being the one the token was issued against,
  // so two requests racing with the same link cannot both succeed.
  const { count } = await prismaClient.user.updateMany({
    where: { id: user.id, password: user.password },
    data: { password: hashedPassword },
  });
  if (count !== 1) return NextResponse.json(EXPIRED, { status: 400 });

  return NextResponse.json({ message: "Password reset successfully" });
}
