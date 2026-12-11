import { test, expect } from "@/support/fixtures";
import { createTestEmailAddress, waitForEmailTo, extractUrl, extractCode } from "@/support/api/ethereal";
import { createVerifiedUser, requestResetCode } from "@/support/api/accounts";

const password = "Playwright-test-1";
const newPassword = "Playwright-test-2";

test("resets a forgotten password using a 6-digit code from a real email", async ({ page, pageManager }) => {
  const email = createTestEmailAddress();

  const signupPage = pageManager.onSignupPage();
  await signupPage.goto();
  await signupPage.signUp(email, password);

  const verifyEmail = await waitForEmailTo(email);
  await page.goto(extractUrl(verifyEmail.body));
  await expect(pageManager.onLoginPage().onVerifiedStatus).toHaveText("Your email is verified. You can log in now.");

  const resetPasswordPage = pageManager.onResetPasswordPage();
  await resetPasswordPage.goto();
  await resetPasswordPage.requestCode(email);

  const resetEmail = await waitForEmailTo(email, { afterUid: verifyEmail.uid });
  const code = extractCode(resetEmail.body);
  await resetPasswordPage.confirmReset(code, newPassword);
  await expect(resetPasswordPage.onDoneHeading).toBeVisible();

  const loginPage = pageManager.onLoginPage();
  await loginPage.goto();
  await loginPage.login(email, newPassword);

  const dashboardPage = pageManager.onDashboardPage();
  await expect(dashboardPage.onHeading).toBeVisible();
});

test("rejects a wrong reset code", async ({ pageManager }) => {
  // Given a reset was requested for an address
  const resetPasswordPage = pageManager.onResetPasswordPage();
  await resetPasswordPage.goto();
  await resetPasswordPage.requestCode(createTestEmailAddress());

  // When a code that was never issued is entered
  await resetPasswordPage.confirmReset("000000", newPassword);

  // Then the reset is refused
  await expect(resetPasswordPage.onErrorMessage).toHaveText("Invalid or expired code.");
});

test("rejects a reset code that was already used", async ({ request }) => {
  // Given a reset code that has already changed the password
  const { email, lastUid } = await createVerifiedUser(request, password);
  const code = await requestResetCode(request, email, lastUid);
  const firstReset = await request.post("/api/reset/confirm", { data: { email, code, password: newPassword } });
  expect(firstReset.ok()).toBeTruthy();

  // When the same code is submitted again
  const secondReset = await request.post("/api/reset/confirm", {
    data: { email, code, password: "Playwright-test-3" },
  });

  // Then it is refused
  expect(secondReset.status()).toBe(400);
  expect(await secondReset.json()).toEqual({ error: "Invalid or expired code." });
});

test("burns the reset code after too many wrong attempts", async ({ request }) => {
  // Given a live reset code and five wrong guesses for it
  const { email, lastUid } = await createVerifiedUser(request, password);
  const code = await requestResetCode(request, email, lastUid);
  const wrongGuesses = ["000000", "111111", "222222", "333333", "444444", "555555"].filter((g) => g !== code).slice(0, 5);
  for (const guess of wrongGuesses) {
    const response = await request.post("/api/reset/confirm", { data: { email, code: guess, password: newPassword } });
    expect(response.status()).toBe(400);
  }

  // When the real code is finally submitted
  const response = await request.post("/api/reset/confirm", { data: { email, code, password: newPassword } });

  // Then it no longer works
  expect(response.status()).toBe(400);
});

test("ends existing sessions after a password reset", async ({ page, request, pageManager }) => {
  // Given a user logged in on this browser
  const { email, lastUid } = await createVerifiedUser(request, password);
  const loginPage = pageManager.onLoginPage();
  await loginPage.goto();
  await loginPage.login(email, password);
  const dashboardPage = pageManager.onDashboardPage();
  await expect(dashboardPage.onHeading).toBeVisible();

  // When the password is reset from another client
  const code = await requestResetCode(request, email, lastUid);
  const reset = await request.post("/api/reset/confirm", { data: { email, code, password: newPassword } });
  expect(reset.ok()).toBeTruthy();

  // Then the old session no longer reaches the dashboard
  await dashboardPage.goto();
  await expect(page).toHaveURL(/\/login$/);
  await expect(loginPage.onHeading).toBeVisible();
});
