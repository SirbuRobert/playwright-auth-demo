import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/users";
import { createResetCode } from "@/lib/tokens";
import { sendEmail } from "@/lib/mail";
import { clientIp, rateLimit, TOO_MANY_REQUESTS } from "@/lib/rate-limit";

const WINDOW_SECONDS = 15 * 60;

export async function POST(request: NextRequest) {
  const { email } = await request.json();

  if (typeof email === "string") {
    // Limited before the user lookup so the response doesn't depend on whether the account exists.
    const allowed =
      (await rateLimit(`reset-request:ip:${clientIp(request)}`, 50, WINDOW_SECONDS)) &&
      (await rateLimit(`reset-request:email:${email.toLowerCase()}`, 5, WINDOW_SECONDS));
    if (!allowed) {
      return NextResponse.json(TOO_MANY_REQUESTS, { status: 429 });
    }

    const user = await getUser(email);
    if (user) {
      const code = await createResetCode(email);
      await sendEmail(email, "Your password reset code", `Your password reset code is: ${code}`);
    }
  }

  // Always respond ok, whether or not the account exists, to avoid leaking registered emails.
  return NextResponse.json({ ok: true });
}
