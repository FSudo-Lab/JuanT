---
title: JUANT — Shared Development Database Context
project: JUANT
organization: FsudoLab
version: '0.1'
updated: 2026-11-26
status: Phase 1A draft — NOT deployed or runtime-tested
tags: [juant, supabase, database, 3nf, ai-handoff]
---

# JUANT — Shared Development Database Context

**Audience:** authorized JUANT developers, technical leads, and their coding assistants.
**Purpose:** a single handoff for module-by-module development; describes the current database contract candidate, decisions, pending work and safe collaboration boundaries. It does not authorize a database deployment.

## 1. Project and task

JUANT is an HR management platform with employee, HR and system-admin screens. The source audit found a frontend prototype with mock data, simulated login, component state and localStorage; no actual database data layer or real authentication session. The current high-priority, system-wide backend-integration task is to connect the application to a shared development database, establish relational tables, replace mocks, support authorized CRUD, persist changes and handle database errors. None of those application-level acceptance criteria has been verified yet.

| Item | Current context |
| --- | --- |
| Repository | https://github.com/FSudo-Lab/JuanT |
| Shared integration branch | `development` (not `main`) |
| Database task branch | `feature/supabase-dev-integration` |
| Audited HEAD | `39aabbae48c0ca6d79b996d21908c42f2356c592` |
| Stack (declared in manifest) | Next.js 16.4.0 App Router, React ^19, TypeScript 5.7.3, Tailwind ^4.3.3, pnpm 12.3.4 |
| Prototype URL | https://juant-xi.vercel.app/ |
| Shared database target | `JUANT-DEV`, PostgreSQL on Supabase |
| Supabase organization | `FsudoLab - Development` |
| Region | Singapore (`ap-southeast-1`); reported by task owner, not independently verified in the audit |
| Business timezone | `Asia/Manila` (default in draft; hosting region is independent) |
| Dashboard access | Developer invitations reported sent; acceptance/individual access must be confirmed |
| GitHub–Supabase integration | Not connected; optional and not a blocker for SDK or CLI workflows |
| Database normalization | Third Normal Form (3NF) baseline; document justified exceptions |

The old Sydney project was reported deleted by the task owner. Do not use its credentials. The Singapore project creation is user-confirmed, not proof of application connectivity. The audited commit matched local development references, but no remote fetch was performed by Codex; current remote freshness is unknown. The proposed team workflow is one feature branch per task and PRs into `development`, subject to the company's approved branch rules.

## 2. Status — read before coding

- Repository architecture audit: completed by static inspection. It identified 66 candidate tables and 95 logical relationships for the wider system; these are not approved DDL.
- Phase 1A: a timestamped five-table migration, local rollback test script and review report were prepared by Codex. Static review only. Files were untracked at the end of the review, not committed/pushed/merged.
- SQL parsing/application, triggers, constraints and actual role-denial tests: **NOT RUN**. Codex found no local Supabase CLI, Docker, psql or PostgreSQL stack in its checked environment.
- Shared JUANT-DEV migration: **NOT APPLIED / NOT VERIFIED** in the supplied evidence. Do not treat this draft as a live database contract.
- RLS is enabled in the draft, but there are zero allow policies and no app grants. The five tables are deliberately inaccessible to normal application API roles, including `service_role` under the draft ACLs.
- No application SDK, Auth session, provisioning, seed data, CRUD, error handling or persistence verification has been implemented in this phase.

**Decision:** do not run either the original `001-JUANT-Foundation-DRAFT.sql` or the revised migration against shared DEV or production until the responsible lead approves the pending decisions, local tests pass, and shared deployment is explicitly authorized. Do not use shared DEV as a disposable test database.

## 3. Canonical files and versioning

The latest candidate is the Codex migration below, **not** the original Downloads SQL draft. Use these paths in the database task branch when available:

| File | Purpose |
| --- | --- |
| `docs/ai-context/001-database-audit.md` | Source-based module inventory, proposed full logical schema and blockers |
| `supabase/migrations/20261126022728_foundation.sql` | Latest Phase 1A SQL candidate |
| `supabase/tests/20261126022728_foundation.test.sql` | Plain psql regression checks, rollback-only fixtures, local only |
| `supabase/tests/README.md` | Local test prerequisites and command templates (reported created; not supplied to this handoff review) |
| `docs/ai-context/002-foundation-migration-review.md` | Detailed review, exact data dictionary, ERD and test status |

