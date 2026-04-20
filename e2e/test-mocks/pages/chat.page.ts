import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object for Chat/Messaging functionality
 */
export class ChatPage {
  readonly page: Page;
  readonly messageInput: Locator;
  readonly sendButton: Locator;
  readonly messagesContainer: Locator;
  readonly messageItems: Locator;
  readonly editMessageButton: Locator;
  readonly deleteMessageButton: Locator;
  readonly replyButton: Locator;
  readonly replyPreview: Locator;
  readonly cancelReplyButton: Locator;
  readonly editInput: Locator;
  readonly saveEditButton: Locator;
  readonly cancelEditButton: Locator;
  readonly attachmentButton: Locator;
  readonly fileInput: Locator;
  readonly filePreview: Locator;
  readonly removeAttachmentButton: Locator;
  readonly scrollToBottomButton: Locator;
  readonly unreadCountBadge: Locator;
  readonly typingIndicator: Locator;
  readonly loadMoreButton: Locator;
  readonly messageTimestamp: Locator;

  constructor(page: Page) {
    this.page = page;
    this.messageInput = page.locator('[data-testid="message-input"]').or(page.locator('textarea[placeholder*="message" i]'));
    this.sendButton = page.locator('[data-testid="send-message"]').or(page.locator('button[type="submit"]:has-text("Send")'));
    this.messagesContainer = page.locator('[data-testid="messages-container"]').or(page.locator('.messages-scroll-area'));
    this.messageItems = page.locator('[data-testid="message-item"]').or(page.locator('.message-item'));
    this.editMessageButton = page.locator('[data-testid="edit-message"]').or(page.locator('button[aria-label="Edit"], button:has-text("Edit")'));
    this.deleteMessageButton = page.locator('[data-testid="delete-message"]').or(page.locator('button[aria-label="Delete"], button:has-text("Delete")'));
    this.replyButton = page.locator('[data-testid="reply-message"]').or(page.locator('button[aria-label="Reply"], button:has-text("Reply")'));
    this.replyPreview = page.locator('[data-testid="reply-preview"]').or(page.locator('.reply-preview'));
    this.cancelReplyButton = page.locator('[data-testid="cancel-reply"]').or(page.locator('button[aria-label="Cancel reply"]'));
    this.editInput = page.locator('[data-testid="edit-input"]').or(page.locator('.edit-message-input'));
    this.saveEditButton = page.locator('[data-testid="save-edit"]').or(page.locator('button:has-text("Save")'));
    this.cancelEditButton = page.locator('[data-testid="cancel-edit"]').or(page.locator('button:has-text("Cancel")'));
    this.attachmentButton = page.locator('[data-testid="attachment-button"]').or(page.locator('button[aria-label*="attach" i], button[aria-label*="file" i]'));
    this.fileInput = page.locator('[data-testid="file-input"]').or(page.locator('input[type="file"]'));
    this.filePreview = page.locator('[data-testid="file-preview"]').or(page.locator('.file-preview'));
    this.removeAttachmentButton = page.locator('[data-testid="remove-attachment"]').or(page.locator('button[aria-label*="remove" i]'));
    this.scrollToBottomButton = page.locator('[data-testid="scroll-to-bottom"]').or(page.locator('button:has-text("Scroll")'));
    this.unreadCountBadge = page.locator('[data-testid="unread-count"]').or(page.locator('.unread-badge'));
    this.typingIndicator = page.locator('[data-testid="typing-indicator"]').or(page.locator('.typing-indicator'));
    this.loadMoreButton = page.locator('[data-testid="load-more"]').or(page.locator('button:has-text("Load more")'));
    this.messageTimestamp = page.locator('[data-testid="message-timestamp"]').or(page.locator('.message-time'));
  }

  async gotoRoom(roomId: string): Promise<void> {
    await this.page.goto(`/rooms/${roomId}`);
  }

  async sendMessage(content: string): Promise<void> {
    await this.messageInput.fill(content);
    await this.sendButton.click();
  }

