# BRIEFING — 2026-11-02T07:15:00Z

## Mission
Investigate Git upstream status/diffs and overall Architecture & Tech Stack for project e:\Du An\Web\DichVu.

## 🔒 My Identity
- Archetype: explorer
- Roles: survey, git-upstream, architecture-investigation
- Working directory: e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_1\
- Original parent: d97e2d91-7bef-4ec5-915a-9f9eaa9463c1
- Milestone: survey

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Do NOT push or alter remote repos
- Write findings only to own working directory e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_1\

## Current Parent
- Conversation ID: d97e2d91-7bef-4ec5-915a-9f9eaa9463c1
- Updated: 2026-11-02T07:08:07Z

## Investigation State
- **Explored paths**:
  - Git remotes (`origin`, `dangkilich`), branches, commit log (`eca4d05`), diffs
  - `package.json`, `tsconfig.json`, `fly.toml`, `Dockerfile`, `docker-entrypoint.sh`
  - `prisma/schema.prisma`, `prisma/seed-xoainon.js`, SQLite DB records
  - `src/services/inventory.service.ts`, `order.service.ts`, `payment.service.ts`, `wallet.service.ts`
  - `src/services/suppliers/adapters/telegram-bot.adapter.ts`, live GramJS messages from `@shopxoainon_bot`
  - Vitest test suite (`npm test`), Next.js build (`npm run build`)
- **Key findings**:
  - Git repo root is `E:\Du An\Web`; `main` is completely in sync with `origin/main` at commit `eca4d05`.
  - `dangkilich` remote is broken (404 Not Found); `origin` is healthy.
  - Working tree has uncommitted edits in 11 files (`Navbar.tsx`, `CartDrawer.tsx`, `FloatingSupport.tsx`, `codex.constants.ts`, etc.).
  - Vitest: 572 tests pass, 3 tests fail due to price change in `codex.constants.ts` (12k -> 22k).
  - Next.js build fails due to missing `export const dynamic = 'force-dynamic'` in `/api/developer/usage` and `/api/developer/logs`.
  - Inventory issue (R3): System only checks/reserves local stock if `fulfillmentType === "LOCAL_STOCK"`; dropship items bypass warehouse stock completely even when keys are available in warehouse.
  - Telegram bot issue (R4): `@shopxoainon_bot` product code for Gemini 18 months changed to `#70` (price 21.800đ, stock 56), while DB and adapter hardcode `#51` (13.800đ), causing callback `product:view:51` to fail.
- **Unexplored areas**: None within survey scope.

## Key Decisions Made
- Survey exploration complete; synthesized all evidence into handoff.md.

## Artifact Index
- e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_1\DISPATCH.md — Task assignment & messages
- e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_1\BRIEFING.md — Persistent context & memory
- e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_1\progress.md — Liveness heartbeat
- e:\Du An\Web\DichVu\.agents\teamwork\explorer_survey_1\handoff.md — Final investigation report
