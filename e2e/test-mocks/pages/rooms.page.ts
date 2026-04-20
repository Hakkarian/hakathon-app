import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object for Room Management
 */
export class RoomsPage {
  readonly page: Page;
  readonly createRoomButton: Locator;
  readonly roomNameInput: Locator;
  readonly roomDescriptionInput: Locator;
  readonly isPrivateToggle: Locator;
  readonly submitRoomButton: Locator;
  readonly publicRoomsList: Locator;
  readonly myRoomsList: Locator;
  readonly joinRoomButton: Locator;
  readonly leaveRoomButton: Locator;
  readonly roomTitle: Locator;
  readonly membersList: Locator;
  readonly makeAdminButton: Locator;
  readonly removeAdminButton: Locator;
  readonly banUserButton: Locator;
  readonly unbanUserButton: Locator;
  readonly deleteRoomButton: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;
  readonly searchInput: Locator;
  readonly membersCount: Locator;

  constructor(page: Page) {
    this.page = page;
    this.createRoomButton = page.locator('[data-testid="create-room-button"]').or(page.locator('button:has-text("Create Room")'));
    this.roomNameInput = page.locator('[data-testid="room-name-input"]').or(page.locator('input[name="name"]'));
    this.roomDescriptionInput = page.locator('[data-testid="room-description-input"]').or(page.locator('textarea[name="description"]'));
    this.isPrivateToggle = page.locator('[data-testid="private-toggle"]').or(page.locator('input[type="checkbox"][name="isPrivate"]'));
    this.submitRoomButton = page.locator('[data-testid="submit-room"]').or(page.locator('button[type="submit"]:has-text("Create")'));
    this.publicRoomsList = page.locator('[data-testid="public-rooms-list"]').or(page.locator('.public-rooms'));
    this.myRoomsList = page.locator('[data-testid="my-rooms-list"]').or(page.locator('.my-rooms'));
    this.joinRoomButton = page.locator('[data-testid="join-room"]').or(page.locator('button:has-text("Join")'));
    this.leaveRoomButton = page.locator('[data-testid="leave-room"]').or(page.locator('button:has-text("Leave")'));
    this.roomTitle = page.locator('[data-testid="room-title"]').or(page.locator('h1.room-title'));
    this.membersList = page.locator('[data-testid="members-list"]').or(page.locator('.members-list'));
    this.makeAdminButton = page.locator('[data-testid="make-admin"]').or(page.locator('button:has-text("Make Admin")'));
    this.removeAdminButton = page.locator('[data-testid="remove-admin"]').or(page.locator('button:has-text("Remove Admin")'));
    this.banUserButton = page.locator('[data-testid="ban-user"]').or(page.locator('button:has-text("Ban")'));
    this.unbanUserButton = page.locator('[data-testid="unban-user"]').or(page.locator('button:has-text("Unban")'));
    this.deleteRoomButton = page.locator('[data-testid="delete-room"]').or(page.locator('button:has-text("Delete Room")'));
    this.confirmButton = page.locator('[data-testid="confirm-delete"]').or(page.locator('button:has-text("Confirm")'));
    this.cancelButton = page.locator('[data-testid="cancel-delete"]').or(page.locator('button:has-text("Cancel")'));
    this.searchInput = page.locator('[data-testid="room-search"]').or(page.locator('input[placeholder*="search" i]'));
    this.membersCount = page.locator('[data-testid="members-count"]').or(page.locator('.members-count'));
  }

  async gotoRooms(): Promise<void> {
    await this.page.goto('/rooms');
  }

  async gotoPublicRooms(): Promise<void> {
    await this.page.goto('/rooms/public');
  }

  async gotoMyRooms(): Promise<void> {
    await this.page.goto('/rooms/my');
  }

  async gotoRoom(roomId: string): Promise<void> {
    await this.page.goto(`/rooms/${roomId}`);
  }

