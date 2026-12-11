import { test, expect } from "@/support/fixtures";

test.describe("dashboard access", () => {
  test("an authenticated session can reach the dashboard", async ({ pageManager }) => {
    const dashboardPage = pageManager.onDashboardPage();
    await dashboardPage.goto();
    await expect(dashboardPage.onHeading).toBeVisible();
  });
});
