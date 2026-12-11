import { NextRequest, NextResponse } from "next/server";
import { getUser, createUser } from "@/lib/users";
import { hashPassword } from "@/lib/password";
import { createVerificationToken } from "@/lib/tokens";
import { sendEmail } from "@/lib/mail";
import { appUrl } from "@/lib/app-url";

export async function POST(request: NextRequest) {
  const { email, password } = await request.json();

  if (typeof email !== "string" || typeof password !== "string" || !email.includes("@") || password.length < 8) {
    return NextResponse.json({ error: "Enter a valid email and a password of at least 8 characters." }, { status: 400 });
  }

  // Same response for new and existing emails so signup can't be used to enumerate accounts.
  const existing = await getUser(email);
  if (existing) {
    await sendEmail(
      email,
      "You already have an account",
      `Someone tried to sign up with this email. If it was you, log in or reset your password: ${appUrl("/reset-password")}`,
    );
    return NextResponse.json({ ok: true });
  }

  const passwordHash = await hashPassword(password);
  await createUser(email, passwordHash);

  const token = await createVerificationToken(email);
  const verifyUrl = appUrl(`/api/verify?token=${token}`);
  await sendEmail(email, "Verify your email", `Click the link to verify your account: ${verifyUrl}`);

  return NextResponse.json({ ok: true });
}
