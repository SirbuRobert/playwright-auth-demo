import { test, expect } from "@/support/fixtures";
import { createTestEmailAddress, waitForEmailTo } from "@/support/api/ethereal";

const password = "Playwright-test-1";

test.describe("signup and login", () => {
  test("rejects login before the account is verified", async ({ pageManager }) => {
    const email = createTestEmailAddress();

    const signupPage = pageManager.onSignupPage();
    await signupPage.goto();
    await signupPage.signUp(email, password);
    await expect(signupPage.onCheckEmailHeading).toBeVisible();

    const loginPage = pageManager.onLoginPage();
    await loginPage.goto();
    await loginPage.login(email, password);
    await expect(loginPage.onErrorMessage).toHaveText("Please verify your email before logging in.");
  });
});

test.describe("negative paths", () => {
  test("redirects an unauthenticated visitor from the dashboard to login", async ({ page, pageManager }) => {
    // Given a visitor without a session
    const dashboardPage = pageManager.onDashboardPage();

    // When they open the dashboard
    await dashboardPage.goto();

    // Then they land on the login page
    await expect(page).toHaveURL(/\/login$/);
    await expect(pageManager.onLoginPage().onHeading).toBeVisible();
  });

  test("answers a duplicate signup the same way as a new one", async ({ request, pageManager }) => {
    // Given an email that already has an account
    const email = createTestEmailAddress();
    const firstSignup = await request.post("/api/signup", { data: { email, password } });
    expect(firstSignup.ok()).toBeTruthy();
    const verifyEmail = await waitForEmailTo(email);

    // When someone signs up with it again
    const signupPage = pageManager.onSignupPage();
    await signupPage.goto();
    await signupPage.signUp(email, "Another-password-1");

    // Then the page doesn't reveal the account exists and the owner gets a notice instead
    await expect(signupPage.onCheckEmailHeading).toBeVisible();
    const notice = await waitForEmailTo(email, { afterUid: verifyEmail.uid });
    expect(notice.body).toContain("Someone tried to sign up with this email.");
  });

  test("rate-limits repeated failed logins for one email", async ({ request }) => {
    // Given ten failed login attempts for one email
    const email = createTestEmailAddress();
    for (let attempt = 0; attempt < 10; attempt++) {
      const response = await request.post("/api/login", { data: { email, password: "Wrong-password-1" } });
      expect(response.status()).toBe(401);
    }

    // When another attempt is made
    const response = await request.post("/api/login", { data: { email, password } });

    // Then it is rejected as rate limited
    expect(response.status()).toBe(429);
  });
});
