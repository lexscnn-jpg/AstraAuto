# AGENTS.md

## Cursor Cloud specific instructions

### Overview

AstraAuto is an AI-powered short drama / comic video production platform built with Next.js 15 + React 19. It is a single-repo, multi-process application (not a monorepo).

### Infrastructure

Three Docker containers must be running for the app to function:
- **MySQL 8.0** on port `13306` — primary database via Prisma ORM
- **Redis 7** on port `16379` — BullMQ task queues and caching
- **MinIO** on ports `19000`/`19001` — S3-compatible object storage

Start them with: `docker compose up mysql redis minio -d`

After infrastructure is up, push the Prisma schema: `npx prisma db push`

### Dev server

`npm run dev` starts 4 concurrent processes: Next.js (port 3000), BullMQ workers, watchdog, and Bull Board (port 3010). It also runs `storage:init` which creates the MinIO bucket.

### Key commands

See `package.json` scripts for the full list. Summary:
- **Lint**: `npx eslint .` (0 errors expected; warnings are acceptable)
- **Typecheck**: `npx tsc --noEmit`
- **Unit tests**: `npx cross-env BILLING_TEST_BOOTSTRAP=0 npx vitest run tests/unit`
- **Guard checks**: `npm run test:guards`
- **Build**: `npm run build`
- **Dev**: `npm run dev`

### Testing gotchas

- The test compose file (`docker-compose.test.yml`) uses the same service names (`mysql`, `redis`) as the dev compose. Running tests with `BILLING_TEST_BOOTSTRAP=1` or `SYSTEM_TEST_BOOTSTRAP=1` will tear down and recreate those containers on test ports (3307, 6380). After tests, re-run `docker compose up mysql redis minio -d` to restore dev infrastructure.
- Unit tests with `BILLING_TEST_BOOTSTRAP=0` do not need Docker test containers and can be run anytime.
- A few unit tests may fail due to timezone differences (the VM uses UTC; some tests expect Asia/Shanghai). These are pre-existing.

### Environment

- Node.js 22 is used (`.nvmrc` specifies 22.14.0; `engines` field requires >=18.18.0).
- Package manager is npm (lockfile: `package-lock.json`).
- `.env` must exist before `npm install` (copied from `.env.example`). The `postinstall` hook runs `prisma generate`.
- Docker must be running for infrastructure services.

### Git hooks

- **pre-commit**: runs `npm run verify:commit` (lint + typecheck + all tests) — very heavy; consider `git commit --no-verify` during iterative development and run checks manually.
- **pre-push**: runs `npm run verify:push` (lint + typecheck + all tests + build).
