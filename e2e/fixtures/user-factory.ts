// Try to import faker, fall back to mock if not available
let faker: any;
try {
  faker = require('@faker-js/faker').faker;
} catch {
  faker = require('../test-mocks/faker-mock').faker;
}

/**
 * Test user data structure
 */
export interface TestUser {
  email: string;
  username: string;
  password: string;
  displayName?: string;
  id?: string;
}

/**
 * Factory for creating test users with unique data
 * Ensures test isolation by generating unique usernames/emails
 */
export class UserFactory {
  private static counter = 0;

  static create(overrides: Partial<TestUser> = {}): TestUser {
    this.counter++;
    const uniqueId = Date.now().toString(36) + this.counter;

    return {
      email: overrides.email || `test_${uniqueId}@example.com`,
      username: overrides.username || this.generateUsername(uniqueId),
      password: overrides.password || this.generatePassword(),
      displayName: overrides.displayName || faker.person.fullName(),
      ...overrides,
    };
  }

  static createMany(count: number): TestUser[] {
    return Array.from({ length: count }, () => this.create());
  }

  static createBatch(prefix: string, count: number): TestUser[] {
    return Array.from({ length: count }, (_, i) =>
      this.create({ username: `${prefix}_user_${i + 1}` })
    );
  }

  private static generateUsername(uniqueId: string): string {
    const adjective = faker.word.adjective({ length: { max: 7 } });
    const noun = faker.word.noun({ length: { max: 7 } });
    return `${adjective}_${noun}_${uniqueId.slice(-4)}`.toLowerCase().replace(/[^a-z0-9_]/g, '');
  }

  private static generatePassword(): string {
    // Generate secure password: uppercase, lowercase, number, special char, 12+ chars
    const uppercase = faker.string.alpha({ length: 1, casing: 'upper' });
    const lowercase = faker.string.alpha({ length: 1, casing: 'lower' });
    const number = faker.string.numeric(1);
    const special = '@#$%^&*'[Math.floor(Math.random() * 7)];
    const rest = faker.string.alphanumeric(9);

    return `${uppercase}${lowercase}${number}${special}${rest}`;
  }

  /**
   * Create user with weak password for testing validation
   */
  static createWithWeakPassword(): TestUser {
    return this.create({ password: 'weak' });
  }

  /**
   * Create user with invalid email for testing validation
   */
  static createWithInvalidEmail(): TestUser {
    return this.create({ email: 'invalid-email-format' });
  }

  /**
   * Create user with short username for testing validation
   */
  static createWithShortUsername(): TestUser {
    return this.create({ username: 'ab' });
  }

  /**
   * Create a room member for testing
   */
  static createRoomMember(): TestUser {
    return this.create({
      username: `member_${faker.string.alphanumeric(6).toLowerCase()}`,
    });
  }

  /**
   * Create a banned user for testing
   */
  static createBannedUser(): TestUser {
    return this.create({
      username: `banned_${faker.string.alphanumeric(6).toLowerCase()}`,
    });
  }

  /**
   * Create admin user for testing
   */
  static createAdmin(): TestUser {
    return this.create({
      username: `admin_${faker.string.alphanumeric(6).toLowerCase()}`,
      displayName: `Admin ${faker.person.lastName()}`,
    });
  }

  /**
   * Generate friends list for testing
   */
  static createFriendsList(count: number): TestUser[] {
    return this.createBatch('friend', count);
  }
}

/**
 * Test room data structure
 */
export interface TestRoom {
  id?: string;
  name: string;
  description?: string;
  isPrivate: boolean;
  ownerId?: string;
}

/**
 * Factory for creating test rooms
 */
export class RoomFactory {
  private static counter = 0;

  static create(overrides: Partial<TestRoom> = {}): TestRoom {
    this.counter++;
    const uniqueId = Date.now().toString(36) + this.counter;

    return {
      name: overrides.name || this.generateRoomName(uniqueId),
      description: overrides.description || faker.lorem.sentence(),
      isPrivate: overrides.isPrivate ?? false,
      ...overrides,
    };
  }

  static createMany(count: number, isPrivate = false): TestRoom[] {
    return Array.from({ length: count }, () =>
      this.create({ isPrivate })
    );
  }

  static createPublic(overrides: Partial<TestRoom> = {}): TestRoom {
    return this.create({ ...overrides, isPrivate: false });
  }

  static createPrivate(overrides: Partial<TestRoom> = {}): TestRoom {
    return this.create({ ...overrides, isPrivate: true });
  }

