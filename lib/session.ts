import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { getUser, type User } from "./users";

export interface SessionData {
  email: string;
  sessionVersion: number;
}

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_PASSWORD!,
  cookieName: "session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
  },
};

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}

/** The logged-in user, or null if there is no session or it predates the last password change. */
export async function getSessionUser(): Promise<User | null> {
  const session = await getSession();
  if (!session.email) return null;
  const user = await getUser(session.email);
  if (!user || (user.sessionVersion ?? 0) !== (session.sessionVersion ?? 0)) return null;
  return user;
}
