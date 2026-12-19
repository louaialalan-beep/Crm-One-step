# Crm OneStep — Architecture & Engineering Constitution

> **Single Source of Truth.** Every developer and AI coding assistant working in this repository MUST follow this document before adding or modifying code, schemas, routes, or utilities.

## 1. Brand & Product Identity
- **Official Product Name:** `Crm OneStep`
- **Forbidden Legacy Names in UI / Metadata:** `Crm-One-step`, `One-step`, `رواق CRM`, `org_riwaq_main`, `Zoho` (never expose internal legacy IDs or competitor names in user-facing labels).
- **Language & Direction:** Arabic-first (`lang="ar"`, `dir="rtl"`), font `Cairo`, currency formatted strictly via `formatCurrency()` (`ر.س` in Arabic UI — never mix `SAR` and `ر.س` in the same view).

## 2. Canonical Stack (One Backend, One Database)
- **Database:** PostgreSQL with Row-Level Security (`RLS`) enforced on `org_id`.
- **Backend API:** Python `FastAPI` + `SQLAlchemy` + `Alembic` (`backend/app/`).
- **Frontend:** `React` + `TypeScript` (`strict: true`) + `Vite` + `Tailwind CSS` (`src/`).
- **Rule:** Do **NOT** introduce a second backend or second database. During migration away from the legacy Express/Firestore prototype (`server.ts` / `firestore.rules`), no new features may be added to `server.ts` or Firestore collections — all new tables go into `backend/app/db/models.py` + Alembic migrations, and all new endpoints go into `backend/app/api/v1/`.

## 3. Canonical Naming Contract (`snake_case` everywhere in DB & API)

| Concept | Canonical Name (USE THIS) | Forbidden Variants (DO NOT USE) |
| :--- | :--- | :--- |
| Tenant / Organization ID | `org_id` | `orgId` (allowed only in React Router URL params like `/portal/:orgId`) |
| Permanent Customer ID | `lead_uid` (`RWQ-xxxxx`) | `unique_id` (remove duplication in payloads) |
| Lead Foreign Key | `lead_id` | `leadId` |
| Contact Foreign Key | `contact_id` | `contactId` |
| Account Foreign Key | `account_id` | `accountId` |
| Deal Foreign Key | `deal_id` | `dealId` |
| Record Owner | `owner_id` | `ownerId` |
| Timestamps | `created_at`, `updated_at`, `deleted_at` | `createdAt`, `updatedAt`, `deletedAt` |
| Full Name | `full_name` | `fullName` |
| Phone Number | `phone` | `phone_number` |
| Workflow Tables | `workflow_rules`, `workflow_logs` | `workflows` |
| WhatsApp Messages | `whatsapp_messages` | `messages` (unless explicitly unified with a `channel` column) |
| Tasks & Activities | `activities` | separate disconnected `tasks` store |
| Call Logs | `call_logs` | `calls` |
| Campaigns | `campaigns` | `whatsapp_campaigns` |
| Custom Functions | `custom_functions`, `function_execution_logs` | `functions` |
| LocalStorage Prefix | `crm_onestep:${org_id}:<module>` | `riwaq_*`, `crm_enterprise_*`, `crm_zoho_*`, `crm_one_step_*` |

*Frontend Rule:* If React components prefer `camelCase` internally, perform conversion in **one** typed mapper layer inside `src/services/apiClient.ts` — never mix `snake_case` and `camelCase` inside the same object or API payload.

