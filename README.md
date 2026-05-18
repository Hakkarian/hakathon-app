# Classic Web Chat Server

A full-featured real-time chat application built with Node.js, Express, Socket.io, and React.

## Features

- **User Authentication**: JWT-based auth with refresh tokens, session management
- **Real-time Messaging**: WebSocket-powered instant messaging
- **Chat Rooms**: Public and private rooms with member management
- **Friends System**: Friend requests, contact lists, blocking
- **File Sharing**: Upload images (3MB max) and files (20MB max)
- **Presence Tracking**: Online/AFK/Offline status with cross-tab coordination
- **Admin Moderation**: Room admins can moderate content and members
- **Unread Counts**: Real-time notification indicators
- **Message Replies**: Threaded conversations
- **Infinite Scroll**: Efficient message history loading

## Tech Stack

- **Backend**: Node.js, Express, Socket.io
- **Database**: PostgreSQL with Prisma ORM
- **Frontend**: React, TypeScript, Tailwind CSS, Zustand
- **Real-time**: Socket.io with authentication middleware
- **Storage**: Local filesystem for uploads

## Quick Start

### Using Docker Compose (Recommended)

1. Clone the repository
2. In the project root, create .env and .env.example files both with the following fields (fill in empty ones):
   ```bash
   POSTGRES_USER=
   POSTGRES_PASSWORD=
   POSTGRES_DB=
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   JWT_REFRESH_SECRET=your-refresh-secret-key-change-this-too
   NODE_ENV=development
   PORT=3000
   VITE_API_URL=http://localhost:3000
   SUPABASE_URL=
   SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   ```
3. Save `.env` and `.env.example` with your secrets
4. Run:
   ```bash
   docker compose up -d
   ```
5. Access the app at http://localhost:5173 (dev) or http://localhost:3000 (prod)

### Manual Setup

**Prerequisites:**
- Node.js 18+
- PostgreSQL 14+

**Server:**
```bash
cd server
npm install
cp .env.example .env
# Edit .env with your database URL
npx prisma migrate dev
npm run dev
```

**Client:**
```bash
cd client
npm install
npm run dev
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `JWT_SECRET` | JWT signing secret | Required |
| `JWT_REFRESH_SECRET` | Refresh token secret | Required |
| `PORT` | Server port | 3000 |
| `UPLOAD_DIR` | File upload directory | ./uploads |
| `MAX_FILE_SIZE` | Max file size (bytes) | 20971520 |
| `MAX_IMAGE_SIZE` | Max image size (bytes) | 3145728 |

## API Documentation

The API follows REST conventions:

- `POST /api/auth/login` - Login
- `POST /api/auth/register` - Register
- `GET /api/rooms/my` - Get user's rooms
- `GET /api/rooms/public` - Get public rooms
- `GET /api/rooms/:id` - Get room details
- `POST /api/rooms/:id/join` - Join room
- `GET /api/messages/room/:id` - Get messages
- `POST /api/messages/room/:id` - Send message

## WebSocket Events

- `room:join` - Join a room
- `room:leave` - Leave a room
- `message:send` - Send message
- `message:receive` - Receive message
- `user:status` - Update presence
- `typing:start` - Start typing
- `typing:stop` - Stop typing
- `friend:status` - Friend status update

## File Structure

```
.
├── server/              # Backend API
│   ├── src/
│   │   ├── modules/     # Auth, Users, Rooms, Messages, Friends, Uploads
│   │   ├── socket/      # Socket.io handlers
│   │   ├── config/      # Database, logger, env
│   │   └── utils/       # JWT, hashing, errors
│   └── prisma/          # Database schema
├── client/              # Frontend React
│   └── src/
│       ├── components/  # Chat, Auth components
│       ├── hooks/       # Socket, presence, messages
│       ├── store/       # Zustand stores
│       └── services/    # API services
└── docker-compose.yml
```

## License

MIT
