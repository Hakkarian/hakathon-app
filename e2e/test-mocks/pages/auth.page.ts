import { Page, Locator, expect } from '@playwright/test';
import { TestUser } from '../fixtures/user-factory';

/**
 * Page Object for Authentication flows
 */
export class AuthPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly currentPasswordInput: Locator;
  readonly newPasswordInput: Locator;
  readonly submitButton: Locator;
  readonly loginLink: Locator;
  readonly registerLink: Locator;
  readonly logoutButton: Locator;
  readonly errorMessage: Locator;
  readonly successMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.locator('[data-testid="email-input"]').or(page.locator('input[type="email"]'));
    this.usernameInput = page.locator('[data-testid="username-input"]').or(page.locator('input[name="username"]'));
    this.passwordInput = page.locator('[data-testid="password-input"]').or(page.locator('input[type="password"]'));
    this.currentPasswordInput = page.locator('[data-testid="current-password-input"]').or(page.locator('input[name="currentPassword"]'));
    this.newPasswordInput = page.locator('[data-testid="new-password-input"]').or(page.locator('input[name="newPassword"]'));
    this.submitButton = page.locator('[data-testid="submit-button"]').or(page.locator('button[type="submit"]'));
    this.loginLink = page.locator('[data-testid="login-link"]').or(page.locator('a[href="/login"]'));
    this.registerLink = page.locator('[data-testid="register-link"]').or(page.locator('a[href="/register"]'));
    this.logoutButton = page.locator('[data-testid="logout-button"]').or(page.locator('button:has-text("Logout")'));
    this.errorMessage = page.locator('[data-testid="error-message"]').or(page.locator('[role="alert"]'));
    this.successMessage = page.locator('[data-testid="success-message"]').or(page.locator('.toast-success'));
  }

  async gotoLogin(): Promise<void> {
    await this.page.goto('/login');
  }

  async gotoRegister(): Promise<void> {
    await this.page.goto('/register');
  }

  async gotoProfile(): Promise<void> {
    await this.page.goto('/profile');
  }

  async login(email: string, password: string): Promise<void> {
    await this.gotoLogin();
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  async loginAsUser(user: TestUser): Promise<void> {
    await this.login(user.email, user.password);
  }

  async register(user: TestUser): Promise<void> {
    await this.gotoRegister();
    await this.emailInput.fill(user.email);
    await this.usernameInput.fill(user.username);
    await this.passwordInput.fill(user.password);
    await this.submitButton.click();
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.gotoProfile();
    await this.currentPasswordInput.fill(currentPassword);
    await this.newPasswordInput.fill(newPassword);
    await this.submitButton.filter({ hasText: /Change Password|Update Password/i }).click();
  }

  async logout(): Promise<void> {
    await this.logoutButton.click();
  }

  async expectLoggedIn(username?: string): Promise<void> {
    await expect(this.logoutButton).toBeVisible();
    if (username) {
      await expect(this.page.locator(`text=${username}`)).toBeVisible();
    }
    await expect(this.page).toHaveURL(/\/chat|dashboard|home/);
  }

  async expectLoggedOut(): Promise<void> {
    await expect(this.loginLink).toBeVisible();
    await expect(this.page).toHaveURL(/\/login/);
  }

  async expectErrorMessage(message: string): Promise<void> {
    await expect(this.errorMessage).toContainText(message);
  }

  async getTokenFromStorage(): Promise<string | null> {
    return await this.page.evaluate(() => {
      return localStorage.getItem('token') || sessionStorage.getItem('token');
    });
  }

  async getRefreshTokenFromStorage(): Promise<string | null> {
    return await this.page.evaluate(() => {
      return localStorage.getItem('refreshToken') || sessionStorage.getItem('refreshToken');
    });
  }
}
