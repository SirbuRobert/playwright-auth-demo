import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { redis } from "./redis";

const TOKEN_TTL_SECONDS = 15 * 60;
const MAX_RESET_ATTEMPTS = 5;

interface TokenPayload {
  email: string;
}

interface ResetPayload {
  codeHash: string;
}

function verifyKey(token: string): string {
  return `token:verify:${token}`;
}

// One live code per account: issuing a new one replaces the old.
function resetKey(email: string): string {
  return `token:reset:${email.toLowerCase()}`;
}

function resetAttemptsKey(email: string): string {
  return `token:reset-attempts:${email.toLowerCase()}`;
}

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export async function createVerificationToken(email: string): Promise<string> {
  const token = randomBytes(24).toString("hex");
  await redis().set(verifyKey(token), { email: email.toLowerCase() } satisfies TokenPayload, {
    ex: TOKEN_TTL_SECONDS,
  });
  return token;
}

export async function consumeVerificationToken(token: string): Promise<string | null> {
  const key = verifyKey(token);
  const payload = await redis().get<TokenPayload>(key);
  if (!payload) return null;
  // Only the caller that actually deletes the key wins
  if ((await redis().del(key)) !== 1) return null;
  return payload.email;
}

export async function createResetCode(email: string): Promise<string> {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await redis().set(resetKey(email), { codeHash: hashCode(code) } satisfies ResetPayload, {
    ex: TOKEN_TTL_SECONDS,
  });
  await redis().del(resetAttemptsKey(email));
  return code;
}

/** Returns true if `code` is the live reset code for `email`; burns the code after too many misses. */
export async function consumeResetCode(email: string, code: string): Promise<boolean> {
  const key = resetKey(email);
  const attemptsKey = resetAttemptsKey(email);
  const payload = await redis().get<ResetPayload>(key);
  if (!payload) return false;

  const expected = Buffer.from(payload.codeHash, "hex");
  const actual = Buffer.from(hashCode(code), "hex");
  if (!timingSafeEqual(expected, actual)) {
    const attempts = await redis().incr(attemptsKey);
    if (attempts === 1) {
      await redis().expire(attemptsKey, TOKEN_TTL_SECONDS);
    }
    if (attempts >= MAX_RESET_ATTEMPTS) {
      await redis().del(key, attemptsKey);
    }
    return false;
  }

  if ((await redis().del(key)) !== 1) return false;
  await redis().del(attemptsKey);
  return true;
}
