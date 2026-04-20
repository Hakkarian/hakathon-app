#!/bin/sh
set -e

cd /app

echo "Running database migrations..."
npx prisma migrate deploy || npx prisma db push --accept-data-loss

echo "Generating Prisma client..."
npx prisma generate

echo "Starting server..."
exec node dist/server.js
