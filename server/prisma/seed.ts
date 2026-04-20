// Prisma Seed Script for Classic Web Chat Server
// Generates test data: users, rooms, messages, friends, etc.

import { PrismaClient, UserStatus, FriendStatus, RoomRole, MessageType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// Password hashing helper
const SALT_ROUNDS = 10;

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

async function main() {
  console.log('Starting database seeding...');

  // Clear existing data (in reverse order of dependencies)
  console.log('Clearing existing data...');
  await prisma.file.deleteMany();
  await prisma.message.deleteMany();
  await prisma.roomBan.deleteMany();
  await prisma.roomMember.deleteMany();
  await prisma.room.deleteMany();
  await prisma.session.deleteMany();
  await prisma.block.deleteMany();
  await prisma.friend.deleteMany();
  await prisma.user.deleteMany();

  // ============================================
  // CREATE USERS
  // ============================================
  console.log('Creating users...');

  const defaultPassword = await hashPassword('password123');

  const users = await Promise.all([
    // Admin user
    prisma.user.create({
      data: {
        id: 'admin-001',
        username: 'admin',
        email: 'admin@chatapp.local',
        passwordHash: await hashPassword('admin123'),
        displayName: 'Administrator',
        status: UserStatus.ONLINE,
        lastSeen: new Date(),
      },
    }),
    // Test user 1
    prisma.user.create({
      data: {
        id: 'user-001',
        username: 'alice',
        email: 'alice@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Alice Wonder',
        status: UserStatus.ONLINE,
        lastSeen: new Date(),
      },
    }),
    // Test user 2
    prisma.user.create({
      data: {
        id: 'user-002',
        username: 'bob',
        email: 'bob@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Bob Builder',
        status: UserStatus.AFK,
        lastSeen: new Date(Date.now() - 5 * 60 * 1000), // 5 mins ago
      },
    }),
    // Test user 3
    prisma.user.create({
      data: {
        id: 'user-003',
        username: 'charlie',
        email: 'charlie@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Charlie Chaplin',
        status: UserStatus.ONLINE,
        lastSeen: new Date(),
      },
    }),
    // Test user 4
    prisma.user.create({
      data: {
        id: 'user-004',
        username: 'diana',
        email: 'diana@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Diana Prince',
        status: UserStatus.DO_NOT_DISTURB,
        lastSeen: new Date(Date.now() - 10 * 60 * 1000),
      },
    }),
    // Test user 5
    prisma.user.create({
      data: {
        id: 'user-005',
        username: 'eve',
        email: 'eve@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Eve Online',
        status: UserStatus.OFFLINE,
        lastSeen: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
      },
    }),
    // Test user 6 - Invisible
    prisma.user.create({
      data: {
        id: 'user-006',
        username: 'frank',
        email: 'frank@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Frank Castle',
        status: UserStatus.INVISIBLE,
        lastSeen: new Date(),
      },
    }),
    // Test user 7
    prisma.user.create({
      data: {
        id: 'user-007',
        username: 'grace',
        email: 'grace@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Grace Hopper',
        status: UserStatus.ONLINE,
        lastSeen: new Date(),
      },
    }),
    // Test user 8
    prisma.user.create({
      data: {
        id: 'user-008',
        username: 'henry',
        email: 'henry@chatapp.local',
        passwordHash: defaultPassword,
        displayName: 'Henry Cavill',
        status: UserStatus.OFFLINE,
        lastSeen: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
      },
    }),
  ]);

  const [admin, alice, bob, charlie, diana, eve, frank, grace, henry] = users;
  console.log(`Created ${users.length} users`);

  // ============================================
  // CREATE FRIENDSHIPS
  // ============================================
  console.log('Creating friendships...');

  await Promise.all([
    // Alice and Bob are friends
    prisma.friend.create({
      data: {
        userId: alice.id,
        friendId: bob.id,
        status: FriendStatus.ACCEPTED,
        requestText: 'Hey Bob, want to be friends?',
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        updatedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.friend.create({
      data: {
        userId: bob.id,
        friendId: alice.id,
        status: FriendStatus.ACCEPTED,
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        updatedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      },
    }),
    // Alice to Charlie - pending
    prisma.friend.create({
      data: {
        userId: alice.id,
        friendId: charlie.id,
        status: FriendStatus.PENDING,
        requestText: 'Hi Charlie!',
        createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      },
    }),
    // Diana to Eve - pending
    prisma.friend.create({
      data: {
        userId: diana.id,
        friendId: eve.id,
        status: FriendStatus.PENDING,
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
    }),
    // Grace has many friends
    prisma.friend.create({
      data: { userId: grace.id, friendId: alice.id, status: FriendStatus.ACCEPTED },
    }),
    prisma.friend.create({
      data: { userId: alice.id, friendId: grace.id, status: FriendStatus.ACCEPTED },
    }),
    prisma.friend.create({
      data: { userId: grace.id, friendId: bob.id, status: FriendStatus.ACCEPTED },
    }),
    prisma.friend.create({
      data: { userId: bob.id, friendId: grace.id, status: FriendStatus.ACCEPTED },
    }),
  ]);
  console.log('Created friendships');

  // ============================================
  // CREATE BLOCKS
  // ============================================
  console.log('Creating blocks...');

  await prisma.block.create({
    data: {
      blockerId: alice.id,
      blockedId: henry.id,
      reason: 'Spam messages',
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
  });
  console.log('Created blocks');

  // ============================================
  // CREATE ROOMS
  // ============================================
  console.log('Creating rooms...');

  const rooms = await Promise.all([
    // General chat - public
    prisma.room.create({
      data: {
        id: 'room-general',
        name: 'general',
        description: 'General chat room for everyone',
        isPrivate: false,
        ownerId: admin.id,
        maxMembers: 100,
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      },
    }),
    // Tech talk - public
    prisma.room.create({
      data: {
        id: 'room-tech',
        name: 'tech-talk',
        description: 'Discuss technology, programming, and development',
        isPrivate: false,
        ownerId: alice.id,
        maxMembers: 50,
        createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      },
    }),
    // Gaming - public
    prisma.room.create({
      data: {
        id: 'room-gaming',
        name: 'gaming',
        description: 'Gaming enthusiasts unite!',
        isPrivate: false,
        ownerId: bob.id,
        maxMembers: 75,
        createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
      },
    }),
    // Private dev team room
    prisma.room.create({
      data: {
        id: 'room-dev-team',
        name: 'dev-team',
        description: 'Private room for dev team discussions',
        isPrivate: true,
        ownerId: admin.id,
        maxMembers: 20,
        createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      },
    }),
    // Random chat
    prisma.room.create({
      data: {
        id: 'room-random',
        name: 'random',
        description: 'Off-topic discussions, memes, and fun',
        isPrivate: false,
        ownerId: grace.id,
        maxMembers: 200,
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  const [generalRoom, techRoom, gamingRoom, devRoom, randomRoom] = rooms;
  console.log(`Created ${rooms.length} rooms`);

  // ============================================
  // ADD MEMBERS TO ROOMS
  // ============================================
  console.log('Adding room members...');

  await Promise.all([
    // General room - all users
    ...users.map(u =>
      prisma.roomMember.create({
        data: {
          roomId: generalRoom.id,
          userId: u.id,
          role: u.id === admin.id ? RoomRole.OWNER : RoomRole.MEMBER,
          joinedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
        },
      })
    ),
    // Tech room
    ...[alice, bob, charlie, grace].map(u =>
      prisma.roomMember.create({
        data: {
          roomId: techRoom.id,
          userId: u.id,
          role: u.id === alice.id ? RoomRole.OWNER : RoomRole.MEMBER,
          joinedAt: new Date(Date.now() - Math.random() * 20 * 24 * 60 * 60 * 1000),
        },
      })
    ),
    // Gaming room
    ...[bob, charlie, diana, eve, frank].map(u =>
      prisma.roomMember.create({
        data: {
          roomId: gamingRoom.id,
          userId: u.id,
          role: u.id === bob.id ? RoomRole.OWNER : RoomRole.MEMBER,
          joinedAt: new Date(Date.now() - Math.random() * 15 * 24 * 60 * 60 * 1000),
        },
      })
    ),
    // Dev room - private, admin, alice, grace as admins
    ...[admin, alice, grace].map((u, i) =>
      prisma.roomMember.create({
        data: {
          roomId: devRoom.id,
          userId: u.id,
          role: i === 0 ? RoomRole.OWNER : RoomRole.ADMIN,
          joinedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        },
      })
    ),
    // Random room
    ...[alice, bob, charlie, diana, eve, frank, grace, henry].map(u =>
      prisma.roomMember.create({
        data: {
          roomId: randomRoom.id,
          userId: u.id,
          role: u.id === grace.id ? RoomRole.OWNER : RoomRole.MEMBER,
          joinedAt: new Date(Date.now() - Math.random() * 5 * 24 * 60 * 60 * 1000),
        },
      })
    ),
  ]);
  console.log('Added room members');

  // ============================================
  // CREATE MESSAGES
  // ============================================
  console.log('Creating messages...');

  // Helper to create timestamps
  const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000);
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60 * 1000);

  const messages = await Promise.all([
    // General room - welcome messages
    prisma.message.create({
      data: {
        roomId: generalRoom.id,
        senderId: admin.id,
        content: 'Welcome to General Chat! Please be respectful to everyone.',
        type: MessageType.SYSTEM,
        createdAt: hoursAgo(720), // 30 days ago
      },
    }),
    prisma.message.create({
      data: {
        roomId: generalRoom.id,
        senderId: alice.id,
        content: 'Hi everyone! Excited to chat here!',
        type: MessageType.TEXT,
        createdAt: hoursAgo(600),
      },
    }),
    prisma.message.create({
      data: {
        roomId: generalRoom.id,
        senderId: bob.id,
        content: 'Hey Alice! Welcome to the community!',
        type: MessageType.TEXT,
        createdAt: hoursAgo(599),
      },
    }),
    // Tech room - actual discussion
    prisma.message.create({
      data: {
        roomId: techRoom.id,
        senderId: alice.id,
        content: 'Has anyone tried the new React Server Components?',
        type: MessageType.TEXT,
        createdAt: hoursAgo(48),
      },
    }),
    prisma.message.create({
      data: {
        roomId: techRoom.id,
        senderId: bob.id,
        content: 'Yes! They are really promising for performance.',
        type: MessageType.TEXT,
        createdAt: hoursAgo(47),
      },
    }),
    prisma.message.create({
      data: {
        roomId: techRoom.id,
        senderId: grace.id,
        content: 'I am working on a project with Prisma + Express + Socket.io. Anyone want to share tips?',
        type: MessageType.TEXT,
        createdAt: hoursAgo(24),
      },
    }),
    prisma.message.create({
      data: {
        roomId: techRoom.id,
        senderId: alice.id,
        content: '@grace Make sure to handle connection pooling properly!',
        type: MessageType.TEXT,
        createdAt: hoursAgo(23),
      },
    }),
    // Gaming room
    prisma.message.create({
      data: {
        roomId: gamingRoom.id,
        senderId: bob.id,
        content: 'Anyone up for a game tonight?',
        type: MessageType.TEXT,
        createdAt: hoursAgo(5),
      },
    }),
    prisma.message.create({
      data: {
        roomId: gamingRoom.id,
        senderId: diana.id,
        content: 'I am in! What game?',
        type: MessageType.TEXT,
        createdAt: hoursAgo(4),
      },
    }),
    prisma.message.create({
      data: {
        roomId: gamingRoom.id,
        senderId: charlie.id,
        content: 'How about some Valorant?',
        type: MessageType.TEXT,
        createdAt: hoursAgo(3),
      },
    }),
    // Dev room
    prisma.message.create({
      data: {
        roomId: devRoom.id,
        senderId: admin.id,
        content: 'New sprint planning on Monday. Please review the backlog.',
        type: MessageType.ANNOUNCEMENT,
        createdAt: hoursAgo(2),
      },
    }),
    prisma.message.create({
      data: {
        roomId: devRoom.id,
        senderId: grace.id,
        content: 'I will be working on the chat features this week.',
        type: MessageType.TEXT,
        createdAt: minutesAgo(30),
      },
    }),
    // Random room - fun messages
    prisma.message.create({
      data: {
        roomId: randomRoom.id,
        senderId: frank.id,
        content: 'Did you see the new episode last night? Mind = blown!',
        type: MessageType.TEXT,
        createdAt: hoursAgo(12),
      },
    }),
    prisma.message.create({
      data: {
        roomId: randomRoom.id,
        senderId: eve.id,
        content: 'Here is a funny cat gif 🐱',
        type: MessageType.IMAGE,
        createdAt: hoursAgo(8),
      },
    }),
    prisma.message.create({
      data: {
        roomId: randomRoom.id,
        senderId: alice.id,
        content: 'Loving the vibe in this room!',
        type: MessageType.TEXT,
        createdAt: hoursAgo(1),
      },
    }),
    // Recent messages in general
    prisma.message.create({
      data: {
        roomId: generalRoom.id,
        senderId: charlie.id,
        content: 'Good morning everyone! Hope you are having a great day!',
        type: MessageType.TEXT,
        createdAt: minutesAgo(30),
      },
    }),
    prisma.message.create({
      data: {
        roomId: generalRoom.id,
        senderId: diana.id,
        content: 'Morning Charlie! You too!',
        type: MessageType.TEXT,
        createdAt: minutesAgo(25),
      },
    }),
    prisma.message.create({
      data: {
        roomId: generalRoom.id,
        senderId: alice.id,
        content: 'Checking in from my coffee shop break ☕',
        type: MessageType.TEXT,
        createdAt: minutesAgo(5),
      },
    }),
    prisma.message.create({
      data: {
        roomId: generalRoom.id,
        senderId: bob.id,
        content: 'Looks like we are getting close to finishing the project!',
        type: MessageType.TEXT,
        createdAt: minutesAgo(2),
      },
    }),
  ]);

  console.log(`Created ${messages.length} messages`);

  // ============================================
  // CREATE REPLY THREADS
  // ============================================
  console.log('Creating message replies...');

  // Find Bob's message in tech room
  const bobTechMessage = messages.find(
    m => m.roomId === techRoom.id && m.senderId === bob.id
  );

  if (bobTechMessage) {
    await prisma.message.create({
      data: {
        roomId: techRoom.id,
        senderId: grace.id,
        content: 'I agree! The data fetching is much more efficient.',
        type: MessageType.TEXT,
        replyToId: bobTechMessage.id,
        createdAt: hoursAgo(46),
      },
    });
  }

  console.log('Created message replies');

  // ============================================
  // CREATE FILES (metadata only - no actual file uploads in seed)
  // ============================================
  console.log('Creating file records...');

  const messageWithFile = messages.find(
    m => m.roomId === randomRoom.id && m.type === MessageType.IMAGE
  );

  if (messageWithFile) {
    await prisma.file.create({
      data: {
        messageId: messageWithFile.id,
        uploadedBy: eve.id,
        filename: 'funny-cat.gif',
        originalName: 'funny-cat.original.gif',
        mimeType: 'image/gif',
        size: 1024576, // ~1MB
        path: '/uploads/images/funny-cat.gif',
        comment: 'A hilarious cat gif',
        width: 480,
        height: 320,
        isPublic: true,
      },
    });
  }

  // Add some files without messages (direct file uploads)
  await prisma.file.create({
    data: {
      uploadedBy: alice.id,
      filename: 'documentation.pdf',
      originalName: 'API_Documentation.pdf',
      mimeType: 'application/pdf',
      size: 2560000,
      path: '/uploads/documents/documentation.pdf',
      isPublic: false,
    },
  });

  console.log('Created file records');

  // ============================================
  // CREATE SESSIONS
  // ============================================
  console.log('Creating sessions...');

  await Promise.all([
    prisma.session.create({
      data: {
        userId: admin.id,
        token: 'admin-session-token-' + Date.now(),
        refreshToken: 'admin-refresh-token-' + Date.now(),
        browserInfo: 'Chrome 120.0 on Windows 11',
        ipAddress: '127.0.0.1',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.session.create({
      data: {
        userId: alice.id,
        token: 'alice-session-token-' + Date.now(),
        refreshToken: 'alice-refresh-token-' + Date.now(),
        browserInfo: 'Firefox 121.0 on macOS',
        ipAddress: '192.168.1.100',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  console.log('Created sessions');

  // ============================================
  // CREATE ROOM BANS
  // ============================================
  console.log('Creating room bans...');

  // Temporary ban for spam
  await prisma.roomBan.create({
    data: {
      roomId: generalRoom.id,
      userId: henry.id,
      bannedBy: admin.id,
      reason: 'Multiple spam messages',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 1 day ban
      isUnbanned: false,
    },
  });

  console.log('Created room bans');

  // ============================================
  // SUMMARY
  // ============================================
  console.log('\n=== SEEDING COMPLETE ===');
  console.log(`Users created: ${users.length}`);
  console.log(`Rooms created: ${rooms.length}`);
  console.log(`Messages created: ${messages.length}`);
  console.log('\nUse these credentials to log in:');
  console.log('  Admin: admin / admin123');
  console.log('  Alice: alice / password123');
  console.log('  Bob: bob / password123');
  console.log('  All test users: [username] / password123');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error('Seeding error:', e);
    await prisma.$disconnect();
    process.exit(1);
  });
