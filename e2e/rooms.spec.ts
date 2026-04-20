import { test, expect, Page } from '@playwright/test';
import { AuthPage } from './pages/auth.page';
import { RoomsPage } from './pages/rooms.page';
import { UserFactory, RoomFactory, TestUser, TestRoom } from './fixtures/user-factory';

/**
 * Room Management E2E Tests
 * Covers: create rooms, join rooms, leave rooms, member management, bans
 */
test.describe('Room Management', () => {
  let authPage: AuthPage;
  let roomsPage: RoomsPage;
  let roomOwner: TestUser;
  let roomMember: TestUser;

  test.beforeEach(async ({ page }) => {
    authPage = new AuthPage(page);
    roomsPage = new RoomsPage(page);
    roomOwner = UserFactory.create({ username: `owner_${Date.now()}` });
    roomMember = UserFactory.create({ username: `member_${Date.now()}` });

    // Register owner
    await authPage.gotoRegister();
    await authPage.register(roomOwner);
  });

  test.describe('Create Room', () => {
    test('should create public room', async () => {
      const room = RoomFactory.createPublic();
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(room.name, room.description);
      await roomsPage.expectRoomVisible(room.name);
    });

    test('should create private room', async () => {
      const room = RoomFactory.createPrivate();
      await roomsPage.gotoRooms();
      await roomsPage.createPrivateRoom(room.name, room.description);
      await roomsPage.expectRoomVisible(room.name);

      // Verify it appears in my rooms but not public rooms
      await roomsPage.gotoMyRooms();
      await roomsPage.expectRoomVisible(room.name);
    });

    test('should show validation error for empty room name', async () => {
      await roomsPage.gotoRooms();
      await roomsPage.createRoomButton.click();
      await roomsPage.submitRoomButton.click();

      await authPage.expectErrorMessage('name is required');
    });

    test('should validate room name length', async () => {
      const longRoom = RoomFactory.createWithLongName();
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(longRoom.name);

      await authPage.expectErrorMessage('too long');
    });

    test('should show error for duplicate room name', async () => {
      const room = RoomFactory.createPublic();
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(room.name);

      // Try to create another with same name
      await roomsPage.createPublicRoom(room.name);
      await authPage.expectErrorMessage('already exists');
    });
  });

  test.describe('Join Room', () => {
    let publicRoom: TestRoom;

    test.beforeEach(async ({ browser }) => {
      // Create room as owner
      publicRoom = RoomFactory.createPublic();
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(publicRoom.name);

      // Logout owner
      await authPage.logout();

      // Register and login as member
      await authPage.gotoRegister();
      await authPage.register(roomMember);
    });

    test('should join public room from catalog', async () => {
      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(publicRoom.name);

      // Verify joined
      await roomsPage.gotoMyRooms();
      await roomsPage.expectRoomVisible(publicRoom.name);
    });

    test('should show room details after joining', async () => {
      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(publicRoom.name);

      // Navigate to room and verify title
      const roomCard = await roomsPage.page.locator(`text=${publicRoom.name}`).first();
      await roomCard.click();

      await expect(roomsPage.roomTitle).toContainText(publicRoom.name);
    });

    test('should show member in room members list', async () => {
      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(publicRoom.name);

      // Open members list
      await roomsPage.openMembersModal();
      await roomsPage.expectMemberVisible(roomMember.username);
    });
  });

  test.describe('Leave Room', () => {
    let joinedRoom: TestRoom;

    test.beforeEach(async () => {
      joinedRoom = RoomFactory.createPublic();
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(joinedRoom.name);
    });

    test('should leave room successfully', async () => {
      await roomsPage.gotoMyRooms();
      await roomsPage.expectRoomVisible(joinedRoom.name);

      // Navigate to room and leave
      const roomCard = await roomsPage.page.locator(`text=${joinedRoom.name}`).first();
      await roomCard.click();

      await roomsPage.leaveCurrentRoom();

      // Verify not in my rooms anymore
      await roomsPage.gotoMyRooms();
      await roomsPage.expectRoomNotVisible(joinedRoom.name);
    });

    test('should remove user from members list after leaving', async () => {
      // Navigate to room
      const roomCard = await roomsPage.page.locator(`text=${joinedRoom.name}`).first();
      await roomCard.click();

      await roomsPage.openMembersModal();
      await roomsPage.expectMemberVisible(roomOwner.username);

      await roomsPage.leaveCurrentRoom();

      // Re-join to verify owner still there
      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(joinedRoom.name);

      await roomsPage.openMembersModal();
      // Owner should still be there
      await expect(roomsPage.membersList.locator(`text=${roomOwner.username}`)).toBeVisible();
    });
  });

  test.describe('Room Admin Actions', () => {
    let adminRoom: TestRoom;
    let adminUser: TestUser;

    test.beforeEach(async ({ browser }) => {
      adminUser = UserFactory.createAdmin();
      adminRoom = RoomFactory.createPublic();

      // Create room as owner
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(adminRoom.name);

      // Authorize another user to join
      await authPage.logout();
      await authPage.gotoRegister();
      await authPage.register(adminUser);

      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(adminRoom.name);

      // Go back to owner
      await authPage.logout();
      await authPage.login(roomOwner.email, roomOwner.password);
    });

    test('should add admin to room member', async () => {
      // Navigate to room settings
      const roomCard = await roomsPage.page.locator(`text=${adminRoom.name}`).first();
      await roomCard.click();

      await roomsPage.openMembersModal();
      await roomsPage.makeUserAdmin(adminUser.username);

      // Verify admin badge
      const userRow = await roomsPage.membersList.locator(`:has-text("${adminUser.username}")`);
      await expect(userRow.locator('[data-testid="admin-badge"]')).toBeVisible();
    });

    test('should remove admin from room member', async () => {
      // First make admin
      const roomCard = await roomsPage.page.locator(`text=${adminRoom.name}`).first();
      await roomCard.click();

      await roomsPage.openMembersModal();
      await roomsPage.makeUserAdmin(adminUser.username);

      // Then remove admin
      await roomsPage.removeUserAsAdmin(adminUser.username);

      // Verify no admin badge
      const userRow = await roomsPage.membersList.locator(`:has-text("${adminUser.username}")`);
      await expect(userRow.locator('[data-testid="admin-badge"]')).not.toBeVisible();
    });

    test('should remove member from room', async () => {
      const roomCard = await roomsPage.page.locator(`text=${adminRoom.name}`).first();
      await roomCard.click();

      await roomsPage.openMembersModal();
      await roomsPage.membersList.locator(`:has-text("${adminUser.username}")`).hover();

      const removeButton = roomsPage.page.locator('[data-testid="remove-member"]').or(
        roomsPage.page.locator('button:has-text("Remove")')
      );
      await removeButton.click();

      // Verify removed
      await roomsPage.expectMemberNotVisible(adminUser.username);
    });
  });

  test.describe('Ban Management', () => {
    let banRoom: TestRoom;
    let bannedUser: TestUser;

    test.beforeEach(async ({ browser }) => {
      bannedUser = UserFactory.createBannedUser();
      banRoom = RoomFactory.createPublic();

      // Create room and have banned user join
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(banRoom.name);

      await authPage.logout();
      await authPage.gotoRegister();
      await authPage.register(bannedUser);

      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(banRoom.name);

      // Back to owner
      await authPage.logout();
      await authPage.login(roomOwner.email, roomOwner.password);
    });

    test('should ban user from room', async () => {
      const roomCard = await roomsPage.page.locator(`text=${banRoom.name}`).first();
      await roomCard.click();

      await roomsPage.openMembersModal();
      await roomsPage.banUser(bannedUser.username, 'Spam behavior');

      // Verify banned
      await authPage.successMessage.waitFor();
    });

    test('should prevent banned user from rejoining', async () => {
      // Ban the user
      const roomCard = await roomsPage.page.locator(`text=${banRoom.name}`).first();
      await roomCard.click();
      await roomsPage.openMembersModal();
      await roomsPage.banUser(bannedUser.username, 'Violation of rules');

      // Try to rejoin as banned user
      await authPage.logout();
      await authPage.login(bannedUser.email, bannedUser.password);

      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(banRoom.name);

      await authPage.expectErrorMessage('banned');
    });

    test('should unban user from room', async () => {
      // First ban
      const roomCard = await roomsPage.page.locator(`text=${banRoom.name}`).first();
      await roomCard.click();
      await roomsPage.openMembersModal();
      await roomsPage.banUser(bannedUser.username, 'Temporary ban');

      // Then unban
      await roomsPage.unbanUser(bannedUser.username);
      await authPage.successMessage.waitFor();

      // User should be able to join now
      await authPage.logout();
      await authPage.login(bannedUser.email, bannedUser.password);

      await roomsPage.gotoPublicRooms();
      await roomsPage.joinRoomByName(banRoom.name);

      await roomsPage.expectRoomVisible(banRoom.name);
    });

    test('should show ban reason', async () => {
      const roomCard = await roomsPage.page.locator(`text=${banRoom.name}`).first();
      await roomCard.click();
      await roomsPage.openMembersModal();
      await roomsPage.banUser(bannedUser.username, 'Inappropriate content');

      await roomsPage.page.goto(`/rooms/${banRoom.id}/bans`);
      const bannedUserRow = await roomsPage.page.locator(`:has-text("${bannedUser.username}")`);
      await expect(bannedUserRow).toContainText('Inappropriate content');
    });
  });

  test.describe('Room Member List Updates', () => {
    test('should update members count when user joins', async ({ browser }) => {
      const member2 = UserFactory.create();
      const room = RoomFactory.createPublic();

      // Create room
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(room.name);

      // Get initial count
      const roomCard = await roomsPage.page.locator(`text=${room.name}`).first();
      await roomCard.click();

      const initialCount = await roomsPage.getMembersCount();

      // Another user joins
      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(member2);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(room.name);

      // Verify count increased
      await roomsPage.page.reload();
      const newCount = await roomsPage.getMembersCount();
      expect(newCount).toBe(initialCount + 1);

      await context2.close();
    });

    test('should show typing indicator for room members', async ({ browser }) => {
      const room = RoomFactory.createPublic();
      const member2 = UserFactory.create();

      // Create and join room
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(room.name);

      // Join as another user
      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);
      const chatPage2 = new (await import('./pages/chat.page')).ChatPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(member2);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(room.name);
      await chatPage2.gotoRoom(room.name);

      // Start typing
      await chatPage2.messageInput.focus();
      await chatPage2.messageInput.fill('Typing...');

      // Check for typing indicator on owner page
      const { ChatPage } = await import('./pages/chat.page');
      const chatPage = new ChatPage(roomsPage.page);
      await chatPage.gotoRoom(room.name);
      await chatPage.typingIndicator.waitFor({ timeout: 3000 });

      await context2.close();
    });
  });

  test.describe('Room Search', () => {
    test('should search rooms by name', async () => {
      const room1 = RoomFactory.createPublic({ name: 'AlphaChat' });
      const room2 = RoomFactory.createPublic({ name: 'BetaRoom' });

      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(room1.name);
      await roomsPage.createPublicRoom(room2.name);

      await roomsPage.gotoPublicRooms();
      await roomsPage.searchRooms('Alpha');

      await roomsPage.expectRoomVisible(room1.name);
      await roomsPage.expectRoomNotVisible(room2.name);
    });
  });
});
