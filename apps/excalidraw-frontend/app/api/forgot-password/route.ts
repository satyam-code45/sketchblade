import { NextResponse } from "next/server";
import { prismaClient } from "@/lib/prisma";
import { signResetToken } from "@/lib/api-auth";
import { sendMail } from "@/lib/mail";

// Emails a one-hour reset link. The token only ever travels by email: handing
// it back in the response would let anyone who knows an address reset it.
// Same answer whether or not the address has an account.
//
// ponytail: no per-address rate limit (serverless, no shared store); add one
// with a table or KV if the endpoint gets abused.
const SENT = { message: "If that email has an account, a reset link is on its way." };

export async function POST(req: Request) {
  const { email } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || !/^[^\s@<>]+@[^\s@<>]+$/.test(email.trim())) {
    return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });
  }

  const dev = process.env.NODE_ENV !== "production";
  // The link's origin comes from config, never the request's Host header, which
  // a caller could set to their own site and so receive the victim's token.
  const appUrl = process.env.APP_URL ?? (dev ? new URL(req.url).origin : undefined);
  if (!appUrl || (!process.env.SMTP_ADDR && !dev)) {
    return NextResponse.json(
      { message: "Password reset by email is not set up on this server yet." },
      { status: 503 },
    );
  }

  const user = await prismaClient.user.findUnique({ where: { email: email.trim() } });
  if (!user) return NextResponse.json(SENT);

  const link = `${appUrl.replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(
    signResetToken(user.email, user.password),
  )}`;
  try {
    const sent = await sendMail(
      user.email,
      "Reset your SketchBlade password",
      `Open this link to choose a new password:\n\n${link}\n\nIt works once, for an hour. If you did not ask for it, ignore this email; nothing changes.\n`,
    );
    if (!sent) console.warn(`[forgot-password] no SMTP_ADDR; reset link for local use: ${link}`);
  } catch (err) {
    console.error("[forgot-password] send failed", err);
    return NextResponse.json({ message: "Could not send the email. Try again in a minute." }, { status: 502 });
  }
  return NextResponse.json(SENT);
}