The first developer receiving this context may not have the above files until the database lead shares them or the reviewed changes are committed to an accessible branch. Ask the lead rather than independently recreating these migrations. Never create an alternative migration with the same table names. After deployment, do not edit already-applied migrations; use a new reviewed migration for changes.

## 4. Phase 1A — exact candidate table contract

The following dictionary reflects the revised Codex SQL, not the original broader proposal. Every table has common columns `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`, and `row_version bigint NOT NULL DEFAULT 1 CHECK (row_version > 0)`. The trigger overrides initial metadata and increments version on every UPDATE (even no-op). This does not yet implement optimistic concurrency checks; later commands must compare the expected version atomically.

| Table | Columns besides common metadata | Keys and rules |
| --- | --- | --- |
| `public.organizations` | `id uuid` generated; `name text` required; `timezone text` required default `Asia/Manila`; `state text` required default `Draft` | PK `id`; trimmed nonblank name/timezone; state `Draft`, `Active`, `Archived`. Names are not assumed globally unique; timezone validity is deferred. |
| `public.user_profiles` | `user_id uuid` required | PK and FK to `auth.users(id)`; identity shell only. No email, display name, password or auto-provisioning hook. |
| `public.organization_memberships` | `organization_id uuid`; `id uuid` generated; `user_id uuid`; `workspace_role text`; `state text` (all required) | PK `(organization_id,id)`; UNIQUE `(organization_id,user_id)`; FK to organization and user profile. Roles `Employee`, `HR`; states `Active`, `Inactive`; explicit state, no default. Provisional vocabulary only, not a grant. |
| `public.departments` | `organization_id uuid`; `id uuid` generated; `name text`; `state text` default `Active` (all required) | PK `(organization_id,id)`; FK to organization; unique expression index `(organization_id,lower(name))`; trimmed nonblank name; state `Active`, `Archived`. No parent/head hierarchy yet. |
| `public.employees` | `organization_id uuid`; `id uuid` generated; `employee_number text` required; `department_id uuid` nullable; `employment_type text` nullable; `status text` required default `Probation`; `membership_user_id uuid` nullable | PK `(organization_id,id)`; UNIQUE `(organization_id,employee_number)` (case-sensitive); UNIQUE `(organization_id,membership_user_id)` (multiple NULLs allowed); tenant-qualified department and membership FKs; types `Probationary`, `Regular`, `Contractual`; statuses `Active`, `Probation`, `Inactive`. |

Generated IDs use `pg_catalog.gen_random_uuid()`. Every FK explicitly restricts updates/deletes. Every tenant-local ID is scoped by `organization_id`, not separately globally UNIQUE. Department and membership links must use the same tenant ID. Do not infer active-parent requirements, allowed lifecycle transitions or permission rules from these constraints; those are deferred. There is no separate Manager or System Admin workspace role in the SQL.

```mermaid
erDiagram
    AUTH_USERS ||--o| USER_PROFILES : identity_shell
    USER_PROFILES ||--o{ ORGANIZATION_MEMBERSHIPS : joins
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERSHIPS : contains
    ORGANIZATIONS ||--o{ DEPARTMENTS : contains
    ORGANIZATIONS ||--o{ EMPLOYEES : employs
    DEPARTMENTS o|--o{ EMPLOYEES : optional_same_tenant_department
    ORGANIZATION_MEMBERSHIPS o|--o| EMPLOYEES : optional_same_tenant_subject_link
```

`auth.users` is Supabase-managed, not a sixth custom table. The employee→membership link references `(organization_id,user_id)`, not the membership's local `id`. Multiple memberships across organizations and one linked employee per user per tenant are provisional decisions. Do not use an email, URL role or employee name as proof of identity.

### 3NF rationale

Each relation represents a single fact, with attributes dependent on the full key. Organization details are not copied into membership rows; department names are not copied into employees; user credentials remain in managed Auth. `lower(name)` is an expression index rather than a redundant stored derived column. The candidate design is consistent with 3NF under the stated functional dependencies; approval depends on actual business rules. Future historical payroll facts and minimized audit event snapshots require explicit modeling, not arbitrary denormalization. Never store calculated headcount, balances, or totals redundantly unless justified and reconciled.

### Important omissions for downstream developers

The current migration **does not have employee full name, work email, position, hire date, display name, private profile, government IDs, contacts, hierarchy or audit-event tables**. A developer working on a roster cannot assume these columns already exist. Do not invent them in a separate migration without coordinating with the database lead. No attendance, leave, payroll, evaluation, 201 files, permissions or invitation tables exist in Phase 1A. The prior 66-table audit is a proposal only.

## 5. Security and API contract