  private static generateRoomName(uniqueId: string): string {
    const roomType = faker.helpers.arrayElement([
      'General', 'Random', 'Tech', 'Gaming', 'Music', 'Movies', 'Sports', 'Art'
    ]);
    return `${roomType}_${faker.word.noun()}_${uniqueId.slice(-4)}`;
  }

  /**
   * Generate room name that exceeds character limit
   */
  static createWithLongName(): TestRoom {
    return this.create({ name: 'a'.repeat(100) });
  }

  /**
   * Create duplicate room for testing unique constraint
   */
  static createDuplicate(existingName: string): TestRoom {
    return this.create({ name: existingName });
  }
}

/**
 * Test message data structure
 */
export interface TestMessage {
  content: string;
  replyToId?: string;
  files?: string[];
}

/**
 * Factory for creating test messages
 */
export class MessageFactory {
  static create(overrides: Partial<TestMessage> = {}): TestMessage {
    return {
      content: overrides.content || this.generateMessageContent(),
      ...overrides,
    };
  }

  static createMany(count: number): TestMessage[] {
    return Array.from({ length: count }, () => this.create());
  }

  static createReply(originalMessageId: string): TestMessage {
    return this.create({
      content: faker.lorem.sentence(),
      replyToId: originalMessageId,
    });
  }

  static createWithMention(username: string): TestMessage {
    return this.create({
      content: `Hey @${username}, ${faker.lorem.sentence()}`,
    });
  }

  static createLongMessage(wordCount: number = 100): TestMessage {
    return this.create({
      content: faker.lorem.words(wordCount),
    });
  }

  static createWithEmoji(): TestMessage {
    return this.create({
      content: `Hello! ${faker.helpers.arrayElement(['', '', '', ''])} ${faker.lorem.sentence()}`,
    });
  }

  static createWithMarkdown(): TestMessage {
    return this.create({
      content: `**${faker.lorem.words(3)}** and *${faker.lorem.words(2)}*`,
    });
  }

  static createWithUrl(): TestMessage {
    return this.create({
      content: `Check out this link: https://${faker.lorem.word().toLowerCase()}.com`,
    });
  }

  private static generateMessageContent(): string {
    const messageTypes = [
      () => faker.lorem.sentence(),
      () => faker.lorem.paragraph(),
      () => faker.company.catchPhrase(),
      () => faker.hacker.phrase(),
      () => faker.music.songName(),
    ];
    const generator = faker.helpers.arrayElement(messageTypes);
    return generator();
  }
}

/**
 * Test file data structure
 */
export interface TestFile {
  name: string;
  mimeType: string;
  size: number;
  content: Buffer;
}

/**
 * Factory for creating test files
 */
export class FileFactory {
  static createImage(filename?: string, sizeKB: number = 50): TestFile {
    const actualFilename = filename || `image_${Date.now()}.png`;

    // Create minimal PNG header and data
    const content = this.createPNGContent(sizeKB);

    return {
      name: actualFilename,
      mimeType: 'image/png',
      size: content.length,
      content,
    };
  }

  static createPDF(filename?: string, sizeKB: number = 10): TestFile {
    const actualFilename = filename || `document_${Date.now()}.pdf`;
    const content = this.createPDFContent(sizeKB);

    return {
      name: actualFilename,
      mimeType: 'application/pdf',
      size: content.length,
      content,
    };
  }

  static createTextFile(filename?: string, content?: string): TestFile {
    const actualFilename = filename || `file_${Date.now()}.txt`;
    const actualContent = Buffer.from(content || faker.lorem.paragraphs(3));

    return {
      name: actualFilename,
      mimeType: 'text/plain',
      size: actualContent.length,
      content: actualContent,
    };
  }

  static createWithExtension(extension: string): TestFile {
    const filename = `file_${Date.now()}.${extension}`;
    return this.createTextFile(filename, faker.lorem.paragraphs(2));
  }

  static createOversized(sizeMB: number): TestFile {
    return this.createImage('oversized.png', sizeMB * 1024);
  }

  private static createPNGContent(sizeKB: number): Buffer {
    // Minimal PNG file structure
    const header = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
      0xde,
    ]);

    const targetSize = sizeKB * 1024;
    const paddingSize = Math.max(0, targetSize - header.length - 12);
    const padding = Buffer.alloc(paddingSize, 0x00);
    const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

    return Buffer.concat([header, padding, iend]);
  }

  private static createPDFContent(sizeKB: number): Buffer {
    // Minimal PDF structure
    const header = Buffer.from('%PDF-1.4\n');
    const content = Buffer.alloc(sizeKB * 1024 - header.length - 10, 0x00);
    const footer = Buffer.from('\n%%EOF');

    return Buffer.concat([header, content, footer]);
  }
}
