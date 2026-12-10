import nodemailer from "nodemailer";

// Sends plain-text mail through the SMTP server in SMTP_ADDR (host:port; 587
// with STARTTLS, e.g. smtp.gmail.com:587 and an app password). The same four
// settings Cortex reads, so one mail account serves both.
//
// Returns false when no server is configured, so the caller can decide what
// that means: logging the link locally, refusing in production.
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const addr = process.env.SMTP_ADDR;
  if (!addr) return false;
  const [host, port] = addr.split(":");
  const user = process.env.SMTP_USERNAME;
  const transport = nodemailer.createTransport({
    host,
    port: Number(port || 587),
    secure: Number(port) === 465,
    requireTLS: Number(port) !== 465,
    auth: { user, pass: process.env.SMTP_PASSWORD },
  });
  await transport.sendMail({ from: `SketchBlade <${process.env.SMTP_FROM || user}>`, to, subject, text });
  return true;
}
