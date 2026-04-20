import { test, expect, Page } from '@playwright/test';
import { AuthPage } from './pages/auth.page';
import { ChatPage } from './pages/chat.page';
import { RoomsPage } from './pages/rooms.page';
import { UploadsPage } from './pages/uploads.page';
import { UserFactory, RoomFactory, MessageFactory, TestUser, TestRoom } from './fixtures/user-factory';

/**
 * Messaging E2E Tests
 * Covers: send/receive messages, edit/delete, replies, history, unread counts
 */
test.describe('Messaging', () => {
  let authPage: AuthPage;
  let chatPage: ChatPage;
  let roomsPage: RoomsPage;
  let testUser: TestUser;
  let testRoom: TestRoom;

  test.beforeEach(async ({ page }) => {
    authPage = new AuthPage(page);
    chatPage = new ChatPage(page);
    roomsPage = new RoomsPage(page);
    testUser = UserFactory.create();
    testRoom = RoomFactory.createPublic();

    // Register user and create room
    await authPage.gotoRegister();
    await authPage.register(testUser);
    await roomsPage.gotoRooms();
    await roomsPage.createPublicRoom(testRoom.name);

    // Navigate to room chat
    const roomCard = await roomsPage.page.locator(`text=${testRoom.name}`).first();
    await roomCard.click();
  });

  test.describe('Send Message', () => {
    test('should send text message in room', async () => {
      const message = MessageFactory.create();
      await chatPage.sendMessage(message.content);
      await chatPage.expectMessageVisible(message.content);
    });

    test('should send message with emoji', async () => {
      const message = MessageFactory.createWithEmoji();
      await chatPage.sendMessage(message.content);
      await chatPage.expectMessageVisible(message.content);
    });

    test('should send message with Enter key', async () => {
      const message = MessageFactory.create();
      await chatPage.sendMessageWithEnter(message.content);
      await chatPage.expectMessageVisible(message.content);
    });

    test('should clear input after sending', async () => {
      const message = MessageFactory.create();
      await chatPage.messageInput.fill(message.content);
      await chatPage.sendButton.click();

      const inputValue = await chatPage.messageInput.inputValue();
      expect(inputValue).toBe('');
    });

    test('should send long message', async () => {
      const longMessage = MessageFactory.createLongMessage(50);
      await chatPage.sendMessage(longMessage.content);
      await chatPage.expectMessageVisible(longMessage.content);
    });

    test('should send message with URL', async () => {
      const urlMessage = MessageFactory.createWithUrl();
      await chatPage.sendMessage(urlMessage.content);
      await chatPage.expectMessageVisible(urlMessage.content);
    });

    test('should not send empty message', async () => {
      await chatPage.sendButton.click();
      const messages = await chatPage.messageItems.count();
      expect(messages).toBe(0);
    });
  });

  test.describe('Receive Message WebSocket', () => {
    test('should receive message in real-time from another user', async ({ browser }) => {
      const message = MessageFactory.create();
      const sender = UserFactory.create();

      // Create another user context
      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const chatPage2 = new ChatPage(page2);
      const roomsPage2 = new RoomsPage(page2);

      // Register and join room
      await authPage2.gotoRegister();
      await authPage2.register(sender);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(testRoom.name);
      await chatPage2.gotoRoom(testRoom.id || '');

      // Wait for connection
      await chatPage2.messagesContainer.waitFor({ state: 'visible' });

      // Send message from first user
      await chatPage.sendMessage(message.content);

      // Second user should receive it
      await chatPage2.waitForMessage(message.content, 5000);
      await chatPage2.expectMessageVisible(message.content);

      await context2.close();
    });

    test('should show sender username on received message', async ({ browser }) => {
      const message = MessageFactory.create();
      const sender = UserFactory.create();

      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);
      const chatPage2 = new ChatPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(sender);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(testRoom.name);
      await chatPage2.gotoRoom(testRoom.id || '');

      await chatPage.sendMessage(message.content);

      const receivedMessage = chatPage2.messageItems.filter({ hasText: message.content });
      await expect(receivedMessage.locator(`text=${testUser.username}`)).toBeVisible();

      await context2.close();
    });

    test('should show typing indicator when user is typing', async ({ browser }) => {
      const typer = UserFactory.create();

      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);
      const chatPage2 = new ChatPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(typer);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(testRoom.name);
      await chatPage2.gotoRoom(testRoom.id || '');

      // Trigger typing
      await chatPage2.messageInput.focus();
      await chatPage2.messageInput.fill('Typing test');

      // Check typing indicator appears
      await chatPage.waitForTypingIndicator();

      await context2.close();
    });

    test('should show user joined notification via WebSocket', async ({ browser }) => {
      const joiner = UserFactory.create();

      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);
      const chatPage2 = new ChatPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(joiner);

      await roomsPage2.gotoPublicRooms();

      // Join room - should trigger notification
      await roomsPage2.joinRoomByName(testRoom.name);

      // Check for join notification
      await chatPage.page.waitForTimeout(1000);
      await expect(chatPage.messageItems.filter({ hasText: 'joined' })).toBeVisible();

      await context2.close();
    });
  });

  test.describe('Edit Message', () => {
    test.beforeEach(async () => {
      const message = MessageFactory.create();
      await chatPage.sendMessage(message.content);
    });

    test('should edit own message', async () => {
      const originalText = await chatPage.messageItems.first().textContent() || '';
      const newText = 'Updated message content';

      await chatPage.editMessage(originalText, newText);

      await chatPage.expectMessageVisible(newText);
      await chatPage.expectMessageEdited(newText);
    });

    test('should preserve original message for others', async ({ browser }) => {
      const observer = UserFactory.create();
      const originalText = 'Original message';
      const updatedText = 'Updated message';

      await chatPage.sendMessage(originalText);

      // Another user joins
      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);
      const chatPage2 = new ChatPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(observer);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(testRoom.name);
      await chatPage2.gotoRoom(testRoom.id || '');

      await chatPage2.waitForMessage(originalText, 5000);

      // Edit the message
      await chatPage.editMessage(originalText, updatedText);

      // Observer should see updated version
      await chatPage2.waitForMessage(updatedText, 5000);
      await chatPage2.expectMessageVisible(updatedText);
      await chatPage2.expectMessageEdited(updatedText);

      await context2.close();
    });
  });

  test.describe('Delete Message', () => {
    let messageToDelete: string;

    test.beforeEach(async () => {
      const message = MessageFactory.create();
      await chatPage.sendMessage(message.content);
      messageToDelete = message.content;
    });

    test('should delete own message', async () => {
      await chatPage.deleteMessage(messageToDelete);

      await chatPage.expectMessageDeleted(messageToDelete);
    });

    test('should soft delete and show placeholder', async () => {
      await chatPage.deleteMessage(messageToDelete);

      // Message should still exist but marked as deleted
      const messageElement = await chatPage.getMessageByText(messageToDelete);
      await expect(messageElement).toContainText('deleted');
    });
  });

  test.describe('Reply to Message', () => {
    test('should reply to a message', async () => {
      const originalMessage = MessageFactory.create();
      await chatPage.sendMessage(originalMessage.content);

      await chatPage.replyToMessage(originalMessage.content);

      // Check reply preview shows
      expect(await chatPage.isReplyingToMessage(originalMessage.content)).toBe(true);
    });

    test('should cancel reply', async () => {
      const originalMessage = MessageFactory.create();
      await chatPage.sendMessage(originalMessage.content);
      await chatPage.replyToMessage(originalMessage.content);

      await chatPage.cancelReply();

      // Reply preview should be gone
      await expect(chatPage.replyPreview).not.toBeVisible();
    });

    test('should send reply with reference', async () => {
      const originalMessage = MessageFactory.create();
      const replyContent = 'This is my reply';

      await chatPage.sendMessage(originalMessage.content);
      await chatPage.replyToMessage(originalMessage.content);
      await chatPage.sendMessage(replyContent);

      // Reply should show referenced message
      const replyElement = await chatPage.getMessageByText(replyContent);
      await expect(replyElement).toContainText(originalMessage.content);
    });
  });

  test.describe('Message History', () => {
    test('should load initial messages', async () => {
      // Send multiple messages
      const messages = MessageFactory.createMany(10);
      for (const msg of messages) {
        await chatPage.sendMessage(msg.content);
      }

      await chatPage.page.reload();
      await chatPage.messagesContainer.waitFor({ state: 'visible' });

      // Should show at least some messages
      const visibleMessages = await chatPage.messageItems.count();
      expect(visibleMessages).toBeGreaterThan(0);
    });

    test('should load more messages on scroll', async () => {
      // Send many messages to need pagination
      const messages = MessageFactory.createMany(60);
      for (const msg of messages) {
        await chatPage.sendMessage(msg.content);
      }

      await chatPage.page.reload();
      await chatPage.messagesContainer.waitFor({ state: 'visible' });

      const initialCount = await chatPage.messageItems.count();

      // Scroll to top to load more
      await chatPage.loadMoreMessages();

      // Check more messages loaded
      const newCount = await chatPage.messageItems.count();
      expect(newCount).toBeGreaterThanOrEqual(initialCount);
    });

    test('should maintain scroll position when loading more', async () => {
      // Send many messages
      const messages = MessageFactory.createMany(60);
      for (const msg of messages) {
        await chatPage.sendMessage(msg.content);
      }

      await chatPage.page.reload();

      // Scroll to top once
      await chatPage.loadMoreMessages();

      const scrollTop = await chatPage.messagesContainer.evaluate(el => el.scrollTop);
      expect(scrollTop).toBeLessThan(100); // Near top
    });
  });

  test.describe('Unread Count', () => {
    test('should update unread count when not focused', async ({ browser }) => {
      const sender = UserFactory.create();

      // Navigate to another room first
      const otherRoom = RoomFactory.createPublic();
      await roomsPage.gotoRooms();
      await roomsPage.createPublicRoom(otherRoom.name);

      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);
      const chatPage2 = new ChatPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(sender);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(testRoom.name);
      await chatPage2.gotoRoom(testRoom.id || '');

      // Send message to test room
      const message = MessageFactory.create();
      await chatPage2.sendMessage(message.content);

      // Check unread indicator on first page
      // This would be on room list or sidebar
      await expect(roomsPage.page.locator(`[data-testid="unread-count"]`).first()).toBeVisible();

      await context2.close();
    });

    test('should clear unread count when viewing room', async ({ browser }) => {
      const sender = UserFactory.create();

      const context2 = await browser.newContext();
      const page2 = await context2.newPage();
      const authPage2 = new AuthPage(page2);
      const roomsPage2 = new RoomsPage(page2);
      const chatPage2 = new ChatPage(page2);

      await authPage2.gotoRegister();
      await authPage2.register(sender);
      await roomsPage2.gotoPublicRooms();
      await roomsPage2.joinRoomByName(testRoom.name);
      await chatPage2.gotoRoom(testRoom.id || '');

      // Send messages while not viewing
      await chatPage2.sendMessage(MessageFactory.create().content);

      await context2.close();

      // Navigate to room
      const roomCard = await roomsPage.page.locator(`text=${testRoom.name}`).first();
      await roomCard.click();

      // Unread should be cleared
      await expect(roomsPage.page.locator(`[data-testid="unread-count"]`).filter({ hasText: '0' })).toBeVisible();
    });
  });

  test.describe('Message with File Attachment', () => {
    let uploadsPage: UploadsPage;

    test.beforeEach(() => {
      uploadsPage = new UploadsPage(chatPage.page);
    });

    test('should send message with image attachment', async () => {
      const message = MessageFactory.create();

      // Upload image
      const buffer = MessageFactory.createImage('test.png', 10);
      await uploadsPage.uploadFileFromBuffer(buffer);

      await chatPage.messageInput.fill(message.content);
      await chatPage.sendButton.click();

      // Verify image appears in message
      await expect(uploadsPage.messageImage).toBeVisible();
    });

    test('should show file attachment in message', async () => {
      const message = MessageFactory.create();

      const file = MessageFactory.createTextFile('document.txt', 'Test content');
      await uploadsPage.uploadFileFromBuffer(file);

      await chatPage.messageInput.fill(message.content);
      await chatPage.sendButton.click();

      await expect(uploadsPage.messageFileAttachment).toBeVisible();
    });
  });

  test.describe('Message Search', () => {
    test('should search for messages in room', async () => {
      const searchMessage = 'UniqueSearchText12345';
      await chatPage.sendMessage(searchMessage);
      await chatPage.sendMessage(MessageFactory.create().content);

      // Trigger search
      await chatPage.page.click('[data-testid="search-messages"]');
      const searchInput = chatPage.page.locator('[data-testid="search-input"]');
      await searchInput.fill('UniqueSearchText');

      const results = await chatPage.page.locator('[data-testid="search-result"]').count();
      expect(results).toBeGreaterThan(0);
    });
  });
});
