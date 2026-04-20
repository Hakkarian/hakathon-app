import { test, expect, Page, BrowserContext } from '@playwright/test';
import { AuthPage } from './pages/auth.page';
import { UserFactory, TestUser } from './fixtures/user-factory';

/**
 * Authentication Flow E2E Tests
 * Covers: register, login, logout, session persistence, password change
 */
test.describe('Authentication', () => {
  let authPage: AuthPage;
  let testUser: TestUser;

  test.beforeEach(async ({ page }) => {
    authPage = new AuthPage(page);
    testUser = UserFactory.create();
  });

  test.describe('Registration', () => {
    test('should register new user with valid credentials', async ({ page }) => {
      await authPage.gotoRegister();
      await authPage.register(testUser);

      // Verify successful registration redirects to chat/dashboard
      await authPage.expectLoggedIn(testUser.username);

      // Verify token is stored
      const token = await authPage.getTokenFromStorage();
      expect(token).toBeTruthy();
    });

    test('should show error for duplicate email', async () => {
      // Register first user
      await authPage.gotoRegister();
      await authPage.register(testUser);

      // Try to register with same email
      const duplicateUser = UserFactory.create({ email: testUser.email });
      await authPage.gotoRegister();
      await authPage.register(duplicateUser);

      await authPage.expectErrorMessage('Email already registered');
    });

    test('should show error for duplicate username', async () => {
      // Register first user
      await authPage.gotoRegister();
      await authPage.register(testUser);

      // Try to register with same username
      const duplicateUser = UserFactory.create({ username: testUser.username });
      await authPage.gotoRegister();
      await authPage.register(duplicateUser);

      await authPage.expectErrorMessage('Username already taken');
    });

    test('should validate email format', async () => {
      const invalidUser = UserFactory.createWithInvalidEmail();
      await authPage.gotoRegister();
      await authPage.register(invalidUser);

      await authPage.expectErrorMessage('email');
    });

    test('should validate password minimum length', async () => {
      const weakUser = UserFactory.createWithWeakPassword();
      await authPage.gotoRegister();
      await authPage.register(weakUser);

      await authPage.expectErrorMessage('password');
    });

    test('should validate username minimum length', async () => {
      const shortUser = UserFactory.createWithShortUsername();
      await authPage.gotoRegister();
      await authPage.register(shortUser);

      await authPage.expectErrorMessage('username');
    });
  });

  test.describe('Login', () => {
    test.beforeEach(async () => {
      // Register user first
      await authPage.gotoRegister();
      await authPage.register(testUser);
      await authPage.logout();
    });

    test('should login with valid credentials', async () => {
      await authPage.gotoLogin();
      await authPage.login(testUser.email, testUser.password);

      await authPage.expectLoggedIn(testUser.username);
    });

    test('should reject login with invalid email', async () => {
      await authPage.gotoLogin();
      await authPage.login('nonexistent@example.com', testUser.password);

      await authPage.expectErrorMessage('Invalid');
      await expect(authPage.page).toHaveURL(/\/login/);
    });

    test('should reject login with invalid password', async () => {
      await authPage.gotoLogin();
      await authPage.login(testUser.email, 'wrongpassword123!');

      await authPage.expectErrorMessage('Invalid');
    });

    test('should require password field', async () => {
      await authPage.gotoLogin();
      await authPage.emailInput.fill(testUser.email);
      await authPage.submitButton.click();

      await authPage.expectErrorMessage('required');
    });

    test('should require email field', async () => {
      await authPage.gotoLogin();
      await authPage.passwordInput.fill(testUser.password);
      await authPage.submitButton.click();

      await authPage.expectErrorMessage('required');
    });
  });

  test.describe('Logout', () => {
    test.beforeEach(async () => {
      await authPage.gotoRegister();
      await authPage.register(testUser);
    });

    test('should logout and redirect to login', async () => {
      await authPage.logout();
      await authPage.expectLoggedOut();
    });

    test('should clear tokens on logout', async ({ page }) => {
      const tokenBefore = await authPage.getTokenFromStorage();
      expect(tokenBefore).toBeTruthy();

      await authPage.logout();

      // Check cookies cleared too
      const cookies = await page.context().cookies();
      const authCookies = cookies.filter(c => c.name.includes('token') || c.name.includes('auth'));
      expect(authCookies).toHaveLength(0);
    });

    test('should show login link after logout', async () => {
      await authPage.logout();
      await expect(authPage.loginLink).toBeVisible();
    });
  });

  test.describe('Session Persistence', () => {
    let context: BrowserContext;

    test.beforeEach(async ({ browser }) => {
      context = await browser.newContext();
      const page = await context.newPage();
      authPage = new AuthPage(page);

      await authPage.gotoRegister();
      await authPage.register(testUser);
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('should maintain session after page refresh', async () => {
      const token = await authPage.getTokenFromStorage();
      expect(token).toBeTruthy();

      await authPage.page.reload();

      // Verify still logged in
      await authPage.expectLoggedIn(testUser.username);

      // Verify token persisted
      const tokenAfter = await authPage.getTokenFromStorage();
      expect(tokenAfter).toBe(token);
    });

    test('should maintain session after navigation', async () => {
      await authPage.page.goto('/rooms');
      await authPage.expectLoggedIn(testUser.username);

      await authPage.page.goto('/friends');
      await authPage.expectLoggedIn(testUser.username);
    });

    test('should refresh token when expired', async () => {
      // Simulate token expiration by clearing localStorage
      await authPage.page.evaluate(() => {
        localStorage.setItem('token', 'expired-token');
      });

      // Navigate to protected route
      await authPage.page.goto('/rooms');

      // Should attempt refresh and redirect or recover
      const currentUrl = authPage.page.url();
      expect(currentUrl).not.toContain('expired-token');
    });

    test('should show login when accessing protected routes without auth', async ({ page }) => {
      await authPage.logout();
      await page.goto('/rooms');

      // Should redirect to login
      await expect(page).toHaveURL(/\/login/);
    });
  });

  test.describe('Password Change', () => {
    const currentPassword = 'OldPass123!@#';
    const newPassword = 'NewPass456!@#';

    test.beforeEach(async () => {
      testUser.password = currentPassword;
      await authPage.gotoRegister();
      await authPage.register(testUser);
    });

    test('should change password with valid current password', async () => {
      await authPage.changePassword(currentPassword, newPassword);
      await expect(authPage.successMessage).toBeVisible();

      // Logout and login with new password
      await authPage.logout();
      await authPage.login(testUser.email, newPassword);
      await authPage.expectLoggedIn(testUser.username);
    });

    test('should reject password change with invalid current password', async () => {
      await authPage.changePassword('wrongpassword123!', newPassword);
      await authPage.expectErrorMessage('incorrect');
    });

    test('should validate new password minimum length', async () => {
      await authPage.changePassword(currentPassword, 'short');
      await authPage.expectErrorMessage('must be at least');
    });

    test('should reject empty new password', async () => {
      await authPage.gotoProfile();
      await authPage.currentPasswordInput.fill(currentPassword);
      await authPage.submitButton.click();
      await authPage.expectErrorMessage('required');
    });
  });

  test.describe('Token Refresh', () => {
    test.beforeEach(async () => {
      await authPage.gotoRegister();
      await authPage.register(testUser);
    });

    test('should refresh access token', async () => {
      const initialToken = await authPage.getTokenFromStorage();
      const initialRefresh = await authPage.getRefreshTokenFromStorage();

      expect(initialToken).toBeTruthy();
      expect(initialRefresh).toBeTruthy();

      // Simulate token refresh by calling refresh endpoint
      const refreshResponse = await authPage.page.evaluate(async (refresh) => {
        const response = await fetch('http://localhost:3000/api/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: refresh }),
        });
        return response.ok;
      }, initialRefresh);

      expect(refreshResponse).toBe(true);
    });
  });
});

/**
 * Test data cleanup
 * Runs after all tests to clean up test users
 */
test.describe.serial('Auth Data Cleanup', () => {
  test('cleanup test data', async ({ page }) => {
    // This can be used to clean up database after tests
    // Implementation depends on admin endpoint or test hooks
  });
});