## 4. Core Domain Rules (Non-Negotiable)
1. **Strict Tenant Isolation:** Every query, insert, update, delete, background job, webhook, and `localStorage` entry MUST be scoped by `org_id`.
2. **True Lead Separation:** `leads` is strictly for individual qualification (`جديد`, `تم التواصل`, `مؤهل للتحويل`, `غير مهتم`). No B2B company bloat, no manual rating, and no monetary prices in the Leads Kanban.
3. **Permanent `lead_uid` Inheritance:** Every Lead gets `lead_uid` (`RWQ-xxxxx`) on creation and passes it to `contacts` (mandatory), `accounts` (optional), and `deals` (optional) on **Convert Lead**, migrating all `touchpoints`, messages, and `activities`.
4. **Automation Execution Order:** `Assignment Rules -> Review Process -> Scoring Rules -> Workflow Rules -> Approval Process -> Blueprint (Before / During / After)`.
5. **Security & Access Control:**
   - Every `/settings/*` route MUST be wrapped in `AdminRouteGuard` (both in UI navigation and backend API role checks). Non-admin profiles (`SDR`, `Sales Rep`) receive `403 Forbidden` and an Arabic unauthorized screen.
   - Public Customer Portal (`/portal/:orgId`) must NEVER expose `internal_note` comments.
   - Encrypt third-party secrets (Meta, SMTP/IMAP, Telephony, `org_secrets`) at rest with `AES-256-GCM`; never expose API keys (`GEMINI_API_KEY`, etc.) to the browser bundle.

## 5. API Conventions
- **Prefix:** All authenticated REST endpoints live under `/api/v1/<resource>`.
- **Webhooks:** `/api/v1/webhooks/<provider>` (e.g., `/api/v1/webhooks/meta` with `X-Hub-Signature-256` verification, `< 2s` `200 OK` + async worker queue).
- **No Hardcoded IDs:** Never hardcode record IDs (e.g., never call `/api/campaigns/camp_01/launch`).
- **Validation:** Validate all inputs with `Pydantic` (backend) and `Zod` (frontend) with clear Arabic error messages. Reject alphabetic characters in phone inputs (`^[0-9+\s-]+$`).

## 6. Shared Utilities Registry (`src/shared/utils/`)
**Before writing any helper function, check this folder first.** Do NOT re-implement these inside pages, modals, or contexts:

| File | Required Shared Functions (Replaces Duplicates) |
| :--- | :--- |
| `src/shared/utils/phone.ts` | `normalizePhone`, `validatePhone` (replaces 5 copies incl. `cleanPhone`) |
| `src/shared/utils/csv.ts` | `escapeCsvCell`, `splitCsvRow` (replaces 3 copies each) |
| `src/shared/utils/date.ts` | `normalizeTimestampString`, `matchesDateFilter` (replaces 5 copies) |
| `src/shared/utils/storage.ts` | `readLocalJson`, `writeLocalJson` scoped to `crm_onestep:${org_id}:` |
| `src/shared/utils/channel.ts` | `normalizeChannelKey`, `renderChannelPill` |
| `src/shared/utils/formatters.ts` | `formatCurrency` (`ر.س`), `formatArabicCount`, `getArabicInitials`, `getShortCity`, `getToneIndex` |

## 7. Repository Hygiene
- Keep **all** frontend source inside `src/` only. Delete empty/re-export root shims (`app/`, `components/`, `lib/`, `types/`).
- Do NOT store design reference dumps or Stitch screenshots inside `public/` (move `public/assets/aistudio/` outside `public/`).
- Every settings route must point to a real component (no `ModulePlaceholderPage` for live features like `/settings/recycle-bin`) and have no duplicate aliases (keep `/settings/scoring-rules`, redirect `/settings/ai-scoring`).

## 8. Mandatory Quality Gates (CI / Pre-Merge)
No PR or AI-generated change is complete until these pass:
1. **Type Check:** `npx tsc --noEmit` (zero errors).
2. **Duplicate Code Check:** `npx jscpd src/ --min-lines 8 --threshold 3` (blocks copy-pasted functions).
3. **Frontend Tests & Build:** `npm test` (Vitest) + `npm run build`.
4. **Backend Tests & Migrations:** `pytest backend/tests` (covering `org_id` RLS isolation, `lead_uid` conversion, FLS, and ZATCA) + clean `alembic upgrade head`.
