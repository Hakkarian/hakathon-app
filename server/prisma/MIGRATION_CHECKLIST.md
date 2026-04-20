# Database Migration Checklist

Use this checklist when making database schema changes.

## Pre-Migration

- [ ] Review existing data that may be affected
- [ ] Backup database (production)
- [ ] Test migration in development environment
- [ ] Update associated application code
- [ ] Run `npm run db:format` to format schema
- [ ] Run `npm run db:validate` to validate schema

## Creating Migration

- [ ] Modify `prisma/schema.prisma`
- [ ] Run `npm run db:migrate:create -- --name descriptive_name`
- [ ] Review generated SQL in `prisma/migrations/XXX_name/migration.sql`
- [ ] Add manual SQL if needed (e.g., data transformations)
- [ ] Test migration with `npm run db:migrate`

## Post-Migration

- [ ] Generate Prisma client: `npm run db:generate`
- [ ] Run seed if needed: `npm run db:seed`
- [ ] Run type check: `npm run typecheck`
- [ ] Test affected features manually
- [ ] Update seed data if schema changed
- [ ] Update database documentation
- [ ] Commit migration files

## Production Deployment

- [ ] Verify backup exists
- [ ] Ensure migration files are committed
- [ ] Run `npm run db:migrate:deploy` (not `db push`)
- [ ] Verify application starts successfully
- [ ] Monitor for errors
- [ ] Have rollback plan ready

## Breaking Changes

If migration includes breaking changes:
- [ ] Deploy code handling both old and new schema (blue/green)
- [ ] Run migration
- [ ] Deploy code using new schema only
- [ ] Monitor for issues

## Rollback Procedure

If migration fails:

```bash
# From backup (if available)
psql -U postgres -d chat_db < backup.sql

# Or reset migrations (dev only)
npm run db:migrate:reset
```
