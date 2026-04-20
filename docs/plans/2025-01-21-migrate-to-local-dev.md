# Migrate from Docker to Local Development

> **For Claude:** REQUIRED SUB-SKILL: Use @ultrapower:executing-plans to implement this plan task-by-task.

**Goal:** Run the chat application locally without Docker, with PostgreSQL database and Node.js dev servers.

**Architecture:** Keep the existing Express backend with Prisma ORM and React frontend, but run services directly on localhost instead of containers.

**Tech Stack:** Node.js, Express, PostgreSQL, Prisma, React, Vite

---

## Prerequisites Checklist

Before starting, ensure you have:
- [ ] Node.js 18+ installed
- [ ] PostgreSQL running locally (or via Docker)
- [ ] Git Bash or compatible shell

---

## Task 1: Comment Out Docker Services

**Files:**
- Modify: `docker-compose.yml`

**Step 1: Comment out services**
```yaml
# services:
#   postgres:
#     image: postgres:16-alpine
#     ... (keep entire postgres section commented)
#
#   server:
#     build: ./server
#     ... (keep entire server section commented)
#
#   client:
#     build: ./client
#     ... (keep entire client section commented)
#
# volumes:
#   postgres_data:
#   uploads:
#
# networks:
#   chat-network:
#     driver: bridge
```

**Step 2: Verify**
Run: `cat docker-compose.yml | head -5`
Expected: First lines are all comments

**Step 3: Commit**
```bash
git add docker-compose.yml
git commit -m "chore: disable Docker services for local dev"
```

---

## Task 2: Configure Environment Variables

**Files:**
- Create: `server/.env` (if not exists)

**Step 1: Check if .env exists**
Run: `ls -la server/.env`
Expected: File exists or needs creation

**Step 2: Create from template**
Run: `cp server/.env.example server/.env`

**Step 3: Verify DATABASE_URL**
Open: `server/.env`
Check that DATABASE_URL points to localhost:
```
DATABASE_URL=postgresql://chat_user:chat_pass@localhost:5432/chat_db?schema=public
```

**Step 4: Commit**
```bash
git add server/.env
git commit -m "chore: create server env config"
```

---

## Task 3: Install Server Dependencies

**Files:**
- No file changes

**Step 1: Navigate and install**
```bash
cd server
npm install
```

**Step 2: Verify node_modules**
Run: `ls server/node_modules | head -10`
Expected: Modules like `.package-lock.json`, `@prisma`, `express`, etc.

---

## Task 4: Check PostgreSQL and Create Database

**Step 1: Test PostgreSQL connection**
Option A - If pg_isready available:
```bash
pg_isready -h localhost -p 5432
```
Expected: `localhost:5432 - accepting connections`

Option B - If psql available:
```bash
psql postgresql://chat_user:chat_pass@localhost:5432/chat_db -c "SELECT 1"
```

**Step 2: If PostgreSQL not running**
Start PostgreSQL service or run via Docker:
```bash
docker run -d \
  --name chat-postgres \
  -p 5432:5432 \
  -e POSTGRES_USER=chat_user \
  -e POSTGRES_PASSWORD=chat_pass \
  -e POSTGRES_DB=chat_db \
  postgres:16-alpine
```

**Step 3: Verify database**
Run: 
```bash
cd server
npx prisma db pull --dry-run
```
Expected: No errors

---

## Task 5: Run Database Migrations

**Step 1: Generate Prisma client**
```bash
cd server
npx prisma generate
```
Expected: `✔ Generated Prisma Client (v5.x.x)`

**Step 2: Run migrations**
```bash
npx prisma migrate dev
```
When prompted: Press Enter to accept migration name
Expected: `Your database is now in sync with your schema.`

**Step 3: Optional seed data**
```bash
npx prisma db seed
```

**Step 4: Commit (if new migrations)**
```bash
git add server/prisma/migrations/
git commit -m "chore: database migrations for local dev"
```

---

## Task 6: Start Backend Server

**Step 1: Check port 3000**
```bash
netstat -ano | grep :3000 || echo "Port 3000 is free"
```
If occupied: Note the PID to kill later

**Step 2: Start server**
```bash
cd server
npm run dev
```
Expected output:
```
[INFO] Server running on port 3000 in development mode
```

**Step 3: Verify health**
In new terminal:
```bash
curl http://localhost:3000/health
```
Expected: `{"status":"ok","timestamp":"..."}`

---

## Task 7: Install Client Dependencies

**Step 1: Navigate and install**
```bash
cd client
npm install
```

**Step 2: Verify**
Run: `ls client/node_modules | head -10`
Expected: Modules like `.bin`, `@types`, `react`, etc.

---

## Task 8: Start Frontend Client

**Step 1: Check port 5173**
```bash
netstat -ano | grep :5173 || echo "Port 5173 is free"
```

**Step 2: Ensure API URL**
Check `client/.env`:
```
VITE_API_URL=http://localhost:3000
```

**Step 3: Start client**
```bash
cd client
npm run dev
```

**Step 4: Verify**
Expected output:
```
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:5173/
```

---

## Task 9: Verify Full Stack

**Step 1: Open browser**
Navigate to: http://localhost:5173

**Step 2: Test API**
Navigate to: http://localhost:3000/health
Expected: JSON response with status "ok"

**Step 3: Test WebSocket (in browser console)**
```javascript
const socket = io('http://localhost:3000');
socket.on('connect', () => console.log('Connected!'));
```

---

## Troubleshooting

### Port Already in Use
```bash
# Windows - find process
netstat -ano | findstr :3000
# Kill with PID
taskkill /PID <PID> /F
```

### Database Connection Failed
- Verify PostgreSQL is running: `pg_isready`
- Check credentials in `server/.env`
- Try creating database manually:
  ```bash
  createdb -U chat_user chat_db
  ```

### Module Not Found
```bash
# Reinstall
cd server && rm -rf node_modules && npm install
cd client && rm -rf node_modules && npm install
```

### Prisma Client Not Generated
```bash
cd server
npx prisma generate
```

---

## Post-Migration: Return to Docker (Optional)

To use Docker again:
1. Stop local servers (Ctrl+C)
2. Uncomment `docker-compose.yml`
3. Run: `docker compose up -d`