  async sendMessageWithEnter(content: string): Promise<void> {
    await this.messageInput.fill(content);
    await this.messageInput.press('Enter');
  }

  async getMessages(): Promise<Locator[]> {
    await this.messagesContainer.waitFor({ state: 'visible' });
    return await this.messageItems.all();
  }

  async getLastMessage(): Promise<Locator> {
    await this.messagesContainer.waitFor({ state: 'visible' });
    return this.messageItems.last();
  }

  async getMessageByText(text: string): Promise<Locator> {
    return this.messageItems.filter({ hasText: text });
  }

  async editMessage(oldText: string, newText: string): Promise<void> {
    const message = this.messageItems.filter({ hasText: oldText });
    await message.hover();
    await message.locator(this.editMessageButton).click();
    await this.editInput.fill(newText);
    await this.saveEditButton.click();
  }

  async deleteMessage(text: string): Promise<void> {
    const message = this.messageItems.filter({ hasText: text });
    await message.hover();
    await message.locator(this.deleteMessageButton).click();
    // Handle confirmation dialog if present
    const confirmDialog = this.page.locator('[data-testid="confirm-delete-modal"]').or(this.page.locator('.confirm-dialog'));
    if (await confirmDialog.isVisible().catch(() => false)) {
      await confirmDialog.locator('button:has-text("Delete")').click();
    }
  }

  async replyToMessage(text: string): Promise<void> {
    const message = this.messageItems.filter({ hasText: text });
    await message.hover();
    await message.locator(this.replyButton).click();
  }

  async cancelReply(): Promise<void> {
    await this.cancelReplyButton.click();
  }

  async isReplyingToMessage(text: string): Promise<boolean> {
    const previewText = await this.replyPreview.textContent();
    return previewText?.includes(text) ?? false;
  }

  async uploadFile(filePath: string): Promise<void> {
    // Click to open file picker or set files directly
    const input = this.fileInput;
    await input.setInputFiles(filePath);
  }

  async uploadImage(filePath: string): Promise<void> {
    await this.uploadFile(filePath);
  }

  async removeAttachment(): Promise<void> {
    await this.removeAttachmentButton.click();
  }

  async scrollToBottom(): Promise<void> {
    await this.scrollToBottomButton.click();
  }

  async scrollToTop(): Promise<void> {
    await this.messagesContainer.evaluate(el => el.scrollTop = 0);
  }

  async loadMoreMessages(): Promise<void> {
    await this.scrollToTop();
    if (await this.loadMoreButton.isVisible().catch(() => false)) {
      await this.loadMoreButton.click();
    }
  }

  async getUnreadCount(): Promise<number> {
    const text = await this.unreadCountBadge.textContent();
    constmatch = text?.match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }

  async waitForTypingIndicator(): Promise<void> {
    await expect(this.typingIndicator).toBeVisible();
  }

  async waitForTypingIndicatorToDisappear(): Promise<void> {
    await expect(this.typingIndicator).not.toBeVisible();
  }

  async expectMessageVisible(text: string): Promise<void> {
    await expect(this.messageItems.filter({ hasText: text })).toBeVisible();
  }

  async expectMessageNotVisible(text: string): Promise<void> {
    await expect(this.messageItems.filter({ hasText: text })).not.toBeVisible();
  }

  async expectMessageCount(expectedCount: number): Promise<number> {
    await expect(this.messageItems).toHaveCount(expectedCount);
    return expectedCount;
  }

  async expectMessageEdited(text: string): Promise<void> {
    const message = this.messageItems.filter({ hasText: text });
    await expect(message.locator('.edited-indicator')).toBeVisible();
  }

  async expectMessageDeleted(text: string): Promise<void> {
    const message = this.messageItems.filter({ hasText: text });
    await expect(message).toContainText('deleted');
  }

  async waitForMessage(text: string, timeout = 5000): Promise<void> {
    await this.page.waitForSelector(`text=${text}`, { timeout });
  }
}
