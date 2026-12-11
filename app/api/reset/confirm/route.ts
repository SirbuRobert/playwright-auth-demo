import { NextRequest, NextResponse } from "next/server";
import { consumeResetCode } from "@/lib/tokens";
import { setPassword } from "@/lib/users";
import { hashPassword } from "@/lib/password";
import { clientIp, rateLimit, TOO_MANY_REQUESTS } from "@/lib/rate-limit";

const WINDOW_SECONDS = 15 * 60;

export async function POST(request: NextRequest) {
  const { email, code, password } = await request.json();

  if (typeof email !== "string" || typeof code !== "string" || typeof password !== "string" || password.length < 8) {
    return NextResponse.json({ error: "Enter the code and a password of at least 8 characters." }, { status: 400 });
  }

  const allowed =
    (await rateLimit(`reset-confirm:ip:${clientIp(request)}`, 50, WINDOW_SECONDS)) &&
    (await rateLimit(`reset-confirm:email:${email.toLowerCase()}`, 10, WINDOW_SECONDS));
  if (!allowed) {
    return NextResponse.json(TOO_MANY_REQUESTS, { status: 429 });
  }

  if (!(await consumeResetCode(email, code))) {
    return NextResponse.json({ error: "Invalid or expired code." }, { status: 400 });
  }

  await setPassword(email, await hashPassword(password));
  return NextResponse.json({ ok: true });
}