- Supabase Auth is the future identity provider. The prototype's demo login, role URL and browser permissions are not security boundaries. Derive actor from a verified session; verify active membership and domain capability on the server/database.
- The migration uses a `postgres` trusted owner preflight; `public.juant_foundation_touch()` is SECURITY INVOKER with fixed `pg_catalog` search path. Identity and tenant key updates are rejected; timestamps and row version are server-managed.
- Five RLS-enabled tables, zero policies. Object privileges revoked from PUBLIC, `anon`, `authenticated`, `service_role`. Postflight checks ownership, unexpected ACLs and effective role privileges. There is no global default-privilege rewrite. RLS alone does not restrict owners or BYPASSRLS roles; object privileges matter. Runtime behavior is not yet proven.
- Future access policies must check tenant AND resource/actor scope, with per-operation grants. Employee sees only own data plus explicitly approved peer directory fields; HR access must be scoped; platform administration does not automatically confer private HR/payroll access. No blanket allow policy, self-promotion or broad service-role bypass to make UI work.
- Add the reviewed audit-event mechanism before enabling application mutations. Sensitive operations (approval, clock correction, payroll release, privilege changes) need guarded transactional commands and appropriate audit evidence.
- Use synthetic test data only. No real HR records, government identifiers, employee documents or payroll details in shared DEV without explicit authorization. No private credentials in prompts, context files, Git, Discord or logs.
- Supabase dashboard access is separate from application authorization. An invited project developer is not automatically an HR/Employee user of JUANT.

### Connection configuration (planned, not implemented)

The eventual SDK requires the correct project URL and public/publishable key (or approved legacy anon key), configured in local environment variables. Candidate Next.js names: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; confirm exact names with the integration lead. No actual values included. Keep `.env.local` ignored; commit only placeholder `.env.example` if approved. Server-only keys are never exposed to the browser, and must be reserved for specifically reviewed privileged operations. Do not add a parallel SDK client or new dependencies independently before the integration contract is agreed.

## 6. Module integration map (future scope; names are candidates)

| Module | Candidate relations / shared dependencies | Rules |
| --- | --- | --- |
| Identity and company access | Auth, organizations, profiles, memberships; later platform authority, permissions, invitations and audit | First approve tenant, roles, provisioning and delegation. |
| Employee management / org structure | employees, departments; later private profiles, contacts, optional hierarchy | One canonical employee identity; no name-based joins. |
| Attendance and scheduling | schedules, schedule_days, schedule_segments, employee_schedule_assignments, holidays, attendance_days, attendance_punches | Confirm multiple/split shifts, overnight business date, timezone, location and corrections before finalizing. |
| Leave, overtime and approvals | requests, typed request details, request_decisions, leave_types, leave_entitlements, leave_charges | Single shared request lifecycle across employee and HR views; atomic decisions, no duplicate charging. |
| Documents / 201 files | file_assets, document_requirements, employee_documents, company_documents, document_acknowledgements | Private storage, authorized downloads, no persisted blob URLs. |
| Peer evaluation | evaluation_surveys, evaluation_categories, evaluation_questions, evaluation_departments, peer_reviews, peer_review_answers | Version definitions, check eligibility, hide reviewer identities from unauthorized payloads. |
| Recruitment / onboarding / offboarding | candidate_applications, onboarding_plans/items, offboarding_cases, clearance_items | Explicit employee mapping, no fake completion. |
| Payroll and final pay | payroll_runs, payslips, payslip_lines, government_remittances, final_settlements/lines | Immutable historical facts, exact numeric money, no invented payroll formula or legal rule. |
| FAQs / notifications / reporting | faqs, support_channels/tickets, notifications, report_requests | Real authorized shared data; no fake sent/ready status or generated mock fallback. |

This is a compact roadmap derived from the source audit, not a complete approved list. Defer unused/documentation-only workflows unless assigned. Favor a small end-to-end vertical slice (e.g., FAQ CRUD after approved auth and grants, or department CRUD) before expanding. Choice of first slice is pending lead approval.

## 7. Pending decisions / release gate

Resolve with founder or authorized technical lead:

1. Is organization the tenant? Multiple organizations per user? HR company-wide or team-specific?
2. Official application role/delegation model, Manager/power behavior, platform admin bootstrap, grant/revoke authority.
3. Canonical user-to-employee mapping, rehire/multiple employment, unlinked records, disabled membership and relinking.
4. First CRUD slice and acceptance scope, exact allowed fields and actions; archive vs hard delete, privacy and retention.
5. Later business rules: attendance/overnight, approval levels, leave accrual/charging, payroll input/release, document verification and review confidentiality.

