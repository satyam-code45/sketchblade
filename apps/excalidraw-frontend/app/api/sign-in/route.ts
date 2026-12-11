import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { prismaClient } from "@/lib/prisma";
import { SignInSchema } from "@repo/common/types";
import { signToken, readJson } from "@/lib/api-auth";

export async function POST(req: Request) {
  const body = await readJson(req);
  const parsed = SignInSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Incorrect Inputs" }, { status: 400 });
  }

  const user = await prismaClient.user.findUnique({ where: { email: parsed.data.email } });
  // One answer for "no such user" and "wrong password", so sign-in does not
  // tell anyone which addresses have accounts.
  const valid = user ? await bcrypt.compare(parsed.data.password, user.password) : false;
  if (!user || !valid) {
    return NextResponse.json({ message: "Incorrect email or password!" }, { status: 401 });
  }

  const token = signToken(user.id, user.password);
  return NextResponse.json({ message: "Signed in successfully!", token, name: user.name, userId: user.id });
}
