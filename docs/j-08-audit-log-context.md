# J-08 — Platform Audit Log context and database setup

- **Ticket** J-08 — Replace the audit-log placeholder with a real event viewer
- **Checkout at handoff** `feature/J-15` at `d857936`, with the J-08 route wiring in the working tree
- **Application route** `/account/system-admin/audit-log`

## Issue

The System Admin Audit log route showed generic **Workspace controls** and **Audit events** panels. The existing Supabase reader needs a matching event table and a recording trigger to display actual platform access changes.

## Three files in this handoff

| File | Change |
| --- | --- |
| [`src/app/account/system-admin/[section]/page.tsx`](../src/app/account/system-admin/%5Bsection%5D/page.tsx) | Checks for an active platform administrator, renders `PlatformAuditLog` for the `audit-log` section, and forwards query parameters for filtering and pagination. Other sections still render through `WorkspaceSection`. |
| [`src/features/workspace/components/workspace-section.tsx`](../src/features/workspace/components/workspace-section.tsx) | Removes the System Admin Audit log placeholder now that the route renders the event viewer. |
| [`src/components/dashboard/workspace-guide.tsx`](../src/components/dashboard/workspace-guide.tsx) | Adds the **Audit log** step to the System Admin guide. The step explains and highlights the existing audit destination. |

The route also depends on [`platform-audit-log.tsx`](../src/features/system-admin/components/platform-audit-log.tsx) for the viewer and [`platform-audit-events.ts`](../src/lib/supabase/platform-audit-events.ts) for the server-side Supabase query. The current viewer imports [`audit-date-field.tsx`](../src/features/system-admin/components/audit-date-field.tsx) for the calendar buttons. Include these dependencies if they are missing in the receiving checkout.

## Supabase requirements

The reader queries **`public.platform_audit_events`**. Rows in a manually created table named `audit_table` are outside that query. Configure the expected table through the reviewed J-08 SQL so event recording and access rules are installed together.

| Column | Expected type and values |
| --- | --- |
| `id` | UUID primary key |
| `occurred_at` | Non-null `timestamptz` displayed in UTC |
| `actor_user_id` | Nullable UUID. A database operation without an authenticated app user displays as **Database system**. |
| `action` | `platform_admin.granted` or `platform_admin.revoked` |
| `target_user_id` | Non-null UUID of the affected account |
| `outcome` | `succeeded` |
| `scope` | `platform` |

The draft installs a trigger on `public.platform_administrators`. Committed grants and revocations produce audit rows in the same transaction as the assignment change. The app reads through the signed-in session. Its route guard and the draft's RLS policy require an active platform-admin assignment. App roles have no direct write grants to the audit table. Events contain account identifiers and fixed audit fields. Company HR activity, failed attempts, raw payloads, and credentials are outside this event scope.

## Setup and verification in the test environment

1. Point the JuanT checkout's `.env.local` at the approved Supabase test project using `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Restart the dev server after changing these settings.
2. Have the database owner review the J-08 SQL against that project's schema and apply the approved version in the test environment. The project must already have `public.platform_administrators` with UUID `user_id` and boolean `active`.
3. Sign in with an existing active System Admin test account and open **Audit log**. Clear filters before checking for the first event.
4. Use an authorized grant or revocation on a disposable test account. Verify the action, target, outcome, UTC timestamp, platform scope, and actor. Reload to confirm the event persists, then test an action and date filter. Verify that an HR or Employee account without platform-admin access cannot open the viewer.
5. Record the shared-environment result and have the developer and manager review retention and integrity requirements before using the log for operational records.

This read-only query checks whether the expected table and recording trigger are present in the selected Supabase project.

```sql
select
  to_regclass('public.platform_audit_events') as expected_event_table,
  exists (
    select 1
    from pg_trigger
    where tgrelid = to_regclass('public.platform_administrators')
      and tgname = 'record_platform_admin_audit_event'
      and tgenabled in ('O', 'A')
  ) as recording_trigger_enabled;
```

### SQL draft location

The historical draft is called `docs/j-08-platform-audit-events-draft.sql`. It is available in the local JuanT Git stash and absent from this checkout's tracked files. This command displays the draft for review in the original checkout.

```powershell
git show 'f4f4d1f97d5d4dcda787e3182c3d967fed37fd05:docs/j-08-platform-audit-events-draft.sql'
```

The receiving checkout needs the reviewed SQL from the database owner because the local stash does not travel with the three TypeScript files.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| **Workspace controls** placeholder | The running checkout needs the System Admin route wiring in `[section]/page.tsx`. |
| **The platform audit table is missing or incomplete** | Check which Supabase project the app uses, then confirm `public.platform_audit_events` and its columns exist there. |
| **This session cannot read platform audit events** | Check the account's active platform-admin assignment and the table's SELECT grants and RLS. |
| **No recorded platform admin grants or revocations are visible** | Clear filters and verify the recording trigger is enabled. A committed, controlled access change should produce a new event. |

## Verification status

[Earlier J-08 verification](./context-file-tickets.md#j-08--replace-the-audit-log-placeholder-with-a-real-event-viewer) records local PostgreSQL tests for event creation, permissions, and persistence. The later browser checks used synthetic Supabase responses. Deployment and controlled-event verification in the team's shared Supabase environment are pending.