Before shared deployment: verify project identity, freshness of development base, and absence of conflicting migrations; approve Phase 1A assumptions; test the paired migration in an explicitly verified disposable local Supabase database; record actual output and exit status; review failures, grants and ownership; get explicit authorization for shared deployment. The psql script is NOT pgTAP or `supabase test db`. It expects `juant_local_disposable=on`, trusted postgres, real Supabase Auth/API roles, and rollback-only synthetic fixtures. The operator flag alone does not establish locality. Do not point it at remote/shared DEV. No `db reset`, `db push`, linked project commands, or broad permissions to bypass the gate without approval. Coordinate a single migration operator and record applied versions; do not mix ad hoc SQL Editor changes with migration history without an approved reconciliation plan.

## 8. Developer collaboration workflow

- Fetch the latest development references, inspect `git status` and keep existing uncommitted work safe. Work on the assigned feature branch based on `development`; never push to `main` for this task. Do not switch branches over another developer's changes. Do not assume the database task branch is published yet.
- Before implementing a module, read the audit and current approved migrations, coordinate missing tables/fields and API contracts with the database lead, and record the dependency. If your module does not need live DB, continue assigned UI work with explicit mock mode; never claim integration complete.
- SQL changes use reviewed timestamped files under `supabase/migrations/`. No duplicate table creation, incompatible column rename, remote schema changes or permissive temporary policies. Never manually change another module's tables.
- Use typed domain data and shared services rather than a generic JSON table. Preserve stable IDs; remove mock fallback when the module is in actual integration mode. Distinguish loading, empty, unauthorized and error states. Only report success after server confirmation; handle conflicts and retries safely.
- Each module must demonstrate real app connectivity, permitted CRUD (including approved archive/delete semantics), database persistence across reload and second authorized user, invalid/denied operation tests and sanitized error handling. Owner-only SQL writes do not prove application CRUD. Test cross-tenant and same-tenant unauthorized access, not just hidden buttons.
- Update a context/handoff file per module with source files, migration dependencies, decisions, prompts, commands, results (PASS/FAIL/NOT RUN) and unresolved questions. Open PR to `development` following team policy. Never include secrets or private fixtures.

## 9. Copy-ready AI onboarding prompt

> Act as an authorized JUANT developer working on my assigned module. Read this context, then inspect the actual local repository, current Git branch, HEAD, working tree, approved migration files and relevant module source. Treat this context as a candidate Phase 1A database contract, not deployed schema. Identify which fields, tables and access capabilities my module requires; distinguish confirmed facts from assumptions. Coordinate changes with the database lead and use approved shared entities instead of duplicating data or inventing columns. Maintain 3NF, tenant-qualified foreign keys, least privilege, Auth-derived identity and history preservation. Never connect to or modify the shared Supabase project, run migrations, seed real data, loosen RLS, install tools or change other modules without the relevant explicit approval. Do not push or modify main. If a dependency is blocked, report it and continue only safe work within the assigned scope. Produce a concise implementation plan before coding and save a module handoff in `docs/ai-context/` documenting files, decisions, exact commands/tests, results and next steps. Do not label unexecuted tests PASS or claim mock behavior as real persistence. No secrets in output.

## 10. Latest handoff and acceptance tracker

| Acceptance criterion | State |
| --- | --- |
| Supabase configured and connected to the system | Project reported created; app not connected/tested |
| Required database tables and relationships established | 5-table candidate drafted; not applied, full scope pending |
| Mock data replaced | Not implemented |
| Functional CRUD | Not implemented/tested |
| Changes reflected in database | Not verified |
| Database connection errors handled | Not implemented |

**Next action:** share this context with the assigned developer and database lead. Obtain B0 decisions and complete the local SQL test gate; after successful validation and authorization, apply the approved migration once, record its deployment status, and design Phase 1B Auth/RLS/grants/audit and the first real CRUD slice. Do not interpret the handoff as a deployment instruction.

### Source provenance and review limitations

This handoff consolidates the user-reported Supabase setup and Git workflow, the earlier Codex database audit, and three supplied Phase 1A artifacts: revised migration SQL (`Pasted text (2).txt`), rollback regression script (`Pasted text (3).txt`), review report (`Pasted markdown (3).md`). The assistant inspected the supplied text and summarized the candidate contract; no repository or database changes, runtime tests, remote verification or Git push were performed for this handoff. The exact live schema and latest GitHub state are unverified. Update this file after an authorized deployment or design change; preserve prior decisions in a versioned history.
