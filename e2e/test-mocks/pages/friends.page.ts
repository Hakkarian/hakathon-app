import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object for Friends System
 */
export class FriendsPage {
  readonly page: Page;
  readonly addFriendButton: Locator;
  readonly usernameInput: Locator;
  readonly messageInput: Locator;
  readonly sendRequestButton: Locator;
  readonly friendsList: Locator;
  readonly pendingRequests: Locator;
  readonly acceptButton: Locator;
  readonly rejectButton: Locator;
  readonly blockButton: Locator;
  readonly unblockButton: Locator;
  readonly removeFriendButton: Locator;
  readonly searchInput: Locator;
  readonly onlineFriends: Locator;
  readonly offlineFriends: Locator;
  readonly afkFriends: Locator;
  readonly friendCard: Locator;
  readonly blockedUsersList: Locator;
  readonly statusIndicator: Locator;
  readonly dmButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.addFriendButton = page.locator('[data-testid="add-friend-button"]').or(page.locator('button:has-text("Add Friend")'));
    this.usernameInput = page.locator('[data-testid="friend-username-input"]').or(page.locator('input[placeholder*="username" i]'));
    this.messageInput = page.locator('[data-testid="friend-request-message"]').or(page.locator('textarea[placeholder*="message" i]'));
    this.sendRequestButton = page.locator('[data-testid="send-request"]').or(page.locator('button:has-text("Send Request")'));
    this.friendsList = page.locator('[data-testid="friends-list"]').or(page.locator('.friends-list'));
    this.pendingRequests = page.locator('[data-testid="pending-requests"]').or(page.locator('.pending-requests'));
    this.acceptButton = page.locator('[data-testid="accept-request"]').or(page.locator('button:has-text("Accept")'));
    this.rejectButton = page.locator('[data-testid="reject-request"]').or(page.locator('button:has-text("Reject")'));
    this.blockButton = page.locator('[data-testid="block-user"]').or(page.locator('button:has-text("Block")'));
    this.unblockButton = page.locator('[data-testid="unblock-user"]').or(page.locator('button:has-text("Unblock")'));
    this.removeFriendButton = page.locator('[data-testid="remove-friend"]').or(page.locator('button:has-text("Remove")'));
    this.searchInput = page.locator('[data-testid="search-friends"]').or(page.locator('input[placeholder*="search" i]'));
    this.onlineFriends = page.locator('[data-testid="online-friends"]').or(page.locator('.online-friends'));
    this.offlineFriends = page.locator('[data-testid="offline-friends"]').or(page.locator('.offline-friends'));
    this.afkFriends = page.locator('[data-testid="afk-friends"]').or(page.locator('.afk-friends'));
    this.friendCard = page.locator('[data-testid="friend-card"]').or(page.locator('.friend-card'));
    this.blockedUsersList = page.locator('[data-testid="blocked-users"]').or(page.locator('.blocked-users'));
    this.statusIndicator = page.locator('[data-testid="status-indicator"]').or(page.locator('.status-indicator'));
    this.dmButton = page.locator('[data-testid="dm-button"]').or(page.locator('button:has-text("Message")'));
  }

  async gotoFriends(): Promise<void> {
    await this.page.goto('/friends');
  }

  async gotoPendingRequests(): Promise<void> {
    await this.page.goto('/friends/pending');
  }

  async gotoBlockedUsers(): Promise<void> {
    await this.page.goto('/friends/blocked');
  }

  async sendFriendRequest(username: string, message?: string): Promise<void> {
    await this.addFriendButton.click();
    await this.usernameInput.fill(username);
    if (message) {
      await this.messageInput.fill(message);
    }
    await this.sendRequestButton.click();
  }

  async acceptFriendRequest(username: string): Promise<void> {
    await this.gotoPendingRequests();
    const request = this.pendingRequests.locator(`:has-text("${username}")`);
    await request.locator(this.acceptButton).click();
  }

  async rejectFriendRequest(username: string): Promise<void> {
    await this.gotoPendingRequests();
    const request = this.pendingRequests.locator(`:has-text("${username}")`);
    await request.locator(this.rejectButton).click();
  }

  async blockUser(username: string): Promise<void> {
    await this.gotoFriends();
    const friend = this.friendsList.locator(`:has-text("${username}")`);
    await friend.hover();
    await friend.locator(this.blockButton).click();
  }

  async unblockUser(username: string): Promise<void> {
    await this.gotoBlockedUsers();
    const blocked = this.blockedUsersList.locator(`:has-text("${username}")`);
    await blocked.locator(this.unblockButton).click();
  }

  async removeFriend(username: string): Promise<void> {
    await this.gotoFriends();
    const friend = this.friendsList.locator(`:has-text("${username}")`);
    await friend.hover();
    await friend.locator(this.removeFriendButton).click();
  }

  async openDM(username: string): Promise<void> {
    await this.gotoFriends();
    const friend = this.friendCard.filter({ hasText: username });
    await friend.locator(this.dmButton).click();
  }

  async searchFriends(query: string): Promise<void> {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(300);
  }

  async getFriendStatus(username: string): Promise<'ONLINE' | 'OFFLINE' | 'AFK'> {
    const friend = this.friendCard.filter({ hasText: username });
    const indicator = friend.locator(this.statusIndicator);
    const className = await indicator.getAttribute('class');
    if (className?.includes('online')) return 'ONLINE';
    if (className?.includes('afk')) return 'AFK';
    return 'OFFLINE';
  }

  async expectFriendVisible(username: string): Promise<void> {
    await expect(this.friendCard.filter({ hasText: username })).toBeVisible();
  }

  async expectFriendNotVisible(username: string): Promise<void> {
    await expect(this.friendCard.filter({ hasText: username })).not.toBeVisible();
  }

  async expectPendingRequestVisible(username: string): Promise<void> {
    await expect(this.pendingRequests.locator(`:has-text("${username}")`)).toBeVisible();
  }

  async expectBlockedUserVisible(username: string): Promise<void> {
    await expect(this.blockedUsersList.locator(`:has-text("${username}")`)).toBeVisible();
  }

  async waitForStatusChange(username: string, status: 'ONLINE' | 'OFFLINE' | 'AFK', timeout = 5000): Promise<void> {
    await this.page.waitForFunction(
      ({ user, expectedStatus }: { user: string; expectedStatus: string }) => {
        const cards = document.querySelectorAll('[data-testid="friend-card"]');
        for (const card of cards) {
          if (card.textContent?.includes(user)) {
            const indicator = card.querySelector('[data-testid="status-indicator"]');
            return indicator?.classList.contains(expectedStatus.toLowerCase());
          }
        }
        return false;
      },
      { user: username, expectedStatus: status },
      { timeout }
    );
  }

  async getFriendsCount(): Promise<number> {
    return await this.friendCard.count();
  }

  async getOnlineFriendsCount(): Promise<number> {
    return await this.onlineFriends.locator(this.friendCard).count();
  }
}
