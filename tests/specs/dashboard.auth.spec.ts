import { test, expect } from "@/support/fixtures";

test.describe("dashboard access", () => {
  test("an authenticated session can reach the dashboard", async ({ pageManager }) => {
    const dashboardPage = pageManager.onDashboardPage();
    await dashboardPage.goto();
    await expect(dashboardPage.onHeading).toBeVisible();
  });

  test("logging out ends the session", async ({ page, pageManager }) => {
    // Given the dashboard of a logged-in user
    const dashboardPage = pageManager.onDashboardPage();
    await dashboardPage.goto();
    await expect(dashboardPage.onHeading).toBeVisible();

    // When the user logs out
    await dashboardPage.logout();

    // Then the login page is shown and the dashboard is no longer reachable
    await expect(page).toHaveURL(/\/login$/);
    await dashboardPage.goto();
    await expect(page).toHaveURL(/\/login$/);
  });
});
