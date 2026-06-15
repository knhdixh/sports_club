# Server Stabilization, Tests, Docs & GitHub Push

## TL;DR

> **Quick Summary**: Fix Next.js dev server instability, add real test coverage, write comprehensive documentation, and push to GitHub.
>
> **Estimated Effort**: Medium (6 tasks, 3 waves)
> **Root Cause**: Dev server crashes from orphaned process conflicts after `pkill` — not a code bug. Build and typecheck pass clean.

---

## Context

### Crash Diagnosis
- **Not a code bug**: `bun run build` compiles successfully with zero errors
- **Not an env issue**: `RESEND_API_KEY` set to `re_placeholder` passes the truthiness check; Stripe services check for key before initializing
- **Not a memory leak**: 7.9Gi available RAM, server runs fine on first start
- **Root cause**: `pkill -f "next dev"` in bash sessions leaves orphaned Node.js `next-server` processes that hold port 3000. When a new `bun run dev` starts, it binds but the old process interferes with HMR compilation, causing the new instance to hang on first request
- **Fix**: Clean shutdown before restart — use `lsof -ti:3000 | xargs kill -9` and wait 3 seconds, or use a dedicated start script

---

## Work Objectives

### Core Objective
Stabilize the dev server, create meaningful test coverage, write documentation for all audiences, and publish to GitHub.

### Concrete Deliverables
- Server start script with process cleanup
- Real unit tests for RBAC, tenant detection, custom fields, billing
- README.md (technical + getting started)
- docs/TESTING.md (how to test the platform)
- docs/USER_GUIDE.md (non-technical walkthrough)
- Git commit and push to GitHub

---

## Verification Strategy
- **Agent-Executed QA**: Build + test after each task
- **Evidence**: `.omo/evidence/` files for each task

---

## TODOs

- [ ] 1. **Dev Server Stability Fix**

  **What to do**:
  - Create `scripts/dev.sh` that kills any process on port 3000 before starting
  - Content: `#!/bin/bash\nlsof -ti:3000 | xargs kill -9 2>/dev/null\nsleep 2\nbun run dev`
  - Make executable: `chmod +x scripts/dev.sh`
  - Document this in README.md troubleshooting section

  **Must NOT do**:
  - Do NOT modify next.config or any source files
  - Do NOT add complex process managers (pm2/supervisor)

  **Recommended Agent Profile**: `visual-engineering`
  **Commit**: `fix: add clean dev server start script with port cleanup`

---

- [ ] 2. **Real Unit Tests for Core Modules**

  **What to do**:
  Create real test files (not dummy) for critical modules:

  - `__tests__/auth/roles.test.ts` — Test RBAC: role hierarchy, hasRole, hasAnyRole, isAboveOrEqual, getRoleWeight, permission guards (canManageClub, canManageMembers, canManageBilling, canManageEvents, canViewAnalytics). 12+ test cases.
  - `__tests__/auth/tenant.test.ts` — Test tenant detection: extract slug from /c/[slug] path, return null for non-club paths, createTenantHeaders output. 6+ test cases.
  - `__tests__/members/custom-fields.test.ts` — Test custom field validation: text, number, date, boolean, select with options, unknown types. 8+ test cases.
  - `__tests__/billing/amount.test.ts` — Test Stripe price conversion: EUR cents, USD cents, zero-decimal (JPY), zero amounts, rounding. 5+ test cases.

  **Must NOT do**:
  - Do NOT write integration tests (those need a running DB)
  - Do NOT mock Supabase — unit tests only on pure functions

  **Recommended Agent Profile**: `visual-engineering`
  **QA**: `bun test` → 31+ tests pass (1 existing + 30+ new)
  **Commit**: `test: add unit tests for RBAC, tenant, custom fields, billing`

---

- [ ] 3. **Comprehensive README.md**

  **What to do**:
  Rewrite README.md covering:
  - Project overview (what this is, who it's for)
  - Tech stack (Next.js 14, Supabase, NextAuth v5, Stripe, Resend, shadcn/ui, Tailwind)
  - Features summary (all 10 modules)
  - Architecture diagram (ASCII art showing route groups, feature modules, data flow)
  - Getting Started (clone, install, env vars, Supabase setup, migrations, seed, dev)
  - Testing section (bun test, bunx playwright test, manual testing paths)
  - Troubleshooting (server crash fix, port conflicts, env var issues)
  - Deployment (Vercel + Supabase steps)
  - Demo credentials (users + passwords)

  **Must NOT do**:
  - No generated content — all hand-written concise
  - No screenshots unless they can be committed

  **Recommended Agent Profile**: `visual-engineering`
  **Commit**: `docs: comprehensive README with setup, features, and troubleshooting`

---

- [ ] 4. **Technical & User Documentation**

  **What to do**:
  - Create `docs/TESTING.md`:
    - How to run unit tests (`bun test`)
    - How to run E2E tests (`bunx playwright test`)
    - Manual testing walkthrough: start server → sign in → test each module
    - API testing with curl examples (authenticated + unauthenticated)
    - DB inspection via Supabase Studio
    - Checklist of flows to test (onboarding, member management, events, billing, attendance)
  - Create `docs/USER_GUIDE.md` (non-technical):
    - What is the platform?
    - How to sign up / sign in
    - Dashboard overview (admin, coach, member, parent perspectives)
    - How to manage members
    - How to create courses and events
    - How members register
    - How billing works
    - How attendance tracking works
    - FAQ section

  **Must NOT do**:
  - No screenshots unless they can be committed
  - No overly technical jargon in USER_GUIDE.md

  **Recommended Agent Profile**: `visual-engineering`
  **Commit**: `docs: add TESTING.md and USER_GUIDE.md`

---

- [ ] 5. **Run All Tests & Final Verification**

  **What to do**:
  - Run `bun test` — verify 31+ tests pass
  - Run `bun run build` — verify no errors
  - Run `bun run typecheck` — verify no errors
  - Run `bun run lint` — verify clean
  - Verify dev server starts cleanly with `scripts/dev.sh`
  - Capture evidence to `.omo/evidence/`

  **Recommended Agent Profile**: `visual-engineering`
  **QA**: All gates pass
  **Commit**: `chore: final verification and evidence capture`

---

- [ ] 6. **Git Commit & GitHub Push**

  **What to do**:
  - Stage all files: `git add -A`
  - Commit with structured message describing all changes
  - If remote exists: `git push origin main`
  - If no remote: create GitHub repo and push

  **Must NOT do**:
  - Do NOT commit `.env.local` (contains placeholder keys but still should be gitignored)
  - Do NOT commit `node_modules/`
  - Do NOT commit `.next/`

  **Recommended Agent Profile**: `quick` (if available) or `visual-engineering`
  **QA**: Verify remote has all commits

---

## Commit Strategy

- **1**: `fix: add clean dev server start script with port cleanup` — scripts/dev.sh
- **2**: `test: add unit tests for RBAC, tenant, custom fields, billing` — __tests__/*.test.ts
- **3**: `docs: comprehensive README with setup, features, and troubleshooting` — README.md
- **4**: `docs: add TESTING.md and USER_GUIDE.md` — docs/*.md
- **5**: `chore: final verification and evidence capture` — .omo/evidence/
- **6**: `chore: push all changes to GitHub`

---

## Success Criteria

```bash
bun test                          # 31+ tests pass
bun run build                     # No errors
bun run typecheck                 # No errors
bun run lint                      # Clean
scripts/dev.sh                    # Server starts on port 3000
curl localhost:3000               # HTTP 200
```