  async createPublicRoom(name: string, description?: string): Promise<void> {
    await this.createRoomButton.click();
    await this.roomNameInput.fill(name);
    if (description) {
      await this.roomDescriptionInput.fill(description);
    }
    // Ensure private toggle is off
    const isChecked = await this.isPrivateToggle.isChecked().catch(() => false);
    if (isChecked) {
      await this.isPrivateToggle.click();
    }
    await this.submitRoomButton.click();
  }

  async createPrivateRoom(name: string, description?: string): Promise<void> {
    await this.createRoomButton.click();
    await this.roomNameInput.fill(name);
    if (description) {
      await this.roomDescriptionInput.fill(description);
    }
    // Enable private toggle
    const isChecked = await this.isPrivateToggle.isChecked().catch(() => false);
    if (!isChecked) {
      await this.isPrivateToggle.click();
    }
    await this.submitRoomButton.click();
  }

  async joinRoomByName(roomName: string): Promise<void> {
    const roomCard = this.page.locator(`[data-testid="room-card"]:has-text("${roomName}")`).or(
      this.page.locator(`.room-card:has-text("${roomName}")`)
    );
    await roomCard.locator('..').locator(this.joinRoomButton).click();
  }

  async joinFirstAvailableRoom(): Promise<string> {
    await this.gotoPublicRooms();
    await this.publicRoomsList.waitFor({ state: 'visible' });
    const firstJoinButton = this.joinRoomButton.first();
    const roomCard = this.page.locator(`[data-testid="room-card"]`).first();
    const roomName = await roomCard.locator('[data-testid="room-name"]').textContent() || 'Unknown Room';
    await firstJoinButton.click();
    return roomName;
  }

  async leaveCurrentRoom(): Promise<void> {
    await this.leaveRoomButton.click();
    await this.confirmButton.click();
  }

  async openRoomSettings(): Promise<void> {
    const settingsButton = this.page.locator('[data-testid="room-settings"]').or(
      page.locator('button[aria-label="Settings"]')
    );
    await settingsButton.click();
  }

  async openMembersModal(): Promise<void> {
    await this.membersCount.click();
    await this.membersList.waitFor({ state: 'visible' });
  }

  async makeUserAdmin(username: string): Promise<void> {
    const userRow = this.membersList.locator(`:has-text("${username}")`);
    await userRow.locator(this.makeAdminButton).click();
  }

  async removeUserAsAdmin(username: string): Promise<void> {
    const userRow = this.membersList.locator(`:has-text("${username}")`);
    await userRow.locator(this.removeAdminButton).click();
  }

  async banUser(username: string, reason?: string): Promise<void> {
    const userRow = this.membersList.locator(`:has-text("${username}")`);
    await userRow.locator(this.banUserButton).click();
    if (reason) {
      const reasonInput = this.page.locator('[data-testid="ban-reason"]').or(page.locator('input[placeholder*="reason"]'));
      await reasonInput.fill(reason);
      await this.confirmButton.click();
    }
  }

  async unbanUser(username: string): Promise<void> {
    await this.page.goto(this.page.url() + '/bans');
    const bannedUserRow = this.page.locator(`[data-testid="banned-user"]:has-text("${username}")`);
    await bannedUserRow.locator(this.unbanUserButton).click();
  }

  async deleteRoom(): Promise<void> {
    await this.openRoomSettings();
    await this.deleteRoomButton.click();
    await this.confirmButton.click();
  }

  async searchRooms(query: string): Promise<void> {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(300); // Debounce
  }

  async expectRoomVisible(roomName: string): Promise<void> {
    const roomElement = this.page.locator(`text=${roomName}`);
    await expect(roomElement).toBeVisible();
  }

  async expectRoomNotVisible(roomName: string): Promise<void> {
    const roomElement = this.page.locator(`text=${roomName}`);
    await expect(roomElement).not.toBeVisible();
  }

  async expectMemberVisible(username: string): Promise<void> {
    await expect(this.membersList.locator(`text=${username}`)).toBeVisible();
  }

  async expectMemberNotVisible(username: string): Promise<void> {
    await expect(this.membersList.locator(`text=${username}`)).not.toBeVisible();
  }

  async getMembersCount(): Promise<number> {
    const text = await this.membersCount.textContent();
    const match = text?.match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }
}
