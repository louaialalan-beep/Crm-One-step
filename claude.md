# CLAUDE.md — Crm OneStep AI Coding Rules

> Copy or symlink this file as `.cursorrules` or `GEMINI.md` so every AI assistant follows the exact same rules.

## Before Writing Any Code
1. Read `ARCHITECTURE.md` and `backend/app/db/models.py` first.
2. Search `src/shared/utils/` and `src/services/` before creating **any** helper, formatter, modal, or API call.
3. Confirm whether the requested change belongs in `backend/app/` (canonical PostgreSQL + FastAPI) — do **not** add new features to legacy `server.ts` or Firestore collections unless explicitly told to maintain legacy code.

## Hard Rules (Never Violate)
- **Single Naming Standard:** Use `snake_case` for all database columns, Alembic migrations, and API JSON payloads (`org_id`, `lead_uid`, `contact_id`, `account_id`, `deal_id`, `owner_id`, `full_name`, `phone`, `created_at`, `updated_at`, `deleted_at`). Never send both `lead_uid` and `unique_id` in the same payload.
- **No Duplicate Helpers:** Never copy-paste `normalizePhone`, `cleanPhone`, `escapeCsvCell`, `splitCsvRow`, `normalizeTimestampString`, `matchesDateFilter`, `normalizeChannelKey`, `writeLocalJson`, `formatCurrency`, `getArabicInitials`, or `renderChannelPill`. Import from `src/shared/utils/` (or move existing logic there first).
- **No Duplicate Routes or Keys:**
  - All REST API paths MUST start with `/api/v1/` (no hardcoded IDs like `camp_01`).
  - All `localStorage` keys MUST use `src/shared/utils/storage.ts` with prefix `crm_onestep:${org_id}:<module>`. Never create `riwaq_*`, `crm_enterprise_*`, or `crm_zoho_*` keys.
  - Keep one canonical route per screen; redirect aliases instead of registering duplicate `<Route>` elements.
- **Tenant Isolation & Security:**
  - Scope every query, mutation, cache key, and background job by `org_id`.
  - Wrap every `/settings/*` route with `AdminRouteGuard` and enforce matching backend role checks.
  - Never expose `internal_note` comments in `/portal/:orgId` or API keys in frontend code.
  - Validate forms with `Zod` / `Pydantic` using inline Arabic messages (`^[0-9+\s-]+$` for phones). Do not rely on raw English HTML5 browser validation popups.
- **Brand & UI Consistency:**
  - Use **`Crm OneStep`** everywhere (never `Crm-One-step`, `رواق`, `org_riwaq_main`, or `Zoho`).
  - Arabic RTL (`dir="rtl"`, `Cairo` font), currency via `formatCurrency()` (`ر.س`), clean `overflow-x-auto` on wide tables, and zero floating widgets overlapping Save buttons or bulk action bars.
- **Repository Hygiene:**
  - Never create root `app/`, `components/`, `lib/`, or `types/` shims — all frontend code lives in `src/`.
  - Never commit design dumps or screenshots into `public/`.

## Required Output Workflow
When implementing any feature or fix:
1. State which existing tables, endpoints, and `src/shared/utils/` helpers you will reuse.
2. Keep the diff minimal and scoped to the task (no silent unrelated rewrites).
3. Run and report results of:
   - `npx tsc --noEmit`
   - `npm run build`
   - `npx jscpd src/ --min-lines 8` (confirm zero newly introduced duplicated functions)
   - `pytest backend/tests` (whenever touching `backend/`)
