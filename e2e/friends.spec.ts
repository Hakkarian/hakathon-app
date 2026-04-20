import { test, expect } from '@playwright/test';
import { AuthPage } from './pages/auth.page';
import { FriendsPage } from './pages/friends.page';
import { RoomsPage } from './pages/rooms.page';
import { ChatPage } from './pages/chat.page';
import { UserFactory, TestUser } from './fixtures/user-factory';

/**
 * Friends System E2E Tests
 * Covers: friend requests, accept/reject, block, presence status
 */
test.describe('Friends System', () => {
  let authPage: AuthPage;
  let friendsPage: FriendsPage;
  let roomsPage: RoomsPage;
  let userA: TestUser;
  let userB: TestUser;

  test.beforeEach(async ({ page }) => {
    authPage = new AuthPage(page);
    friendsPage = new FriendsPage(page);
    roomsPage = new RoomsPage(page);
    userA = UserFactory.create();
    userB = UserFactory.create();

    // Register user A
    await authPage.gotoRegister();
    await authPage.register(userA);
  });

  test.describe('Send Friend Request', () => {
    test('should send friend request by username', async ({ browser }) => {
      // Create user B in separate context
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      // User A sends request to User B
      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);

      // Verify success message
      await expect(authPage.successMessage).toBeVisible();

      await contextB.close();
    });

    test('should show error when sending request to non-existent user', async () => {
      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest('nonexistent_user_xyz123');
      await authPage.expectErrorMessage('not found');
    });

    test('should show error when sending request to self', async () => {
      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userA.username);
      await authPage.expectErrorMessage('cannot friend yourself');
    });

    test('should show error when sending duplicate request', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);
      await authPage.successMessage.waitFor();

      // Try to send again
      await friendsPage.sendFriendRequest(userB.username);
      await authPage.expectErrorMessage('already sent');

      await contextB.close();
    });

    test('should include optional message in request', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username, 'Hey! Let us connect!');

      // User B checks for message
      await authPageB.login(userB.email, userB.password);
      await friendsPageB.gotoPendingRequests();

      const requestRow = await friendsPageB.pendingRequests.locator(`:has-text("${userA.username}")`);
      await expect(requestRow).toContainText('Hey! Let us connect!');

      await contextB.close();
    });
  });

  test.describe('Accept Friend Request', () => {
    test.beforeEach(async ({ browser }) => {
      // Setup: User A sends request to User B
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);

      await contextB.close();
    });

    test('should accept friend request', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      // Both should see each other as friends
      await friendsPageB.gotoFriends();
      await friendsPageB.expectFriendVisible(userA.username);

      await contextB.close();

      // Verify on User A side
      await friendsPage.gotoFriends();
      await friendsPage.expectFriendVisible(userB.username);
    });

    test('should remove request after accepting', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      // Request should be gone from pending
      await friendsPageB.gotoPendingRequests();
      await expect(friendsPageB.pendingRequests.locator(`:has-text("${userA.username}")`)).not.toBeVisible();

      await contextB.close();
    });

    test('should create DM room after accepting', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);
      const roomsPageB = new RoomsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      // Verify DM room exists
      await roomsPageB.gotoMyRooms();
      const dmRoom = await roomsPageB.page.locator(`:has-text("${userA.username}")`).count();
      expect(dmRoom).toBeGreaterThan(0);

      await contextB.close();
    });
  });

  test.describe('Reject Friend Request', () => {
    test.beforeEach(async ({ browser }) => {
      // Setup: User A sends request to User B
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);

      await contextB.close();
    });

    test('should reject friend request', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.rejectFriendRequest(userA.username);

      await expect(authPageB.successMessage).toBeVisible();

      // Request should be gone
      await friendsPageB.gotoPendingRequests();
      await expect(friendsPageB.pendingRequests.locator(`:has-text("${userA.username}")`)).not.toBeVisible();

      await contextB.close();
    });

    test('should not show rejected user as friend', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.rejectFriendRequest(userA.username);

      await friendsPageB.gotoFriends();
      await expect(friendsPageB.friendsList.locator(`:has-text("${userA.username}")`)).not.toBeVisible();

      await contextB.close();

      // User A should not see User B either
      await friendsPage.gotoFriends();
      await expect(friendsPage.friendsList.locator(`:has-text("${userB.username}")`)).not.toBeVisible();
    });

    test('should allow resending after rejection', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.rejectFriendRequest(userA.username);

      await contextB.close();

      // User A can send again
      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);
      await authPage.successMessage.waitFor();
    });
  });

  test.describe('Block User', () => {
    test.beforeEach(async ({ browser }) => {
      // Setup: User A and User B are friends
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);

      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      await contextB.close();
    });

    test('should block user', async () => {
      await friendsPage.gotoFriends();
      await friendsPage.blockUser(userB.username);

      await authPage.successMessage.waitFor();
      await friendsPage.gotoBlockedUsers();
      await friendsPage.expectBlockedUserVisible(userB.username);
    });

    test('should remove friend when blocking', async () => {
      await friendsPage.gotoFriends();
      await friendsPage.blockUser(userB.username);

      // Should not be in friends list
      await friendsPage.gotoFriends();
      await expect(friendsPage.friendsList.locator(`:has-text("${userB.username}")`)).not.toBeVisible();
    });

    test('should prevent blocked user from sending friend request', async ({ browser }) => {
      await friendsPage.gotoFriends();
      await friendsPage.blockUser(userB.username);

      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoFriends();
      await friendsPageB.sendFriendRequest(userA.username);
      await authPageB.expectErrorMessage('blocked');

      await contextB.close();
    });

    test('should unblock user', async () => {
      await friendsPage.gotoFriends();
      await friendsPage.blockUser(userB.username);

      await friendsPage.gotoBlockedUsers();
      await friendsPage.unblockUser(userB.username);

      await authPage.successMessage.waitFor();
      await friendsPage.gotoBlockedUsers();
      await expect(friendsPage.blockedUsersList.locator(`:has-text("${userB.username}")`)).not.toBeVisible();
    });

    test('should allow friendship after unblock', async ({ browser }) => {
      await friendsPage.gotoFriends();
      await friendsPage.blockUser(userB.username);
      await friendsPage.gotoBlockedUsers();
      await friendsPage.unblockUser(userB.username);

      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);
      await friendsPageB.gotoFriends();
      await friendsPageB.sendFriendRequest(userA.username);

      // Should succeed now
      await authPageB.successMessage.waitFor();

      await contextB.close();
    });
  });

  test.describe('Friend Presence Status', () => {
    test('should show online status when user is online', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      // User B is now online
      await friendsPage.gotoFriends();
      await friendsPage.waitForStatusChange(userB.username, 'ONLINE', 5000);

      await contextB.close();
    });

    test('should show offline status when user disconnects', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      // Wait for online
      await friendsPage.gotoFriends();
      await friendsPage.waitForStatusChange(userB.username, 'ONLINE', 5000);

      // User B disconnects
      await contextB.close();

      // Wait for offline
      await friendsPage.waitForStatusChange(userB.username, 'OFFLINE', 10000);
    });

    test('should show AFK status after inactivity', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      // Simulate AFK by triggering status change (if available)
      await authPageB.page.evaluate(() => {
        // Trigger AFK status
        (window as any).socket?.emit('user:status', { status: 'AFK' });
      });

      await friendsPage.gotoFriends();
      await friendsPage.waitForStatusChange(userB.username, 'AFK', 5000);

      await contextB.close();
    });

    test('should update status in real-time', async ({ browser }) => {
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();
      const authPageB = new AuthPage(pageB);
      const friendsPageB = new FriendsPage(pageB);

      await authPageB.gotoRegister();
      await authPageB.register(userB);

      await friendsPage.gotoFriends();
      await friendsPage.sendFriendRequest(userB.username);
      await friendsPageB.gotoPendingRequests();
      await friendsPageB.acceptFriendRequest(userA.username);

      // User B goes AFK
      await authPageB.page.evaluate(() => {
        (window as any).socket?.emit('user:status', { status: 'AFK' });
      });

      await friendsPage.gotoFriends();
      await friendsPage.waitForStatusChange(userB.username, 'AFK', 5000);

      // User B comes back online
      await authPageB.page.evaluate(() => {
        (window as any).socket?.emit('user:status', { status: 'ONLINE' });
      });

      await friendsPage.waitForStatusChange(userB.username, 'ONLINE', 5000);

      await contextB.close();
    });
  });

  test.describe('Friend Count Management', () => {
    test('should show correct friend count', async ({ browser }) => {
      const friends = UserFactory.createFriendsList(3);

      for (const friend of friends) {
        const context = await browser.newContext();
        const page = await context.newPage();
        const auth = new AuthPage(page);
        const friendsP = new FriendsPage(page);

        await auth.gotoRegister();
        await auth.register(friend);

        await friendsPage.gotoFriends();
        await friendsPage.sendFriendRequest(friend.username);
        await friendsP.gotoPendingRequests();
        await friendsP.acceptFriendRequest(userA.username);

        await context.close();
      }

      await friendsPage.gotoFriends();
      const count = await friendsPage.getFriendsCount();
      expect(count).toBe(3);
    });
  });
});
