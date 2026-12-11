import { test, expect } from "@/support/fixtures";
import { createTestEmailAddress, waitForEmailTo, extractUrl } from "@/support/api/ethereal";

const password = "Playwright-test-1";

test("signs up, follows the verification link from a real email, and logs in", async ({ page, pageManager }) => {
  const email = createTestEmailAddress();

  const signupPage = pageManager.onSignupPage();
  await signupPage.goto();
  await signupPage.signUp(email, password);
  await expect(signupPage.onCheckEmailHeading).toBeVisible();

  const { body } = await waitForEmailTo(email);
  const verifyUrl = extractUrl(body);
  await page.goto(verifyUrl);

  const loginPage = pageManager.onLoginPage();
  await expect(loginPage.onVerifiedStatus).toHaveText("Your email is verified. You can log in now.");
  await loginPage.login(email, password);

  await expect(page).toHaveURL(/\/dashboard$/);
  const dashboardPage = pageManager.onDashboardPage();
  await expect(dashboardPage.onHeading).toBeVisible();
});

test("rejects an invalid verification token", async ({ page, pageManager }) => {
  // Given a verification link whose token was never issued
  const verifyUrl = "/api/verify?token=not-a-real-token";

  // When the link is followed
  await page.goto(verifyUrl);

  // Then the login page says the link is invalid or expired
  await expect(page).toHaveURL(/\/login\?error=invalid-token$/);
  await expect(pageManager.onLoginPage().onErrorMessage).toHaveText("That verification link is invalid or expired.");
});

test("rejects a verification link that was already used", async ({ page, request, pageManager }) => {
  // Given an account whose verification link has been followed once
  const email = createTestEmailAddress();
  const signupResponse = await request.post("/api/signup", { data: { email, password } });
  expect(signupResponse.ok()).toBeTruthy();
  const verifyUrl = extractUrl((await waitForEmailTo(email)).body);
  await page.goto(verifyUrl);
  const loginPage = pageManager.onLoginPage();
  await expect(loginPage.onVerifiedStatus).toBeVisible();

  // When the same link is followed again
  await page.goto(verifyUrl);

  // Then it is rejected as invalid
  await expect(loginPage.onErrorMessage).toHaveText("That verification link is invalid or expired.");
  await expect(loginPage.onVerifiedStatus).toBeHidden();
});
