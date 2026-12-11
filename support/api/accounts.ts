import { expect, type APIRequestContext } from "@playwright/test";
import { createTestEmailAddress, extractCode, extractUrl, waitForEmailTo } from "./ethereal";

export async function createVerifiedUser(request: APIRequestContext, password: string) {
  const email = createTestEmailAddress();
  const signupResponse = await request.post("/api/signup", { data: { email, password } });
  expect(signupResponse.ok()).toBeTruthy();

  const verifyEmail = await waitForEmailTo(email);
  const verifyResponse = await request.get(extractUrl(verifyEmail.body));
  expect(verifyResponse.url()).toMatch(/\/login\?verified=1$/);

  return { email, lastUid: verifyEmail.uid };
}

export async function requestResetCode(request: APIRequestContext, email: string, afterUid: number) {
  const response = await request.post("/api/reset/request", { data: { email } });
  expect(response.ok()).toBeTruthy();
  const resetEmail = await waitForEmailTo(email, { afterUid });
  return extractCode(resetEmail.body);
}
