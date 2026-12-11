import { expect } from "@playwright/test";
import { SharedPage } from "./shared_page";

export class LoginPage extends SharedPage {
  private readonly heading = this.main.getByRole("heading", { name: "Log in" });
  private readonly emailInput = this.main.getByLabel("Email");
  private readonly passwordInput = this.main.getByLabel("Password");
  private readonly submitButton = this.main.getByRole("button", { name: "Log in" });
  private readonly errorMessage = this.main.getByRole("alert");
  private readonly verifiedStatus = this.main.getByRole("status");

  async goto() {
    await this.page.goto("/login");
  }

  async login(email: string, password: string) {
    await expect(this.submitButton).toBeEnabled();
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  get onHeading() {
    return this.heading;
  }

  get onErrorMessage() {
    return this.errorMessage;
  }

  get onVerifiedStatus() {
    return this.verifiedStatus;
  }
}
