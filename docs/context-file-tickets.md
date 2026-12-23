# Session Context

## J-00 — Remove v0 placeholder branding and apply JuanT branding

### Completed

- Updated the root title, description, and generator metadata in `app/layout.tsx` to use JuanT branding.
- Used `public/JuanT Logo.jpeg` for the favicon, Apple touch icon, and social previews.
- Replaced the black JT tile in the homepage header with the supplied blue logo and kept the JUANT wordmark next to it in `app/landing-nav.tsx`.

### Files changed

`app/layout.tsx`, `app/signin/layout.tsx`, dashboard page files under `app/dashboard/[role]/`, `public/JuanT Logo.jpeg`, and `app/landing-nav.tsx`.

## J-01 — Separate demo access from production authentication

### Completed

- Separated demo sign-in and dashboards from `/signin`. The demo code lives in `app/_demo`, which has no accessible route. A future System Admin entry point is planned for J-26.
- Connected `/signin` to Supabase Auth. A provisioned test account signed in successfully. Account creation is tracked in J-22.
- Added server-side role checks for Employee, HR, and System Admin. Employee and HR access is scoped to the user's active organization membership. System Admin access uses an active platform assignment.
- Added role-specific dashboards and section routes that reuse the demo's layout and navigation. Modules awaiting live data show unavailable states.

### Files changed

`app/_demo/`, `app/signin/`, `app/account/`, `components/dashboard/`, `lib/navigation.ts`, `lib/supabase/server.ts`, `lib/supabase/workspaces.ts`, and `supabase/setup/j01-role-testing.sql`.

### Verification

- TypeScript passed. Real sign-in rejected all three demo credentials. Local checks confirmed that 46 dashboard and section URLs redirect signed-out users to `/signin` and that the old demo URLs return 404.
- Pending verification includes landing on the correct page for all three test roles, denial of wrong-role and cross-company requests for pages, data, and files, sign-out, session expiry, and demo data separation as live modules are connected.
- Account recovery still needs implementation and testing. Developer review is pending. Manager approval of the role permission matrix and company boundaries was deferred.

## J-02 — Fix the mobile homepage menu

### Completed

- Connected the hamburger to an expandable navigation panel in `app/landing-nav.tsx`.
- The panel links to Platform (`#platform`), Why JuanT (`#why-juant`), Contact (`#contact`), and Sign in (`/signin`).
- The button switches between Open menu and Close menu and exposes its state through `aria-expanded`. Escape closes the panel and returns focus to the button.
- The desktop navigation is displayed at the 768px breakpoint and above.

### Files changed

`app/page.tsx` and `app/landing-nav.tsx`.

### Verification

- Confirmed that the button opens and closes the panel at 390px in Edge and that the expanded state appears in the browser accessibility tree.
- Full keyboard, viewport, and desktop verification is pending.

## J-03 — Make employee request entry points functional

### Implemented

- All six request types reuse the existing employee forms, field validation, Pending status, history, and submission retry protection. Leave Management uses the policy-based form from J-13.
- Active HR members can review their company's requests, approve or decline Pending requests, and record who made each decision. The employee's request and leave histories display the saved status.
- The live Approval Center follows the demo's four category tabs, Pending count badges, summary cards, and request table. All six request types are visible under All requests.
- The table shows up to 10 rows per page, with Pending requests first and older requests first within each group. Previous and Next preserve the category. Status filters and search apply to the current page.
- Clicking a request row opens a details dialog. Approve and Decline use separate confirmation dialogs. Keyboard users can open details from the request title and dismiss the dialog with Escape.

### Database changes

- The separately supplied `j-03-request-approvals.sql` adds company-scoped queue and decision functions. A row lock prevents conflicting decisions from overwriting one another and a repeat of the same decision by the same reviewer succeeds safely.
- The optional `j-03-approval-summary.sql` adds exact company-wide Pending counts. Without it, the UI uses the first batch from each Pending-first queue and shows a lower bound when the batch is full. Weekly decision counts and average turnaround show **Unavailable** because decision timestamps are not recorded.

### Verification

- TypeScript, diff checks, and all 27 existing application tests passed.
- Isolated PostgreSQL verified submission and decision for all six request types, submission and decision retries, category filtering, pagination, employee status visibility, cross-company denial, and direct-write denial.
- The live HR queue was observed displaying requests. A complete signed-in employee-to-HR browser test in JUANT-DEV remains pending.

## J-04 — Repair and verify employee document downloads

- High-priority confirmed download failure. Local branch `bug/J-04` starts at fetched `origin/development` commit `6283c85`, including the merged J-18 work.
- Trello reported that **Download Employment contract** produced neither a file nor feedback. The parked prototype contained eight document buttons and four payslip PDF buttons. The authenticated pages previously showed placeholder panels.
- The ticket covers the authenticated Employee download flow and an individual check of every prototype control. The developer owns approval of file access and the approved file inventory.

### Implementation

- Employee **My Documents** shows the eight document controls. **Payroll & Payslips** lists released PDFs under the signed-in employee's company and account. The server uses the authenticated user ID and verifies an active Employee membership in the requested company before contacting Storage.
- The same-origin route serves vetted PDF filenames as private, non-cacheable attachments and validates that the body has a PDF header. Missing or invalid files, denied access, an expired sign-in, and failed requests have visible feedback. The parked demo routes continue to return 404.
- The review SQL creates a dedicated private bucket if needed. It restricts reads to the matching active Employee and prevents direct uploads, updates, and deletes by app roles. The draft makes no production schema or file changes until approved and applied. See [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

- Download buttons share a fixed-width action column in My Documents and Payslip History. Feedback has reserved space below each row so loading and messages keep the buttons aligned.

### Files changed

| File | Purpose |
| --- | --- |
| `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx` | Mount the document and payroll views on the existing authenticated Employee routes. |
| `src/app/api/workspaces/[organizationId]/employee-downloads/[fileName]/route.ts` | Route same-origin PDF downloads to the protected server handler. |
| `src/features/employee/components/employee-files-page.tsx` | Render the document catalog and released payslip list with a fixed action column. |
| `src/features/employee/components/employee-download-button.tsx` | Save PDFs, preserve the button width, and show feedback in its own row. |
| `src/features/employee/lib/download-catalog.ts` | Map supported documents and valid payslip period filenames. |
| `src/lib/supabase/employee-downloads.ts` | Check the session and company membership, scope Storage reads, and return PDF attachments. |
| `docs/j-04-employee-download-storage.sql` | Supply the private Storage setup and policies for developer review. |
| `docs/context-file-tickets.md` | Document scope, the per-control QA results, and deployment prerequisites. |

### Download inventory

Headless Edge saved each synthetic PDF at 1440 × 900 desktop and 390 × 844 mobile emulation. Tests compared the saved files with their expected filenames and bytes, and checked their PDF headers and cross-reference offsets.

| Control | Expected PDF | Desktop | Mobile emulation |
| --- | --- | --- | --- |
| Employment contract | `employment-contract.pdf` | Pass | Pass |
| Job description | `job-description.pdf` | Pass | Pass |
| Certificate of Employment | `certificate-of-employment.pdf` | Pass | Pass |
| BIR Form 2316 | `bir-form-2316.pdf` | Pass | Pass |
| SSS E-1 form | `sss-e-1-form.pdf` | Pass | Pass |
| PhilHealth MDR | `philhealth-mdr.pdf` | Pass | Pass |
| Employee handbook | `employee-handbook.pdf` | Pass | Pass |
| Data privacy policy | `data-privacy-policy.pdf` | Pass | Pass |
| September 16–30 payslip | `payslip-2026-09-16_to_2026-09-30.pdf` | Pass | Pass |
| September 1–15 payslip | `payslip-2026-09-01_to_2026-09-15.pdf` | Pass | Pass |
| August 16–31 payslip | `payslip-2026-08-16_to_2026-08-31.pdf` | Pass | Pass |
| August 1–15 payslip | `payslip-2026-08-01_to_2026-08-15.pdf` | Pass | Pass |

### Additional verification

- Browser tests passed missing-file, access-denied, and offline feedback. Signed-out requests returned 401, and HR and cross-company requests returned 403 before contacting Storage. Two Employees requesting the same filename received different, correctly scoped fixture bytes.
- Tests confirmed private attachment headers, rejected invalid and draft filenames, and verified that both parked demo document and payroll paths return 404.
- Local PostgreSQL tests passed private-bucket enforcement, repeat setup, own-file reads, peer and company isolation, anonymous/HR/inactive denial, nested-key denial, and direct-write denial. Existing unrelated bucket permissions were covered by the same test.
- `corepack.cmd pnpm exec tsc --noEmit --incremental false`, `git diff --check`, and the 27 existing request tests passed. `corepack.cmd pnpm build` passed with synthetic settings after retrying the existing Next.js advisory.

- Final button-layout verification passed in Edge for Documents and Payslip History at 320 × 568, 390 × 844, 1024 × 768, and 1440 × 900. All eight page-and-size checks held button position and size through loading, HTTP 503, offline feedback, and a successful PDF save.

### Deployment and QA handoff

1. Have the developer review [the Storage setup](./j-04-employee-download-storage.sql) against the target project's file inventory and policies. Apply the approved version in a test environment.
2. Upload approved PDFs via the Storage Dashboard or authorized uploader to the private `employee-downloads` bucket. The contract key is `<organization_id>/<auth_user_id>/documents/employment-contract.pdf`. Upload payslips under `<organization_id>/<auth_user_id>/released-payslips/` only after release, using the filenames in the inventory format.
3. Confirm the approved contract content using an active Employee test account, then cross-check a second employee and company. Physical-phone testing and end-to-end testing with approved files in shared JUANT-DEV are pending.

## J-05 — Correct HR attendance shortcut destination

- User confirmed Approval Center, Attendance tab as the approved destination.
- Team pulse now reads **Review attendance requests** and opens the same organization's `approval-center?tab=attendance`.
- The authenticated Approval Center now has tabs with unavailable-data panels. Scope is shown as all team members in this workspace, all dates.
- **Open approval center** still opens All requests; missing/invalid tab values also default to All requests.
- TypeScript, whitespace checks, and rendered-component checks of both dashboard links, selected tabs, organization paths, and scope passed.
- Production build compiled but failed prerendering `/account`: Supabase is not configured locally. Authenticated browser click-through remains pending. Parked demo routes were outside scope.
- No database/API changes. No commit, push, or PR.

## J-06 — Give module and walkthrough links meaningful destinations

- Branch `bug/J-06` from `origin/development` at `d7d374b`.
- Trello reported that all three Explore module links and the walkthrough link landed in the email-only contact section.

### Completed

- Added distinct `#people-details`, `#work-details`, and `#pay-details` destinations. Each explains a use case and benefit for its module.
- Added `#walkthrough` with a three-step example covering onboarding, leave review, and payslip review.
- Used descriptive link names, focusable destination headings, and visible keyboard focus. The preview copy explains which workflows are planned and identifies payroll calculation and statutory filing as separate implementation work.

### Files changed

- `src/app/page.tsx` renders the marketing sections, links to the walkthrough, and updates related landing copy to reflect current availability.
- `src/features/marketing/components/landing-product-overview.tsx` defines the module cards, module-specific destinations, and product walkthrough.
- `docs/context-file-tickets.md` records J-06 scope, decisions, and verification.

### Verification

- Headless Edge desktop (1440 x 900) passed Tab and Enter activation for all four links, visible keyboard focus, focus on destination headings, and direct loads of all four fragments. Edge's accessibility tree contained the expected unique link names and matching headings.
- Headless Edge mobile emulation (390 x 844) passed all four touch activations, visible destinations, 44 px minimum link heights, and no horizontal page overflow.
- Verified distinct module copy, the ordered example walkthrough, planned workflow wording, and the existing contact email link.
- `corepack.cmd pnpm exec tsc --noEmit --incremental false` and `git diff --check` passed. Next.js production build passed with process-only loopback Supabase settings after retrying the existing Next.js advisory.

### Pending

- The manager should review the public-facing copy. Verification used Edge's accessibility tree and device emulation. A dedicated screen-reader session and a physical mobile device were outside this verification.
- Database migrations, API changes, and new dependencies were unnecessary for this ticket.

## J-08 — Replace the audit-log placeholder with a real event viewer

- Branch `task/J-08` from `origin/development` at `d7d374b`.
- Trello requests a trustworthy event viewer with explicit platform versus company scope, safe event fields, authorized filtering, persistence, and reviewed retention and integrity requirements.

### Completed

- Replaced the System Admin audit placeholder with a server-rendered, read-only viewer. It filters by event action and inclusive UTC date range, pages through results, and shows empty, invalid-date, missing-storage, and generic error states.
- Proposed initial events for successful grants and revocations of platform administrator access. The review-only SQL draft writes the event in the assignment transaction, derives the actor from `auth.uid()`, records the affected account, outcome, timestamp and platform scope, and excludes raw payloads and credentials. A missing app identity displays as Database system, which includes direct database operations.
- The existing active platform-admin route check is backed by an RLS read policy in the draft. App roles cannot insert, update, or delete audit rows and do not have direct execute permission on the trigger function.
- Updated the public homepage claims to describe previews and role-based workspaces. Company HR audit activity is outside the platform viewer's scope.

### Files changed

- `src/app/account/system-admin/[section]/page.tsx` wires the viewer into the authorized route.
- `src/features/workspace/components/workspace-section.tsx` removes the obsolete audit placeholder.
- `src/features/system-admin/components/platform-audit-log.tsx` implements filters, paging, the event table, and status messages.
- `src/lib/supabase/platform-audit-events.ts` queries a fixed set of fields on the server and validates filters and results.
- `src/app/page.tsx` updates the public claims about audit and payroll.
- `docs/j-08-platform-audit-events-draft.sql` holds the schema, triggers, grants, and RLS for review outside any automatic migration path.
- `docs/context-file-tickets.md` records scope, verification, and pending review.

### Verification

- Local PostgreSQL via PGlite verified grant and revocation events, actor attribution, no-op and rollback behavior, fixed event fields, active-admin reads, anonymous and unauthorized denial, write restrictions, and persistence after reopening the database.
- Next.js HTTP checks against a loopback API backed by the local database verified the platform admin table, signed-out redirect, HR denial before audit queries, action and UTC date filters, pagination, persistence on a fresh request, setup and error states, and the homepage copy.
- `corepack.cmd pnpm exec tsc --noEmit --incremental false` passed. The Next.js production build passed with process-only loopback settings after retrying the existing Next.js advisory.

### Pending developer and manager review

- Approve the event scope and confirm how privileged operations without a Supabase user identity should be attributed. The draft records assignment changes that commit. Failed attempts and company HR events need separately approved sources.
- Agree on the retention period, owner and process for scheduled deletion and legal holds, backups and restore verification, and any tamper-evident export requirements. Append-only app privileges protect against direct app-role edits. The database owner remains trusted.
- Validate the migration against the actual Supabase policies and role grants in an approved test environment, then verify a controlled event there. The draft has only been applied to a local synthetic database.

## J-12 — Replace generic browser titles

- Branch `task/J-12` from `origin/development` at `9aca7b6`.
- Trello asks for approved JuanT homepage metadata, recognizable feature and brand titles, removal of `v0 App` titles, and correct titles on direct load, navigation, and reload. Browser and share metadata must exclude private employee details.

### Completed

- Retained the J-00 homepage title `JuanT` and description `JuanT employee and HR workspace`, including the existing social previews. Verified that sign-in already renders `Sign in | JuanT`.
- Added `Your Account | JuanT` for the account picker and role-specific titles for the Employee, HR, and System Admin dashboards. Workspace sections use their existing headings with the JuanT suffix.
- Shared role labels and section lookup with dashboard rendering. Metadata uses known labels and does not read employee records or display URL identifiers.

### Files changed

- `src/app/account/page.tsx` adds the account picker title.
- `src/app/account/workspaces/[organizationId]/[role]/page.tsx` and its `[section]/page.tsx` add workspace dashboard and section metadata.
- `src/app/account/system-admin/page.tsx` and its `[section]/page.tsx` add platform dashboard and section metadata.
- `src/features/workspace/lib/workspace-section.ts` and `src/features/workspace/components/workspace-section.tsx` share the existing section lookup between metadata and rendered pages.
- `src/lib/config/roles.ts` and `src/features/workspace/components/role-dashboard.tsx` share role labels.
- `docs/context-file-tickets.md` records the scope, implementation, and verification.

### Verification

- Headless Edge with a loopback-only synthetic Supabase service passed direct load and reload for the homepage, sign-in, account picker, all three dashboards, and 40 dashboard sections. Also passed public sign-in navigation, client-side dashboard-to-section navigation, the unknown-section 404 check, and checks for one title and no `v0 App` or synthetic employee identifiers in reviewed metadata.
- `corepack.cmd pnpm exec tsc --noEmit --incremental false` passed. The Next.js production build passed with loopback-only synthetic settings after the first-run security advisory for the existing Next.js pin.
- Shared JUANT-DEV authentication remains unverified because approved local settings and test credentials were unavailable. The test service used synthetic records. No migrations, API changes, or new dependencies were needed.

## J-13 — Enable File a Leave Button and Leave Request Form

### Implemented; JUANT-DEV testing confirmed by user

- Branch `bug/J-13`, based on fetched `origin/development` at `40c42a90823ae2e21d820059e039450c1baea6dc`.
- The authenticated Employee Leave Management route now renders a live leave-history page. File a leave opens the existing shared request dialog, labeled Leave request, with required leave type, start/end dates and reason. Cancel/Escape close without filing and restore trigger focus.
- Both Leave Management and My Requests use the same leave form and records. The preview uses the saved company calendar: inclusive dates, configured working/calendar days, custom workweeks and one-off/recurring holidays. Reversed, excessive and zero-day ranges are blocked. Missing policies show an explanation and disable submission.
- Submission calls a dedicated `submit_leave_request` RPC so a missing database upgrade cannot silently save an uncalculated J-13 request. It delegates authentication, active Employee membership, validation, Pending defaults and retry protection to the existing J-14 RPC. Both employee histories are revalidated on success.
- The prepared database upgrade adds stored `leave_days` and `leave_policy_revision`, a revision foreign key, and a BEFORE INSERT trigger that reads/locks the current company calendar and computes the authoritative count. Caller-supplied counts are not accepted. Policy changes do not recalculate old requests; retries return the original request. Requests predating this upgrade display Not recorded for days.
- Shared dialog fixes retain dropdown selections after failed saves and close the native dialog before restoring focus. Errors retain entered values; pending submissions remain disabled. History shows Type, Dates, Days and Status, with five-row pagination, empty/error states and retry.

### Files changed

- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx`: route integration and loading boundary.
- `src/features/employee/components/leave-page.tsx`: leave filing entry and live history.
- `src/features/employee/components/new-request.tsx`: shared leave preview, policy availability and dialog fixes.
- `src/features/employee/components/requests-page.tsx`: saved calendar supplied to the existing Leave entry point.
- `src/features/employee/actions.ts`: leave-specific RPC, policy error messages and history revalidation.
- `src/lib/supabase/employee-requests.ts`: leave-only history/count filtering and stored calculation fields.
- `src/features/employee/actions.test.mjs`, `src/lib/supabase/employee-requests.test.mjs`: endpoint, policy errors, cache invalidation, history scoping and regression checks.
- `docs/context-file-tickets.md`: implementation and verification record.

### Verification

- `node --test src/features/employee/actions.test.mjs src/features/employee/lib/request-contract.test.mjs src/lib/supabase/employee-requests.test.mjs`: 27 tests passed.
- `pnpm exec tsc --noEmit --incremental false`: passed independently of the build's existing type-check bypass.
- `pnpm build --webpack`: passed on retry, using synthetic loopback configuration. Webpack was used because Turbopack rejected the isolated worktree's dependency junction. The installed Next.js version reported a pre-existing security advisory; dependency upgrades remain separate work.
- External SQL upgrade tested against synthetic local PostgreSQL 17 using the existing J-14/J-28 foundation and actual procedure definitions inspected read-only from JUANT-DEV: 29 checks passed. Includes inclusive counting, recurring/one-off holidays, custom workweeks, calendar days, same-day leave, invalid/zero/excessive ranges, Pending and revision defaults, historical preservation, retries across revisions, concurrent duplicate prevention, linked/unlinked Employees, direct-write denial and organization/user isolation.
- Playwright in isolated Edge passed 14 desktop and 18 mobile assertions, using synthetic identities and a loopback Supabase HTTP adapter backed by local PostgreSQL. Verified form opening, required fields, invalid ranges, day preview, Cancel/Escape, focus restoration, failed-save value retention, feedback focus, lost-response retry without duplication, immediate/reloaded history, policy/history failure states, retry and the shared My Requests entry. The form was inspected at 1440×1000 and 375×812; 812×375 landscape overflow and action scrolling were also checked. Screenshots and disposable fixtures remain outside the repository.
- The user confirmed that the upgraded leave workflow works in JUANT-DEV. This is user-reported verification; the automated browser checks above used the isolated local environment.
- A stricter keyboard check stopped when Tab reached browser chrome; it does not establish that focus can reach the underlying page. Full assistive-technology and cross-browser testing remain pending.

### Database / rollout status and limitations

- The SQL review artifact `j-13-policy-leave-upgrade.sql` is supplied separately, following the existing practice of keeping SQL drafts outside this repository. The user confirmed applying the upgrade to JUANT-DEV and successfully testing the workflow. Pre-upgrade read-only inspection of JUANT-DEV confirmed the prerequisite columns, constraints, procedures, SELECT grants, own-history/company-policy RLS, enabled RLS and absence of conflicting request triggers or J-13 objects. The script notifies the API to reload its schema. Production rollout is not verified.
- No shared employee records were read or created for these checks. No push, PR or deployment was performed.
- Existing leave-type choices remain application dropdowns. This ticket applies saved calendar/holiday policies; it does not infer eligibility, balances, half-days or enforcement rules from free-text policy descriptions. HR approval assignment/status changes remain J-03 scope.

## J-14 — Enable New Request Options and Request Submission

### Implementation prepared; verification pending

- Restored My requests in the authenticated Employee workspace with six request forms, real summary/history queries, reporting-period filters and pagination capped at five requests per page. Previous/Next preserve the selected period; summary counts cover the whole period. Demo routes and records remain isolated.
- Forms cover Leave, Overtime, Attendance correction, Schedule change, Certificate of Employment and Reimbursement. Required fields validate in the browser, Server Action and proposed database RPC. Overnight timestamps include dates and an explicit UTC offset.
- Submission checks authentication and active organization-scoped Employee membership. The RPC sets identity, filing timestamp, Pending status and an unassigned approver itself. Employee links are optional and retained when available; a missing HR employee record does not block an active Employee member.
- An unassigned approver displays as HR awaiting assignment. HR queue access, assignment and approval operations are outside this employee filing change. J-13 should reuse Leave records and add policy-based leave-day calculations; no calculation is claimed here.
- Last 30 days is the default rolling period for cards and history, per the user's updated requirement; All time is available. The label, URL parameter and database cutoff all use 30 days. History displays Request ID, Request Type, Request Details, Date Filed, Approver and Status, with explicit loading, empty and error states.
- Submission errors retain controlled form values. A per-form submission UUID and database uniqueness/advisory lock protect retries and concurrent duplicate submissions.
- Request history follows the supplied compact row reference: short display ID and type, a request summary, filed date and approver, and a right-aligned status. A downward chevron expands the full ID and details; native disclosure supports keyboard activation and rotates the chevron when open. TypeScript and diff checks passed; rendered desktop/mobile verification remains pending.
- Date and date/time fields have explicit calendar buttons that open native pickers. Leave type, COE purpose, expense category and currency use fixed dropdowns in the existing form definitions, with server-side option validation. No separate configuration file or settings tables were added. The fixed choices are temporary UI options, not definitions of company benefits or leave eligibility. Future work may make these choices editable per organization; mention this limitation in the PR. Database RPC validation still accepts general text for these fields, so the dropdown catalog is an application constraint rather than a database policy.
- Shift and attendance timestamps now show separate Date and Time inputs grouped under each start/end heading, with calendar and clock buttons on both entries. The editable UTC offset was replaced with a Philippine time (UTC+8) label and a hidden explicit offset. End dates cannot precede entered start dates; server validation still checks the complete timestamp order. Optional corrections can be left empty. TypeScript, all 22 application tests and diff checks passed; rendered picker verification remains pending.

### Files changed

- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx`: authenticated route integration and loading boundary.
- `src/features/employee/actions.ts`, `components/new-request.tsx`, `components/requests-page.tsx`, `lib/request-contract.ts`: forms, validation and submission flow.
- `src/lib/supabase/employee-requests.ts`: organization/user-scoped history and period counts.
- Feature contract/action test files and this ticket context.

### Database changes

- A reviewed SQL draft and synthetic PostgreSQL fixture/tests are kept outside the repository, per user instruction. No SQL is included in this branch.
- The SQL creates one shared `employee_requests` table, own-history RLS, minimal grants and an authenticated submission RPC. The user installed the original draft on JUANT-DEV. Submission exposed an unnecessary linked-employee prerequisite because the live `employees` table is empty. Following the user's fix request, a locally tested correction was applied to JUANT-DEV: `employee_id` is nullable and the RPC no longer requires that optional association. Active Employee membership, RLS, validation and retry protection remain enforced. No employee records or test requests were created remotely.
- Inspected existing keys, constraints, grants, policies, indexes, functions and triggers. Existing employee/membership relationships are reused; the earlier four-table leave draft is not reused.

### Verification

- `node --test src/features/employee/actions.test.mjs src/features/employee/lib/request-contract.test.mjs`: 22 passing tests, including validation, fixed dropdown choices, authentication/membership denials, submission failures and RPC contract. Action dependencies are mocked; these are not remote integration tests.
- External SQL tests: 48 checks passed on synthetic PostgreSQL 17 for both fresh installation and correction of the original schema. These include all six submissions for linked and unlinked active Employees, Pending defaults, employee/organization isolation, inactive/HR/anonymous denial, direct write denial, invalid payloads and concurrent retry deduplication. Read-only verification on JUANT-DEV confirmed the optional employee link, removed link gate, retained membership gate and enabled RLS.
- TypeScript passed independently. `pnpm build` passed on retry; the installed Next.js version reported a known security vulnerability. Dependency upgrade is separate from J-14.
- Browser check on the existing development server confirmed signed-out Requests redirects to sign-in.
- Latest acceptance review reran all 22 application tests, TypeScript and diff checks successfully. A read-only aggregate query on JUANT-DEV confirmed one saved request for each of the six types, all Pending. This confirms live persistence across all types, but does not by itself verify browser reload behavior, field rendering or mobile interactions.
- Push-readiness review after the final form changes: all 22 application tests, independent TypeScript and diff checks passed; production build passed on retry after the existing Next.js security advisory. The user reported that manual testing looked fine for most of the flow; no specific desktop/mobile acceptance checklist was supplied, so unreported checks remain pending. Source is ready to commit/push for review, not a claim that all QA or merge requirements are complete.
- Full authenticated desktop/mobile form interaction checks are pending: automatic approval review rejected launching the isolated browser fixture app server with “blocked by policy,” without further detail. No claim of rendered form verification is made.
- Remaining acceptance verification: authenticated history display and persistence after reload, desktop/mobile layout, keyboard focus, picker/dropdown interactions, pagination and failure/retry behavior. All six request types have live persisted Pending records. Final UI acceptance remains pending; do not mark the ticket fully verified or ready to merge yet.

## J-15 — Implement an interactive UI guide for users

- Branch `feature/J-15` from `origin/development` at `6404cca`. Includes the role-based workspace guide described in the J-15 Trello ticket.
- The guide opens on the first visit to an Employee, HR, or System Admin portal, including direct visits to sections. Employee has 14 steps and HR has 19 steps, with a step for every standard sidebar destination. System Admin now has four steps covering navigation, User access, Audit log, and System settings.
- Use Next and Back to move between steps. Finish, Skip guide, the close button, and Escape dismiss the guide. Workspace guide in the sidebar reopens it from the beginning.
- The browser records dismissal by authenticated account and role. A different browser profile or cleared site data starts the guide again. If browser storage is blocked, dismissal lasts until the page is reloaded.

### Files changed

- `src/components/dashboard/workspace-guide.tsx` defines the role steps, dialog controls, and dismissal.
- `src/components/dashboard/sidebar.tsx` connects the guide to the existing navigation, highlights targets, and keeps highlighted links visible on mobile.
- `src/features/workspace/components/role-dashboard.tsx` passes the authenticated account ID to the shared sidebar.
- The dashboard and section pages under `src/app/account/system-admin/` and `src/app/account/workspaces/[organizationId]/[role]/` supply the account ID after the existing access checks.

### Verification

- Headless Edge with synthetic accounts confirmed automatic opening and role-specific highlights for all three portals, direct section entry, Next and Back, Finish, skip, close, Escape, dismissal across reloads, and manual replay.
- All 14 Employee steps and their highlights passed in Edge at desktop size and at 390 × 844 with touch emulation.
- All 19 HR steps and their highlights passed in Edge at desktop size and with mobile touch emulation, including resizing at the Government Contributions & Tax step.
- Desktop and mobile checks covered dialog accessibility, keyboard focus, touch, and visible highlights at 1440 × 900, 1280 × 720, 390 × 844, 667 × 375, and 320 × 568. Physical devices and shared JUANT-DEV authentication were outside this verification.
- The standalone TypeScript check and Next.js production build passed.

### Responsive dashboard and guide revisions

- Follow-up work on local branch `feature/J-15`, starting at `d857936` after the original J-15 PR #5 merge.
- The revision request covered dashboard content cut off on phones, guide placement inside each role's actual sidebar, and easier Audit log date selection.
- The mobile guide opens the signed-in role's existing navigation. Step cards sit directly below the highlighted menu button or sidebar link. The overlay leaves dashboard position and document height stable. Short landscape screens scroll within the drawer so the full card and controls remain reachable.
- Dashboard headings, metrics, cards, account text, and workspace tables adapt to narrower widths. The System Admin Audit log displays events as cards on narrow screens and retains the table on wide screens.
- System Admin's Audit log route renders the existing J-08 viewer. From (UTC) and Through (UTC) use buttons that open the browser's date picker. The existing date filter names and UTC behavior are preserved. This revision requires no changes to database schema, policies, authentication, or dependencies.

#### Revision files

| Files | Purpose |
| --- | --- |
| `src/components/dashboard/sidebar.tsx`, `src/components/dashboard/workspace-guide.tsx` | Use the actual role sidebar, anchor the guide card, add the System Admin Audit log step, and keep drawer controls reachable. |
| `src/components/dashboard/dashboard-frame.tsx`, `src/components/dashboard/dashboard-heading.tsx`, `src/components/dashboard/dashboard-overview.tsx`, `src/components/dashboard/primitives.tsx` | Adjust dashboard spacing, text, headings, and card layouts for narrow screens. |
| `src/app/account/page.tsx`, `src/features/workspace/components/workspace-section.tsx` | Wrap long account text and keep wide HR tables within a scrollable region. Remove the unused Audit log placeholder. |
| `src/app/account/system-admin/[section]/page.tsx`, `src/features/system-admin/components/platform-audit-log.tsx`, `src/features/system-admin/components/audit-date-field.tsx` | Render the J-08 Audit log viewer, adapt its event layout, and open the native calendars for both date filters. |
| `docs/context-file-tickets.md` | Record the revision and verification. |

#### Revision verification

- TypeScript passed with `corepack.cmd pnpm exec tsc --noEmit --incremental false`.
- Headless Edge with synthetic accounts confirmed the actual role-specific sidebars, cards under each target, stable dashboard position, and the drawer close button. Tested System Admin at 320 × 568, 390 × 844, 667 × 375, and 768 × 1024, Employee at 390 × 844, and HR at 667 × 375.
- Both calendar buttons opened the native picker at 320 × 568 with touch emulation and at 1440 × 900 with mouse input. Submitted dates persisted in the filter fields and the Audit log rendered synthetic events.
- The revision checks used a local synthetic Supabase service. Physical devices, shared Supabase data, and a new production build were outside this verification.

## J-16 — Improve Forgot Password Functionality

### Implemented

- Added a Forgot password link to `/signin`, an email request form at `/forgot-password`, and a branded reset form at `/reset-password`.
- Supabase Auth checks registration before sending email. The request form shows the same confirmation for registered and unregistered addresses.
- The reset form validates the new password and its confirmation, handles invalid or expired links, and redirects to `/signin` with a confirmation after a successful update.
- The default Supabase email uses PKCE and requires the same browser profile that requested the link. An optional custom email template supports opening the link on another device.

### Files changed

- `src/app/signin/page.tsx` adds the Forgot password entry point and the reset success message.
- `src/app/forgot-password/page.tsx` renders the email request page and confirmation.
- `src/app/reset-password/page.tsx` renders the password reset page and passes the PKCE code to the form.
- `src/features/auth/components/recovery-form.tsx` provides the email and password forms, reads the custom template token, and displays validation feedback.
- `src/features/auth/components/recovery-page.tsx` provides the shared responsive recovery layout.
- `src/features/auth/recovery-actions.ts` requests recovery emails, verifies recovery credentials, validates passwords, and updates the password through Supabase Auth.
- `README.md` documents recovery configuration and how to test both email link formats.
- `docs/context-file-tickets.md` records the J-16 changes and verification status.

### Verification

- The user confirmed that the reset email arrived in Spam, the password change succeeded, and an old link was rejected.
- TypeScript and local route checks passed, including rendering the reset form with a PKCE code.
- Pending live checks include the confirmation and redirect after reset, sign-in with the new password, reuse of the exact link used for the successful reset, the unregistered-email flow, and the mobile layout.

## J-17 — Developmental Supabase Database Integration

### Completed

- Added the Supabase SDK dependencies and a shared browser client in `lib/supabase/client.ts`.
- Configured JUANT-DEV locally using the project URL and publishable key in `.env.local`. Git ignores this file.
- Fixed the demo Engineering Manager roster entry to use the supported `Employee` workspace role while keeping the job title.

### Files changed

`package.json`, `pnpm-lock.yaml`, `lib/supabase/client.ts`, and `lib/team-roster.ts`. Commit `7b229da` also added `AGENTS.md` and the initial database handoff, and renamed this ticket context file.

### Verification

- TypeScript passed. The read-only Supabase settings request returned HTTP 200.
- An SDK read against `departments` reached the Data API and returned HTTP 401 with PostgreSQL code `42501` (insufficient privilege). This confirmed connectivity. A successful authorized business-data read, CRUD, and persistence still need verification.
- The ZIP comparison later confirmed the live foundation's five tables match the exported column definitions and constraints, with RLS enabled. Live indexes, triggers, policies, grants, and migration history reconciliation were outside that comparison.

## J-18 — Fix UI Responsiveness Across Employee and HR Portals

- High-priority UI/UX improvement on `bug/J-18`, based on the GitHub `development` commit `5264bdd`. The Trello card identifies J-18, so this work uses the ticket's bug branch.
- Feedback reported clipped and hard-to-use layouts on smaller screens. The scope is 19 authenticated portal pages across Employee and HR.

| Portal | Pages checked |
| --- | --- |
| Employee | Time In, Leave Management, My Performance |
| HR | Time In, Approval Center, Recruitment, Onboarding, Employee Management, Offboarding & Clearance, Organization Structure, Employee 201 Files, Company Documents, Payroll, Loans & Reimbursements, Government Contributions & Tax, Final Pay, Evaluations, Reports & Analytics, Settings |

### Implementation

- Preserve the authenticated routes and the existing J-15 dashboard layout. Choose table and form layouts using the available content width beside the sidebar.
- Show Leave history, Approval Center, and Policy rules as labeled rows on narrow screens with the same table content and actions. Keep headers available to assistive technology and use a column layout when there is space.
- Wrap HR section column headings, approval categories, and settings tabs. Stack search controls, approval buttons, the policy editor, and calendar fields where needed. Keep the leave dialog within short viewports, with its date fields and buttons reachable.
- Preserve request and policy validation, query parameters, authentication, portal availability states, and Supabase contracts. The revision adds no migrations, API changes, or dependencies.

### Files changed

| File | Purpose |
| --- | --- |
| `src/components/dashboard/responsive-table.tsx` and `src/components/dashboard/responsive-table.module.css` | Shared semantic table markup and responsive row styling. |
| `src/features/employee/components/leave-page.tsx` | Leave-history rows and page controls. |
| `src/features/employee/components/new-request.tsx` | Dialog dimensions, form fields, and action wrapping. |
| `src/features/hr/components/approval-queue-table.tsx` | Request rows, search, and details dialog. |
| `src/features/hr/components/request-approvals.tsx` | Wrapping categories and pagination controls. |
| `src/features/hr/components/request-decision.tsx` | Wrap and enlarge approval and decline buttons. |
| `src/features/hr/components/policy-settings-form.tsx` | Policy rows, inline edit form, calendar, and holiday inputs. |
| `src/features/hr/components/settings-tabs.tsx` | Wrapping tab controls. |
| `src/features/workspace/components/workspace-section.tsx` | Responsive table headers for HR sections with unavailable live data. |
| `docs/context-file-tickets.md` | Developer and QA handoff. |

### Verification

- TypeScript passed with `corepack.cmd pnpm exec tsc --noEmit --incremental false`. `git diff --check` passed.
- All 27 existing tests passed with `node --test src/features/employee/actions.test.mjs src/features/employee/lib/request-contract.test.mjs src/lib/supabase/employee-requests.test.mjs`.
- Headless Edge passed 114 layout checks covering all 19 routes at 320 × 568, 390 × 844, 667 × 375, 768 × 1024, 1024 × 768, and 1440 × 900. Checks covered page width, table and tab overflow, control bounds, and the compact and desktop row layouts. The 320 px Leave history view was also visually inspected.
- At 320 × 568, verified sidebar navigation, leave history pagination, table semantics in the accessibility tree, the native leave calendar, policy-based day preview, and a synthetic leave submission. In HR, verified queue search, request details, the overtime tab, approval cancellation, a synthetic approval, settings tabs, policy search, the inline category dropdown, and a synthetic policy save. Confirmed the HR table rows return to columns at desktop width.
- `corepack.cmd pnpm build` passed in an isolated checkout copy with loopback settings on retry after the existing Next.js advisory stopped the first run.

### QA handoff

- Test the affected routes as Employee and HR in the team's development environment, including the leave request dialog, approval queue, and HR policy editor. Use the approved test accounts and records. Routes that currently show unavailable modules retain those states.
- Browser verification used synthetic accounts and records. Physical devices and shared JUANT-DEV were outside this test run.

### Final acceptance check

- The current checkout passed 114 of 114 Edge layout checks across all 19 routes at the six sizes above. Checks covered document width, table overflow, clipped content, and overlap among the tested controls.
- Rechecked small-screen navigation, table accessibility, leave submission, approval confirmation and save, policy editing and save, and the Employee and HR Time In flows. The Time In checks used the local SQL function and confirmed saved records remained visible after reload.
- The final TypeScript check, diff check, and all 27 existing request tests passed. The production build result above applies to the J-18 layout revision before the Time In follow-up.
- J-18 is ready for PR review. QA on physical devices and with shared JUANT-DEV records remains pending.

### Time In follow-up in the working checkout

- The follow-up connects the Employee and HR Time In pages to `public.qa_clock_in(uuid)` and `public.qa_attendance_records`. The SQL setup was supplied separately. A workspace member can time in for their own session and see recent records for the selected workspace. The function returns an existing open record on a repeat request.
- Follow-up files include `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx`, `src/features/workspace/actions.ts`, `src/features/workspace/components/attendance-page.tsx`, `src/features/workspace/components/time-in-button.tsx`, and `src/lib/supabase/attendance.ts`. The original J-18 file list above covers the layout ticket.
- Time Out is a separate attendance follow-up. Production rollout of the QA attendance setup is unverified.

## J-19 — Add Back button to Sample New Account

### Implementation

- The signed-in Sample New Account page and the demo prototype share an outlined **Back to User Access** control. It sits beside the title on wide layouts and above it on narrow layouts with a 44 px minimum tap target.
- The signed-in link opens `/account/system-admin/users`. The demo link opens `/demo/dashboard/system-admin/users`. Both use explicit destinations so direct visits can return to User Access.
- The shared control lives in `src/features/system-admin/components/back-to-user-access.tsx`. The signed-in route passes it through the workspace header, and the demo's `sample-account-setup.tsx` renders it in the form header.

### Verification and handoff

- [x] TypeScript check passed.
- [x] `git diff --check` passed.
- [x] A signed-in mobile screenshot confirmed the control was readable and clear of the menu, title, and cards before the final spacing adjustment.
- [x] The signed-out route redirected to Sign in.
- [ ] Verify the final mobile spacing and desktop layout while signed in.
- [ ] Click **Back to User Access** at mobile and desktop widths and confirm the destination.
- [ ] Verify demo navigation when a demo entry point is available. The demo route currently returns 404.

## J-20 — Add Back button to Sign in page

### Completed

- Added a **Back to home** link centered below the sign-in form. It opens the landing page and uses JuanT's existing blue and typography.
- Added a visible keyboard focus outline, a 44 px touch target, and a text label with a decorative arrow.

### Files changed

`app/signin/page.tsx`.

### Verification

- TypeScript passed. Local HTTP checks confirmed the link renders below the form, targets `/`, and the landing page still links to `/signin`.
- Desktop and mobile browser click-through and keyboard testing are pending.

## J-28 — Implement customizable policy rules

### Completed

- Added a live Policies tab to HR Settings. HR can search and filter rules, then add, edit, remove, enable, or disable them.
- Added company calendar settings for working days, leave counting, and holiday exclusions. HR can add one-time holidays with a date picker or set a month and day for annual holidays.
- Added separate save and cancel controls for Policy rules, Company calendar, and Company holidays. A new company saves its calendar first.
- Restricted edits to active HR members of the same company. Saves keep revision history and reject edits based on stale revisions.

### Files changed

- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx` connects the live HR Settings route.
- `src/features/hr/components/policy-settings-page.tsx` and `policy-settings-form.tsx` render the settings and editors.
- `src/features/hr/actions.ts`, `src/features/hr/lib/policy-contract.ts`, and `src/lib/supabase/company-policies.ts` handle authorization, validation, and persistence.
- `src/features/hr/lib/policy-regions.json` provides country and region suggestions.

### Database changes

- Added company policy settings, revisions, and a save function with company-scoped permissions. The full SQL draft and recurring-holidays upgrade are kept in `DevTools/JuanT-local-drafts`. Recurring-holiday support was verified in JUANT-DEV.

### Verification

- TypeScript, diff checks, 13 J-28 application tests, and 45 isolated PostgreSQL checks passed.
- The user confirmed saving policies in JUANT-DEV. The second HR account saw its own company's empty policy page.
- Saving and reloading a distinct policy in the second company and browser verification of the final separate save controls remain pending.

### Follow-up

- J-13 will use the saved calendar and holidays to calculate leave days. Written policies need explicit enforcement in their workflows. J-29 will add policy attachments.
- Implementation commit: `9252f37` on `feature/J-28`.

## J-10 — Define the purpose of System settings

- Priority: Medium. Type: Confirmed placeholder.
- Ticket branch: `task/J-10`. Base: `development` at `6283c85`.
- Evidence: The System settings page described platform controls but provided no controls or path to company settings.
- Decision: Use the ticket's informational option pending manager and developer approval. Keep `/account/system-admin/settings` and show **Platform settings overview** in the page, browser title, sidebar, and workspace guide.

### Implementation

- Explain platform administrator access and link to User access and the existing J-08 Platform audit log. Explain that HR manages policies, work calendars, and holidays within its company.
- Link directly to HR Settings for one active HR membership. Reuse the account chooser for multiple HR memberships. Give a contact or retry message when HR access is absent or could not be verified.
- Reuse the existing System Admin and company-scoped HR authorization checks. The overview has no editable fields, save actions, database writes, or new audit events.

### Files changed

- `src/app/account/system-admin/[section]/page.tsx` renders the overview after verifying platform access.
- `src/features/system-admin/components/platform-settings-overview.tsx` presents the ownership and workspace links.
- `src/lib/config/navigation.ts` supplies the overview label for navigation and page metadata.
- `src/components/dashboard/workspace-guide.tsx` updates the System Admin settings step description.
- `docs/context-file-tickets.md` records the decision, verification, and review status.

### Verification

- `corepack.cmd pnpm exec tsc --noEmit --incremental false` and `git diff --check` passed in the ticket checkout.
- Existing employee request and data-contract tests passed (27/27).
- Isolated Edge checks with synthetic accounts passed at 1440 × 900, 768 × 1024, and 320 × 568. Verified read-only content, branded browser title, sidebar label, and layout without horizontal overflow.
- Verified signed-out redirect, denial for HR-only and Employee-only sessions, the single-company link and multi-company chooser, denial for another company's HR Settings, and the membership lookup error. The existing HR Settings page opened and reloaded.
- Verified the existing User access and J-08 Audit log links and the J-15 guide's final step. The local fixture recorded zero database write requests.

### Review and handoff

- Manager and developer approval of the page purpose and ownership split is pending.
- Save/error feedback, mutation logging, and persistence are applicable to editable controls. The informational page has no save flow. No database, API, dependency, or environment changes are required.
- Shared JUANT-DEV and physical-device checks were not run. For shared QA, use a System Admin account and an account with active HR membership to verify each link path.

## J-07 — Make the demo enquiry process explicit

- Priority: Medium. Type: Conversion improvement / missing workflow.
- Ticket branch: `task/J-07`. Base: `development` at `b196c0a`.
- Evidence: Book a demo went to the homepage email contact without a booking or review process.

### Implementation

- Book a demo opens `/demo-booking` with full name, email, contact number, company name, company address, position, employee count, preferred date, and preferred time.
- The native date calendar loads live availability for the selected day. The database rejects past, off-grid, and overlapping requests. The form preserves input and refreshes times if the selected slot becomes unavailable.
- A submitted request holds the 90-minute slot while pending. Approval keeps the reservation. Declining frees a future slot. The decision records the reviewer and timestamp.
- The request and a notification for each active System Admin are saved together. Admins see an unread count on the dashboard and individual notifications in Demo requests. Acknowledgement applies only to the signed-in recipient.
- The confirmation explains that the request is pending and the team aims to reply by email within one business day. Admins contact the requester after review. Notifications to admins are in-app.

### Default scheduling decisions for manager review

- Philippine time (UTC+8), Monday to Friday, 09:00–18:00. Slots start every 90 minutes. The calendar accepts dates through 60 days ahead.
- One shared demo schedule. The one-business-day response is an operational target for review, and the team sends client replies manually.

### Files and database

- `src/app/demo-booking/page.tsx`, `src/app/api/demo-booking/availability/route.ts`, and `src/features/demo-booking/` render the form, load time slots, validate inputs, and submit requests.
- `src/features/marketing/components/landing-nav.tsx` links the landing CTA to the booking page.
- `src/app/account/system-admin/demo-requests/page.tsx`, `src/app/account/system-admin/page.tsx`, `src/features/system-admin/components/demo-requests.tsx`, `src/features/system-admin/components/demo-request-controls.tsx`, and `src/features/system-admin/demo-request-actions.ts` provide the protected queue, notifications, and review.
- `src/features/workspace/components/role-dashboard.tsx` and `src/lib/config/navigation.ts` expose the notification summary and queue entry.
- `src/lib/supabase/demo-booking.ts` connects the server to Supabase. Apply `docs/j-07-demo-booking.sql` once in the designated environment after review. It adds the private request and per-recipient notification tables, role policies, slot exclusion constraint, and RPCs. It uses the existing Supabase environment variables and active platform administrator assignments.
- The public availability RPC returns time options only. Contact data remains restricted to active System Admins. Request approval and notification acknowledgement are enforced in the database. The J-08 audit log continues to cover platform admin assignments.

### Verification and handoff

- TypeScript, `git diff --check`, and all 27 existing tests passed.
- Local PostgreSQL checks passed for availability, off-grid and past submissions, duplicate and partial overlap prevention, role restrictions, active-admin notification delivery, per-recipient acknowledgement, review persistence, declined-slot release, and transaction rollback without a reviewer.
- Edge checks against the local database passed at 1440 × 900 for desktop booking and 320 × 568 for mobile booking. Verified validation, failed availability retry, stale-slot recovery, submission confirmation, and no horizontal overflow.
- Admin browser checks passed for unauthorized-route denial, the dashboard and queue notifications for two authorized synthetic System Admins, approval and decline persistence, and per-recipient acknowledgement. The admin queue also fit at 390 × 844.
- Shared JUANT-DEV deployment and recipient verification remain pending. After the database owner applies the draft in JUANT-DEV, submit one synthetic request from the public form and verify its notification as an authorized System Admin. The manager still needs to confirm the scheduling defaults and response target. Physical-device and client-email delivery were not tested.

### Booking form UI revision

- Aligned the 48 px controls in paired rows so inline errors and schedule status text do not stretch neighboring inputs. The form stacks on narrow screens and uses two columns when the card has room.
- Editing a field clears its previous validation message while retaining values and keyboard focus. Verified the synthetic address `qa-demo@example.invalid` passes format validation.
- TypeScript and diff checks passed. Edge verified layouts at 320, 390, 768, 1024, and 1440 px, plus alignment with a wrapped validation error. The existing booking, stale-slot retry, approval, and in-app notification checks passed again.

## J-11 — Make dates and employee details consistent across the demo

- Priority: Medium. Type: Confirmed content/data inconsistency.
- Ticket branch: `bug/J-11`. Base: `development` at `799ef56`.
- Evidence: The demo clock followed the device date, while Schedule and Payroll used October fixtures. Alex's employee profile used a different ID, job title, department, manager, and shift from HR Employee Management.

### Implementation

- Fix the scenario at Friday, October 9, 2026, 10:00 AM Asia/Manila. Display the date and timezone in the demo shell. Use it to derive the October 12–18 week, upcoming leave and holidays, and the October 15 payday.
- Run Time In and Time Out against the scenario clock. Separate the scenario day's empty attendance row and future scheduled rows from the historical attendance data. Keep paid payslips, leave history, and upcoming requests distinguishable.
- Use the existing roster for Alex Cruz (JT-0142, Frontend Engineer, Engineering, Employee, reporting to Jordan Velasco). The shared default shift is Monday–Friday, 08:30–17:30. Profile, HR, and related sample records consume the same identity.
- Store HR schedule edits in the demo browser so the Employee dashboard, My Schedule, and other open demo views in that browser reflect the same change. Baseline fixture changes flow to dependent screens. The reporting manager is resolved by roster ID.
- Keep the prototype in `src/app/_demo` under the existing J-01 boundary. J-26 continues to own the shared demo entry point.

### Files changed

- `src/lib/demo/scenario.ts` and `src/lib/demo/scenario.test.mjs` define the Manila reference and date boundary regressions.
- `src/lib/demo/team-roster.ts`, `src/lib/demo/schedule-overrides.ts`, `src/lib/demo/employee-data.ts`, `src/lib/demo/employee-files.ts`, `src/lib/demo/attendance-records.ts`, and `src/lib/demo/hr-modules.ts` share roster, schedule, attendance, leave, and payroll fixtures.
- `src/app/_demo/dashboard/[role]/layout.tsx`, `page.tsx`, `documents/page.tsx`, `leave/page.tsx`, `notifications/page.tsx`, `payroll/page.tsx`, `performance/page.tsx`, `profile/page.tsx`, and `schedule/page.tsx` render the consistent snapshot.
- `src/features/employee/components/demo-employee-schedule.tsx`, `time-clock.tsx`, `ask-juan-chat.tsx`, and `dashboard-insights-chart.tsx` use the scenario and label historical hours.
- `src/features/hr/components/team-overview.tsx` displays the manager and saves shared browser-local schedule edits.
- `docs/context-file-tickets.md` records the implementation and verification.

### Verification and handoff

- TypeScript and `git diff --check` passed. All 32 tests passed, including five J-11 tests for Manila midnight, week rollover, date selection, and the simulation clock.
- Edge passed the Employee and HR comparisons, the fixed clock in a Los Angeles browser timezone, and Time In/Out. Verified leave history, upcoming holidays, and payroll labels. My Schedule fit at 320 px.
- Saving a changed shift in HR updated the Employee dashboard and a second, already-open My Schedule view. The new shift remained after revisiting views in the same browser. A disposable edit to the shared name, employee ID, and position propagated across the tested records. The baseline fixture was restored afterward.
- Removed the temporary QA route and verified the delivered prototype URLs return 404. The signed-out account route redirected to Sign in, and the J-07 booking page returned 200.
- No database or API changes. The developer's confirmation of the canonical demo fixtures remains pending. Repeat shared demo QA when J-26 provides the approved entry point.

### Signed-in workspace implementation

- The active delivery uses the authenticated Employee and HR portals, following the demo layout. The prior sections record prototype-only verification. Use real company dates and records. Date, time, and shift digits use tabular figures, and the shared workspace date uses Asia/Manila.
- Employee dashboard, My Schedule, My Profile, and Payroll read the assigned shifts, approved or pending upcoming leave, holiday policy calendar, employee identity, and next configured pay date. Paid payslip history stays separate. HR Employee Management reads the same employees and supports editing one weekday shift at a time.
- Employee and HR attendance support Time In and Time Out against the existing attendance records. The account and company checks run in the database. Time Out matches the open record ID, so a retry cannot close a later shift. The existing attendance table and Time In RPC names are retained for compatibility.
- The required setup is `docs/j-11-workspace-data.sql`. The draft creates missing attendance setup and adds staff detail, weekly shift, and workspace pay date tables. It reuses the company, membership, employee, department, leave, and HR calendar data. Apply the reviewed SQL in the designated environment before shared QA. Populate actual names, positions, reporting assignments and pay dates through the authorized data owner. Schedule edits are available in HR after the employee record is linked. No employee or payroll data is seeded by the draft.
- Live files changed include the two authenticated workspace routes, Employee overview, schedule, leave and file views, workspace profile and payday panels, HR roster and shift editor/action, workspace attendance UI/actions, Supabase attendance/staff/calendar queries, workspace date helpers and tests, the SQL draft and this context.
- TypeScript, diff checks, and all 36 tests passed. Local PostgreSQL checks passed for authorized and denied reads and saves, company isolation, overnight shifts, historical attendance, Time In/Out, and stale retry handling. The draft was applied twice to the local fixture.
- Edge verified profile and roster consistency, shift edits reflecting in Employee views, Manila dates in a Los Angeles browser, tabular digits, and Employee/HR Time In/Out persisted after reload. Checked schedule, roster, and Time In layout at 320 px. Signed-out and cross-company routes remained restricted.
- Shared-environment application and verification of authorized company data are pending.

### Employee Management UI revision

- Use rounded employee cards with separate details and weekly schedules. Search retains its company scope and has a clear-search action.
- Open the schedule editor in a responsive dialog with keyboard-selectable weekdays, full-size time fields, tabular digits, and inline save or error feedback. Escape closes the dialog and returns focus to its trigger.
- Edge checks passed at 320, 390, 1024, and 1440 px. Keyboard day selection, form validation, input retention, search reset, shift save, and removal passed. The signed-in Employee schedule reflected both HR changes.
- The revision changes the roster and schedule editor components. It uses the existing schedule action and database setup.
- Unassigned weekdays suggest 08:00–17:00 as editable draft values. Roster search submits from the keyboard. Edge verified that stored shifts take precedence, suggestions stay unsaved until submission, and desktop/mobile keyboard search works.
- Weekly schedule entries use compact, wrapping day-and-time pairs. Edge verified adjacent labels and no horizontal overflow from 320 to 1440 px.
- Align the employee details and schedule panels on wide screens, center the details vertically, and stack both panels at narrow widths. Edge verified the signed-in HR roster layout, compact shift labels, and schedule editor at 320, 390, 900, 1024, and 1440 px.
- Final PR preparation passed TypeScript, diff checks, and 31 tests for the signed-in workspace and existing employee request flows.

## J-23 — Employee invitation-based sign-up

### Implemented

- HR can create an employee record and send an invitation from **Employee management**. The record is saved before JuanT attempts delivery through the configured Gmail sender. HR can resend from the roster if delivery fails or the link expires.
- The link opens `/employee-signup`, expires after 48 hours, and can be redeemed once. Resending replaces the previous link. The page handles missing, invalid, expired, and used links.
- The activation page shows the employee name, work email, and company as read-only. New users set and confirm their password, see a confirmation, and are redirected to Sign In. Employees who already have a compatible account can sign in to link it to the invited employee record.
- Redemption links the account to the employee record and creates an active Employee membership when needed. The HR roster badge reads **Pending activation** before redemption and **Active** once the workspace membership is active. Apply the [account-access migration](./j-23-employee-account-access.sql) after the invitation migration. Employment status remains on the employee record.
- Apply the [J-23 migration](./j-23-employee-invitations.sql) to the designated Supabase environment and configure the existing Gmail settings, application URL, and server-side Supabase secret key before testing in another environment.

### Verification and remaining QA

- The user confirmed that they created an account through an employee invitation and signed in. They observed the employee roster showing **Probation** while the account could access the Employee workspace.
- TypeScript and all 36 existing tests passed. The production build passed with fixture configuration. Isolated PostgreSQL checks covered HR workspace scope, expiry, resend, single-use redemption, Employee role assignment, and linking an existing account.
- Complete manual QA for the activation confirmation and redirect, missing and invalid links, expired and reused links, resend after delivery failure, password validation, simultaneous redemption, and desktop and mobile layout. Verify the activated account is linked to the original roster record and that HR-only routes remain restricted.

### Proposed follow-up — Probationary employee access

- Confirm with HR and the product owner which Employee features should be available during probation and which should open after regularization. The current behavior allows an active Employee membership to use the Employee workspace while the employment status is **Probation**.
- Once the access policy is approved, track it separately. Enforce the policy on the server for pages and actions, reflect it in navigation, and verify that changing employment status updates access on the employee's existing account.

## J-24 — Invitation-based HR Admin sign-up and company setup

### Implemented

- Active System Admins send invitations through **User access** using the configured Gmail sender. The email opens the live **New account** page at `/new-org`. Invitation tokens expire after 48 hours and are stored as SHA-256 digests. The page handles missing, invalid, expired, and previously used links.
- New account collects a company name, HR hotline, address, PNG or JPEG logo up to 512 KB, and password with confirmation. Registration uses the email from the invitation. The page confirms completion and links to Sign in.
- Supabase Auth creates the confirmed account. The migration provisions the organization, stores its setup details and logo, creates an active `HR` membership, and redeems the invitation in the Auth transaction. The existing workspace access checks use that membership when the user signs in.
- The registration trigger matches the configured organization schema and ensures a user profile exists for the membership foreign key. Apply [the trigger repair](./j-24-fix-registration-trigger.sql) on projects that already installed the original J-24 migration.

### Files and environment setup

- `src/app/new-org/page.tsx`, `src/features/organization-onboarding/` — registration page, form, validation, and confirmation.
- `src/app/account/system-admin/users/page.tsx`, `src/features/system-admin/components/hr-admin-invitation-form.tsx`, `src/features/system-admin/hr-invitation-actions.ts` — live System Admin invitation entry point and email delivery.
- `src/lib/supabase/hr-admin-invitations.ts`, `docs/j-24-hr-admin-onboarding.sql` — server-side invitation and account provisioning and the reviewable database migration.
- Apply the SQL to the designated Supabase project after verifying the table and column prerequisites listed at the top of the migration. Set the server variables `SUPABASE_SECRET_KEY`, `JUANT_APP_URL` (the deployment's HTTPS origin), `GMAIL_SMTP_USER`, and `GMAIL_SMTP_APP_PASSWORD`. Gmail sending uses Nodemailer over TLS with the team's Gmail account and Google App Password. See [J-24 QA Guide](./j-24-test-guide.md) for account setup and test steps.
- The upload accepts PNG and JPEG. The screenshot's SVG option is outside this implementation. Shared Supabase schema compatibility and actual inbox delivery require a configured QA environment.

### Verification

- TypeScript passed in the active workspace and the isolated branch based on development `e8ae9fb`. The Next.js production build passed using fixture configuration, and all 12 existing workspace and employee request tests passed.
- Local PostgreSQL and Edge checks passed for admin-only invitation sending, the email link, missing and expired links, mobile and desktop layout, field validation, persisted company and logo data, active HR access after sign-in, used-link handling, rollback, and concurrent submissions. The email and Supabase Auth checks used local fixtures.
- After the Gmail switch, TypeScript, the production build, and frozen lockfile verification passed. A local TLS SMTP fixture verified the sender, recipient, registration link, authentication failures, and the existing access checks.
- Final live checks confirmed Gmail SMTP authentication and one redeemed invitation with a confirmed account that had signed in. The configured invitation origin is localhost. Client invitations need the deployed HTTPS origin and a test from a separate device.

## J-30 — Add Custom Leave Type Field

- Implementation prepared locally and pending a separate PR.
- The leave request form shows a required **Please Specify** field when **Other** is selected. The server rejects blank answers and saves the trimmed text as the leave type.
- The targeted employee request tests and TypeScript checks passed on the local implementation. Authenticated browser submission and live database persistence remain unverified.

### Files changed in the local implementation

- `src/features/employee/components/new-request.tsx` renders the conditional field.
- `src/features/employee/components/leave-page.tsx` wraps long leave type names in the history table.
- `src/features/employee/lib/request-contract.ts` validates and stores the custom leave type.
- `src/features/employee/actions.test.mjs` verifies validation and the submission payload.

## J-31 — Add Current Schedule Selection

- Implementation prepared locally and pending a separate PR.
- The Schedule Change request form requires a **Current Schedule** selection. It shows the date and hours of the employee's assigned shifts for the next 14 days in Philippine time, including when an overnight shift ends the following day.
- The database migration validates the selected shift against the employee's assignments and saves it with the request. Apply the migration before deploying the J-31 form.
- All 33 targeted tests, TypeScript, and the diff check passed. The migration and authenticated browser submission remain unverified.

### Files changed in the local implementation

- `src/features/employee/components/new-request.tsx` renders the selector and handles unavailable schedules.
- `src/features/employee/components/requests-page.tsx` loads the employee's assigned shifts.
- `src/features/employee/actions.ts` reports a stale shift selection as a field error.
- `src/features/employee/lib/request-contract.ts` and `request-contract.test.mjs` define and test the required request field.
- `src/features/workspace/lib/workspace-calendar.ts` and `workspace-calendar.test.mjs` expand and test dated shift occurrences.
- `docs/j-31-current-schedule.sql` updates request submission to validate and save the selected shift.

## J-32 — Add Custom COE Purpose Field

- The employee Certificate of Employment request form shows a required **Please Specify** field when **Other** is selected.
- Server validation rejects blank or whitespace-only answers and saves the trimmed answer in the existing request `purpose` field. Existing dropdown choices continue to save their selected value.
- The targeted employee request tests and TypeScript checks passed. Authenticated browser submission and live database persistence remain unverified.

### Files changed

- `src/features/employee/components/new-request.tsx` renders the conditional field.
- `src/features/employee/lib/request-contract.ts` validates and stores the custom COE purpose.
- `src/features/employee/lib/request-contract.test.mjs` covers standard purposes and valid and invalid custom answers.
- `docs/context-file-tickets.md` records the three tickets and their verification status.

## J-33 — Implement Reimbursement Configuration and Request Management

- Implementation prepared locally on `task/J-33`.
- In **Loans & Reimbursements**, HR Admins can see the current settings and set, update, or clear an optional company minimum for each supported currency (PHP, USD, EUR, SGD, and AUD). Each minimum applies across all expense categories. Currencies without a minimum retain the existing amount validation.
- The employee form keeps all five currencies and displays the minimum for the selected currency. The database checks the current minimum at submission, including when the employee opened the form before HR changed the setting. Requests already submitted continue through review at their original amounts.
- When an employee selects **Other** as the expense category, the form requires **Please Specify**. The trimmed answer is saved as the expense category and shown in the HR review details and employee Request History.
- In **Approval Center → Reimbursements**, HR can approve or decline pending requests. A decline requires a reason. **Request History** shows the saved status and the decline reason.
- TypeScript, the diff check, and all 43 application tests passed. Isolated PostgreSQL checks covered submissions at and below the minimum, minimum changes, retries, approval queue visibility, decline reasons, and company access. Currency upgrade checks confirmed PHP setting preservation, independent minimums, removal, and rollback.
- Apply the [J-33 migration](./j-33-reimbursements.sql) after the employee-request schema and J-03 approval RPCs are in place, then apply the [currency upgrade](./j-33-reimbursement-currencies.sql). The upgrade preserves existing settings as PHP minimums. Shared-environment migration and signed-in browser QA remain pending.

### Acceptance criteria review

| Ticket requirement | Current evidence |
| --- | --- |
| HR can set and update a minimum | The company settings form saves amounts per currency through an HR-only RPC. Isolated PostgreSQL verified saves, updates, removals, and company access. |
| The Employee form shows and enforces the minimum | The form displays the minimum for the selected currency. Isolated PostgreSQL verified enforcement at submission, including when HR updates the minimum after an employee opened the form. |
| Below-minimum submissions show a validation message | The form shows the required amount and blocks an amount below it. The server-action test verifies that a database rejection returns the updated minimum for the submitted currency as a field error. |
| Submitted requests appear in the HR Approval Center | The Reimbursements tab filters the existing company approval queue. Isolated PostgreSQL verified pending requests in that queue. |
| HR can approve or decline a pending request | Isolated PostgreSQL verified both decisions, access checks, and the required decline reason. |
| Employee Request History shows the updated status | History reads the stored status and decline reason. Isolated PostgreSQL verified employee access to their own decision and reason. |

- The six acceptance criteria are implemented locally. Shared-environment QA should save a minimum as HR, verify a below-minimum attempt and an exact-minimum submission as an employee, approve one request and decline another, and confirm both outcomes in Request History. Include an **Other** category submission and check the custom category in HR and Employee views.
- Track company-specific allowed currencies in a separate ticket. J-33 sets thresholds per currency. The reimbursement form continues to offer PHP, USD, EUR, SGD, and AUD.

### Files changed in the local implementation

- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx` adds the live HR settings entry point.
- `src/features/hr/components/reimbursement-settings.tsx`, `reimbursement-minimum-form.tsx`, and `src/features/hr/actions.ts` handle company configuration and decision submission.
- `src/features/hr/components/request-approvals.tsx`, `approval-queue-table.tsx`, and `request-decision.tsx` add the reimbursement queue tab and decline reason input.
- `src/features/employee/components/new-request.tsx`, `requests-page.tsx`, `src/features/employee/actions.ts`, and `src/features/employee/lib/request-contract.ts` show the minimum, report validation errors, and display decline reasons.
- `src/lib/supabase/reimbursement-settings.ts`, `src/lib/supabase/employee-requests.ts`, `docs/j-33-reimbursements.sql`, and `docs/j-33-reimbursement-currencies.sql` handle settings and history reads, database enforcement, and decline reason storage.

## J-25 — Implement SysAd Demo Request Management Page

- Medium priority feature. Branch `feature/J-25` starts at verified `origin/development` commit `2d82847`.
- The existing J-07 System Admin queue already listed submissions and persisted review status. J-25 adds the client-facing review details and result email using the same requests, notifications, and booking schedule.

### Implementation

- Active System Admins can view client, company, and preferred schedule details in `/account/system-admin/demo-requests`. The queue shows the full reserved time range in Philippine time.
- Approving requires an HTTPS meeting link. Rejecting requires a reason. A future slot remains reserved when approved and becomes available when rejected. The database records the reviewer and enforces a single decision. Existing reviewed requests keep their original status.
- A decision queues the result email in the same database update. The server attempts delivery using the existing Gmail SMTP configuration. Approved messages contain the time and meeting link. Rejected messages contain the requested time and reason.
- The queue displays the email status separately from the booking status. Failed or interrupted attempts can be retried. An atomic claim prevents simultaneous sends for the same request, expires after five minutes, and blocks retries after SMTP acceptance is recorded. If SMTP accepted a message but recording the result failed, check the sender’s Sent folder before retrying.

### Files changed

- `src/features/system-admin/components/demo-requests.tsx` displays time ranges, review details, and delivery state.
- `src/features/system-admin/components/demo-request-controls.tsx` handles the decision form and manual email retry.
- `src/features/system-admin/demo-request-actions.ts` authorizes and coordinates review, delivery, and retry.
- `src/features/system-admin/lib/demo-request-review.ts` validates review input and formats Philippine dates.
- `src/features/system-admin/lib/demo-result-email.ts` builds and sends the two result emails on the server.
- `src/lib/supabase/demo-booking.ts` connects the existing queue to the review and email RPCs.
- `docs/j-25-demo-request-review.sql` adds review metadata, delivery state, and guarded RPCs.
- `docs/context-file-tickets.md` records the implementation and review handoff.

### Verification and handoff

- Passed Next.js route type generation, TypeScript with `--noEmit --incremental false`, `git diff --check`, and all 43 existing automated tests.
- Applied J-07 and then applied the J-25 draft twice in local PostgreSQL. Verified legacy rows, single decisions, expired approvals, slot release, role enforcement, email claim concurrency, failed attempts, stale claim recovery, and persistence.
- Edge verified the queue at 320, 390, 768, and 1440 px using synthetic requests. Verified signed-out and HR denial, required inputs, persisted decisions, approval delivery, a simulated rejection-email failure, and retry after reload. Both messages reached the loopback SMTP inbox with the expected recipient and contents.
- Before shared QA, have the database owner apply the reviewed J-25 SQL to the approved environment after J-07 is installed. Coordinate app deployment with the SQL change because it replaces the old review RPC signature. The app uses `GMAIL_SMTP_USER` and `GMAIL_SMTP_APP_PASSWORD` server-side.
- To verify shared delivery, submit two synthetic requests from the public booking form using authorized test recipients. Approve one with a test meeting link and reject the other with a reason. Confirm both inboxes, status after reload, and case-specific email contents. Shared database deployment, Gmail delivery, and physical-device checks are pending.

### App-wide corner styling

- Square corners are the shared default for panels, buttons, dialogs, badges, switches, and mobile table cards across the Employee, HR, and System Admin portals and public pages.
- Text, date, time, select, and textarea controls retain rounded corners. The J-25 rejection textarea starts at the Decision dropdown height and grows with its content.
- Main styles live in `src/app/globals.css`, `src/components/dashboard/primitives.tsx`, and `src/components/dashboard/responsive-table.module.css`. The remaining pill-shaped styles were removed from the dashboard sidebar, Employee Settings, HR Appearance and Employee Management, organization onboarding, System Admin account setup, and the public homepage.
- Passed TypeScript, diff checks, and all 43 existing tests. Edge checked rendered components for Employee, HR, and System Admin at 320, 390, 768, and 1440 px and verified the live homepage, Sign in, and Book a demo pages.

## J-34 — Implement Receipt Upload for Reimbursement Requests

- High-priority Employee feature. Branch `feature/J-34` starts at `origin/development` commit `83e778f`.
- Add one supporting receipt to the existing Employee reimbursement form. Accept PDF, JPG/JPEG, and PNG up to 3 MB (3,145,728 bytes). Validate extension, MIME type, size, and signature on the server. The form shows file feedback and retains the selection when submission fails.
- Reuse J-33 amount and currency rules and the existing submission ID. The private Storage key includes company, requester, submission ID, and the receipt hash. Retrying the same file and request reuses the upload and existing request.
- Enforce receipt association for each newly filed reimbursement at the database transaction boundary. Existing reimbursements remain readable. The requester and active HR in the same company can download the attached receipt through an authenticated route.

### Files changed

- `src/features/employee/components/new-request.tsx` shows the required upload field and feedback.
- `src/features/employee/lib/reimbursement-receipt.ts` defines accepted types, validation, limits, and receipt download paths.
- `src/features/employee/actions.ts` checks membership, uploads the validated file, and invokes the reimbursement submission RPC.
- `src/lib/supabase/reimbursement-receipts.ts` handles private Storage and receipt metadata lookup.
- `src/lib/supabase/employee-requests.ts` marks reimbursement rows with receipt availability.
- `src/app/api/workspaces/[organizationId]/reimbursement-receipts/[requestId]/route.ts` serves an authorized download.
- `src/features/employee/components/requests-page.tsx` and `src/features/hr/components/approval-queue-table.tsx` link to the attached receipt.
- `next.config.mjs` permits up to 4 MB per Server Action request so a 3 MB file has room for multipart fields.
- `docs/j-34-reimbursement-receipts.sql` adds the private bucket, restrictions, receipt columns, and submission and read RPCs.
- `src/features/employee/actions.test.mjs` and `src/lib/supabase/employee-requests.test.mjs` cover the new path and preserve request-history regression checks.
- `docs/context-file-tickets.md` records verification and QA handoff.

### Verification and handoff

- Passed TypeScript, `git diff --check`, and 47 automated tests.
- Applied J-31, J-33, and the J-34 draft in a local PostgreSQL fixture. Applied J-34 twice. Verified legacy history, required receipt enforcement, invalid Storage metadata, J-33 minimums, idempotent retries, tenant isolation, direct Storage restrictions, and unrelated request types.
- Edge verified the actual form at 320 and 1440 px using synthetic accounts and local PostgreSQL and Storage fixtures. Missing, unsupported, oversized, and mismatched files were blocked. An exactly 3 MB PNG was accepted, linked in Employee history after reload, and available in HR Approval Center. Authorized downloads matched the uploaded bytes. Other employees, another company's HR, and anonymous users were denied.
- Before shared QA, coordinate application of the reviewed SQL after J-33 with app deployment. Reuse the server-only `SUPABASE_SECRET_KEY` already used for invitations. Submit one synthetic file in Employee → My Requests → Reimbursement, reopen its history entry, and verify that same-company HR can download it in Approval Center.
- Shared Supabase deployment and real-device QA are pending. Interrupted or rejected submissions can leave unlinked objects in the private bucket. The application reuses matching uploads on retry. Any cleanup should preserve linked receipts and account for in-flight or retriable submissions.

### Booking and form styling carry-forward

- Restored the final J-25 styling from local stash `59e4ab0` onto the J-34 checkout at the user's request. Shared styles apply square edges to form fields across the portals and public pages.
- Book a Demo shows the flag and calling code in the same field as the formatted number, separated by a vertical divider. The country list uses a light color scheme and supports native keyboard jumps by country name.
- The carry-forward changes are `src/app/globals.css`, `src/features/demo-booking/components/demo-booking-form.tsx`, `src/features/demo-booking/lib/contact-number.ts`, `package.json`, and `pnpm-lock.yaml`.
- Passed TypeScript, all 47 tests, and Edge checks for the square fields and phone picker from 320 to 1440 px.

## J-35 — Display Custom Leave Type in HR Approval Center

- Medium-priority improvement for HR Approval Center → Leave. Branch `feature/J-35` is based on `development` at `83e778f`. Local J-34 and UI edits are available in the same checkout and backed up in stash `84b798e`.
- The Employee form already stores the trimmed **Please Specify** answer as `details.leave_type` when **Other** is selected. The HR queue uses that exact label for the request. The details dialog displays it in a dedicated **Leave type** field before the reviewer makes a decision.
- An older record that stores **Other** and a separate `leave_type_other` value displays the specified text. A record with no saved type displays **Unspecified** in the details.
- `src/features/hr/components/approval-queue-table.tsx` renders the same leave type in the row and dialog. `docs/context-file-tickets.md` records this change and manual QA. The HR display uses the existing leave request data.

### Manual QA

1. In the Employee portal, open My Requests → New request → Leave. Select Other, enter Study leave in Please Specify, and submit for an allowed date.
2. As HR in the same company, open Approval Center → Leave. Find the matching request and confirm that both its row and the Leave type field in its details show Study leave.
3. Review the details before approving or declining. Reload and confirm that the leave type remains visible with the recorded status.
4. Repeat with a standard leave type such as Vacation to confirm its label also displays correctly.

Runtime tests and TypeScript verification were left for manual QA per the ticket request.

### One-day advance filing

- New leave requests start tomorrow or later in Asia/Manila. The Employee form sets the Start date minimum and keeps End date on or after the chosen Start date. Same-day filing and backdated filing are rejected by the app server.
- The shared workspace calendar supplies the Manila date. The reviewed draft `docs/j-35-leave-advance-notice.sql` adds the same rule at database insert time for new leaves.
- To verify, open a new Leave form and try selecting yesterday and today. Both should be unavailable. Choose tomorrow or the next allowed working date, set End date on or after Start date, and submit. Compare the custom type in HR Approval Center as above.
- The requester approved the manual check after the advance filing update. Automated tests and TypeScript verification were skipped for J-35.
- Apply the SQL draft in the designated QA project to enforce the same rule at the database level.

## J-36 — Display Current and Requested Schedules in HR Approval Center

- Medium-priority improvement for HR Admin. Continued in the existing J-35 working checkout as requested.
- HR Approval Center → Schedule Changes filters the existing approval queue to `schedule_change`. Each row opens with a **Review schedule** action. The detail dialog shows the selected current shift from the saved J-31 snapshot beside the requested start and end in Philippine time. On narrow screens the schedules stack.
- Approve and Decline are available from the comparison dialog when the request is Pending. The dialog reads the current queue status after a decision.
- The Employee submission and database contracts already provide the schedule fields. Older requests without a current schedule snapshot display a missing-schedule message.
- J-36 changes `src/features/hr/components/request-approvals.tsx`, `src/features/hr/components/approval-queue-table.tsx`, and `docs/context-file-tickets.md`.

### Manual QA

1. As an Employee with an assigned shift, open My Requests → New request → Schedule change. Pick a date with an assignment and note the displayed shift. Enter a different proposed start and end and a reason. Submit the request.
2. As HR in the same company, open Approval Center → Schedule Changes. Confirm it shows only schedule-change requests. Select Review schedule on the matching request and compare both schedules and the reason with the Employee submission.
3. Submit an overnight example. Verify that the requested Start and End retain their separate dates. Check the stacked layout at a mobile width.
4. Approve one synthetic request and decline another from the comparison dialog. Confirm the saved status in the queue and Employee history.

Automated tests and TypeScript verification were skipped at the requester's direction. Manual QA is pending.

## J-37 — Display Custom COE Purpose in HR Approval Center

- Medium-priority functional improvement for HR Admin. Continued in the existing working checkout after J-36.
- The COE request dialog displays the saved purpose in a dedicated **Purpose** field. It reads the existing J-32 `details.purpose` value, including text entered under **Other**, and also handles records that store the specified answer separately in `details.purpose_other`.
- In **All requests**, **Review COE** opens the details. Approve and Decline are available there while the request is Pending. This uses the existing request decision flow and database schema.
- J-37 changes `src/features/hr/components/approval-queue-table.tsx` and `docs/context-file-tickets.md`.

### Manual QA

1. As an Employee, go to My Requests → New request → Certificate of Employment. Select Other and enter `Scholarship application for graduate studies` under Please Specify. Set a valid Date needed and submit.
2. As HR in the same company, go to Approval Center → All requests. Locate the matching row, select Review COE, and confirm the Purpose matches what the Employee submitted. Verify that both Approve and Decline are available after opening the details.
3. Approve one synthetic request and decline a separate one. Reload the queue, confirm the decisions, and reopen the details to check that the purpose is still visible.
4. Submit a COE request with a standard purpose such as Employment. Confirm that Purpose shows Employment in HR. Check that a long custom purpose wraps on mobile.

Manual QA is pending. Automated tests and TypeScript verification were skipped as requested.

## J-38 — Enable Receipt Viewing for Reimbursement Requests

- High-priority HR Admin feature. In **Loans & Reimbursements**, select **Review reimbursement** to open the request and its supporting receipt. The same review action is available from Approval Center.
- PDF, JPG, and PNG receipts preview inside the request panel and can be downloaded. On wider screens the receipt sits beside the request details. On narrow screens the sections stack. Browsers without inline PDF support can download the file.
- Pending requests show the receipt before the decision controls. The receipt remains available after approval or decline. Previously uploaded receipts use the existing attachment. Older requests without an attachment show **No receipt attached**.
- Preview and download use the existing authenticated J-34 receipt route. The database checks active HR membership in the company that owns the request and preserves employee access to their own receipts. J-38 reuses the existing database schema and required receipt upload.

### Files changed

- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx` adds the reimbursement request queue to Loans & Reimbursements.
- `src/features/hr/components/reimbursement-settings.tsx` updates the page introduction for the combined settings and review page.
- `src/features/hr/components/request-approvals.tsx` shares the approval queue with the reimbursement page and preserves pagination in both views.
- `src/features/hr/components/approval-queue-table.tsx` adds the reimbursement review action, wider details panel, receipt status, and in-panel decision controls.
- `src/features/hr/components/receipt-preview.tsx` renders PDF and image previews and provides the download link.
- `src/lib/supabase/employee-requests.ts` distinguishes missing receipts from failed receipt lookups.
- `docs/context-file-tickets.md` records the implementation and verification status.

### Verification

- TypeScript and 36 related tests passed. A direct local receipt request while signed out returned HTTP 401. The supplied screenshot showed an approved request with an inline PDF preview.
- For final QA, open a pending request as HR in the owning company. Check that the preview and download match the attachment, then reopen the request after a decision and check access again. Repeat with an image receipt and a historical request without an attachment.
- Verify company isolation with two authenticated HR accounts. Copy a receipt link from Company A, then open it as HR for Company B. The route should return HTTP 404 and serve no file. This authenticated cross-company test is pending.

## J-41 — Upload and Update Leave Supporting Documents

### Behavior

- My Requests and Leave Management use the shared leave form. **Supporting Documents** always appears below **Reason** and accepts one PDF, JPG/JPEG, or PNG up to 3 MB. Server validation checks the extension, MIME type, size, and file signature.
- File selection shows a local image or PDF preview in the new request form and the Add and Replace dialogs. On wider screens, the new request preview sits beside the fields. Cancel and Submit stay pinned at the bottom when the form scrolls.
- A pending request without an attachment offers **Add document**. An attached request shows one **View document** action in both employee histories and HR Approval Center. The viewer previews the saved document and offers Download. Employees can replace their own document while the request is Pending. Approved and Declined requests retain viewing and download access, with edits locked.
- Documents are optional in J-41. J-42 owns the remaining policy acceptance criteria for deciding when an attachment is mandatory and blocking submission if one is missing.

### Files changed

- `src/features/employee/components/new-request.tsx` adds the new leave upload field, preview panel, and responsive form layout.
- `src/features/employee/components/leave-page.tsx` and `src/features/employee/components/requests-page.tsx` add the document controls to both histories.
- `src/features/employee/components/leave-document.tsx` adds the employee Add and Replace flows. `src/features/employee/components/leave-document-view.tsx` adds the saved-file viewer dialog. `src/features/employee/components/selected-document-preview.tsx` previews a selected local file.
- `src/features/hr/components/approval-queue-table.tsx` adds the saved-file viewer to HR leave reviews. The former `src/features/hr/components/receipt-preview.tsx` moved to `src/components/dashboard/attachment-preview.tsx` to share saved-file rendering with the existing receipt flow.
- `src/features/employee/actions.ts` validates and saves initial and replacement leave documents. `src/features/employee/lib/reimbursement-receipt.ts` shares file validation and adds the leave document URL.
- `src/lib/supabase/employee-requests.ts` marks attachment availability in employee histories and the HR queue. The former `src/lib/supabase/reimbursement-receipts.ts` moved to `src/lib/supabase/request-attachments.ts` to share private Storage upload and download logic.
- `src/app/api/workspaces/[organizationId]/leave-documents/[requestId]/route.ts` serves authorized leave documents. `src/app/api/workspaces/[organizationId]/reimbursement-receipts/[requestId]/route.ts` uses the shared attachment service.
- `docs/j-41-leave-supporting-documents.sql` adds the private bucket, request-row attachment metadata, and scoped database functions. Initial attachment association and request creation share a transaction. Replacement locks the request row against concurrent decisions. Superseded and unlinked files remain private in Storage.
- `src/features/employee/actions.test.mjs` covers optional uploads, initial and replacement saves, validation, and unavailable pending requests. `src/lib/supabase/employee-requests.test.mjs` updates the attachment-service mock.
- `docs/context-file-tickets.md` records scope, file changes, and verification.

### Verification

- TypeScript, all 38 related tests, and `git diff --check` passed. The local leave attachment endpoint returned HTTP 401 when signed out.
- After Supabase rejected the original foreign key with SQLSTATE `42830`, the migration was revised to store metadata on the request row. The corrected script applied twice to an isolated partitioned PostgreSQL fixture keyed by company and request ID. Checks covered optional submission, failed-upload rollback, retries, replacement, approval locking, and company isolation when request IDs match across companies. The earlier fixture also verified direct Storage restrictions.
- The developer reported completing their own manual testing. The cases exercised and the target Supabase migration status were not independently confirmed.
- The production build is blocked by the existing undeclared `flag-icons` import in the demo booking form.

## J-42 - Configure Supporting Document Requirements per Leave Type

- Branch `feature/J-42` from `main`, as confirmed by the developer. Intended PR base is `development`.

### Behavior

- HR Settings > Policies > Leave supporting documents lets HR enable or disable requirements and set a positive whole-day threshold independently for each leave type. Existing policies default to optional. Other covers custom leave labels, while labels matching a listed type use that type's rule.
- Both Employee My Requests and Leave Management show whether a document is required. The attachment is mandatory when the calculated duration meets or exceeds the enabled threshold and optional otherwise. Existing file formats, limits and previews are retained.
- The server enforces the policy using the company-specific saved revision and authoritative leave-day count. Initial document association and request submission remain a single transaction.

### Individual schedule and company calendar comparison

- In working-day mode, the employee's assigned recurring shift weekdays take precedence over the company working week. Days with no shift in an assigned schedule are rest days. If there are no assigned shifts, the company working week is used.
- Calendar-day mode counts all dates inclusively. In either mode, company holidays are excluded when the company policy enables holiday exclusions. Overnight shifts count on their assigned starting weekday.
- The employee form displays the company calendar total alongside the individual schedule total when an assigned schedule is available. The individual schedule total determines the leave duration and document threshold in working-day mode. If the schedule cannot be loaded, working-day submissions are unavailable until the employee reloads.
- Example: for a Friday through Monday request, a Monday-to-Friday company calendar counts two days. An employee assigned Friday, Saturday and Sunday counts three days. A three-day document threshold therefore requires an attachment.
- The database locks the employee row while reading schedule assignments to serialize the calculation with HR shift changes. Existing requests keep their saved leave-day count and policy revision.

### Files changed

- `src/features/hr/lib/policy-contract.ts` adds the document policy contract, validation and schedule-aware leave calculation.
- `src/features/hr/components/policy-settings-form.tsx` adds the HR document settings and explains the schedule precedence in the company calendar.
- `src/features/employee/components/new-request.tsx` compares durations and applies conditional attachment validation in the shared request form. `src/features/employee/components/leave-page.tsx` loads the employee's recurring schedule for Leave Management, reusing the schedule already loaded in My Requests.
- `src/features/hr/actions.ts` and `src/features/hr/workspace-shift-actions.ts` refresh the affected employee pages after policy or schedule changes. `src/features/employee/actions.ts` handles server-side document errors.
- `docs/j-42-leave-document-requirements.sql` extends the existing policy validator, replaces the authoritative leave calculation function and adds a deferred attachment constraint trigger. Apply after J-11, J-13, J-28 and J-41.

### Verification

- TypeScript, all 52 automated tests, production build and `git diff --check` passed.
- Isolated partitioned PostgreSQL 18 tests passed for threshold enforcement, optional attachments, policy validation, custom leave types, company isolation, same-transaction attachment association, weekend shifts, calendar fallback, holiday exclusions and calendar-day mode.
- Authenticated browser QA and applying the migration to JUANT-DEV remain pending.

- Follow-up: Next.js multipart decoding represents an unselected browser file input as a zero-byte `blob` with MIME type `application/octet-stream`. Treat this placeholder as absent for leave submissions. The database still rejects absent documents when the configured threshold applies, and selected empty files remain invalid. The regression test reproduces the multipart decoder and covers optional leave submission, required leave submission, selected empty files, required reimbursement receipts, and required leave document replacements. Other employee request forms have no attachment field.

## J-49 - Add Data Privacy Policy and Terms & Conditions

- Branch feature/J-49 from development at 467671c. Intended PR base is development.
- Notifications were removed from the updated acceptance criteria and are deferred to a separate ticket that depends on the general notification module.

### Behavior

- System Admin > Platform settings overview > Legal documents provides independent editors for the Privacy Policy and Terms & Conditions. Each document has a character limit of 50,000 and supports headings, bold text, bullet lists, numbered lists and HTTP(S) links through a limited Markdown format with a preview.
- Save and publish persists the document and assigns its last updated timestamp in the database. Published content is visible when the document modal is next opened. Timestamps display in Philippine time.
- Public visitors and authenticated users open the documents in scrollable modals with the document title, current text, last updated date and close control. Links are centered within the shared component.
- Links appear on the landing page footer, demo booking page, sign-in page, employee activation page, new organization registration page, account selection page and authenticated workspace footers.
- The demo System Admin settings page was reviewed. It has a platform controls panel without a legal document editor. The live implementation follows the existing Platform Settings overview and shared panel styles.
- System Admins publish approved legal content. Until the first publication, the modal displays an unpublished message. Backend read failures display an unavailable message.

### Files changed

- src/features/legal/types.ts defines document identifiers, labels and date formatting.
- src/features/legal/data.ts and actions.ts read the current documents and save changes through Supabase. The save action verifies active platform administrator access.
- src/features/legal/legal-text.tsx renders supported Markdown through React elements, including safe HTTP(S) links.
- src/features/legal/legal-links.tsx supplies the reusable document links and native dialog.
- src/features/legal/legal-settings.tsx provides the editors, previews, timestamps and save feedback.
- src/features/system-admin/components/platform-settings-overview.tsx integrates the legal settings panel.
- src/app/page.tsx, src/app/demo-booking/page.tsx, src/app/signin/page.tsx, src/app/account/page.tsx, src/features/employee-onboarding/signup.tsx, src/features/organization-onboarding/components/new-organization.tsx and src/features/workspace/components/role-dashboard.tsx expose the document links.
- docs/j-49-platform-legal-documents.sql creates the two-document platform storage, public read access and an administrator-only save RPC. Direct writes are restricted and the RPC checks the active administrator assignment under a shared lock. Apply after the platform administrator table is available.

### Verification

- TypeScript, production build and all 53 existing automated tests passed during implementation. TypeScript also passed after adding the new organization registration link. Diff checks passed after centering the links.
- Isolated PostgreSQL 18 startup was blocked by a Windows restricted-token error. SQL execution and database authorization checks remain unverified.
- Applying the migration to JUANT-DEV, publishing approved legal content and authenticated/public browser QA remain pending.

## J-40 - Integrate Resend for System-Generated Emails

- Type: Third-Party Service Integration. Page: System-wide.
- Branch feature/resend-email-integration from development at 2673580. Intended PR base is development.
- Provider decision: the team has no domain yet, and Resend can only send from a verified domain (its test sender delivers only to the account inbox). The developer chose Brevo for now, since it can send from a single verified sender address. Resend remains supported through the same module and is selected by configuration once a domain is verified.

### Behavior

- HR admin invitations, employee invitations and demo request results are sent through a transactional email API (Brevo or Resend) instead of Gmail SMTP. Message text, links and expiry rules are unchanged.
- The provider is EMAIL_PROVIDER (brevo or resend). If it is unset, Brevo is used when BREVO_API_KEY is set, otherwise Resend when RESEND_API_KEY is set. Keys must start with xkeysib- (Brevo) or re_ (Resend). EMAIL_FROM must be a single valid sender address, optionally with a display name. The optional EMAIL_ALLOWED_RECIPIENTS list restricts development and staging sends to authorized test recipients.
- Password reset email remains a Supabase Auth email. It is delivered through the chosen provider by configuring Supabase custom SMTP, as documented in the README.
- Failure handling: missing setup, invalid or unauthorized recipients, provider rejection (bad or IP-restricted key, unverified sender, no credits) and provider unavailability each show a specific message. Invitations and demo decisions are kept, so the existing resend and retry controls still work. Rate limits are retried once. Resend also retries 5xx responses and timeouts with the same Idempotency-Key; Brevo has no idempotency key, so those are not retried, to avoid duplicate emails. Demo result emails use the claim ID as the idempotency key, and the existing database claim prevents duplicate sends for both providers. Server logs include only the provider's error code and message.

### Files changed

- src/lib/email/send.ts adds the shared email client with Brevo and Resend providers, configuration checks, recipient allowlist, retry and failure mapping.
- src/lib/email/layout.ts adds the branded HTML email layout (JuanT logo, paper background, white card with a blue and lime accent strip, mono labels, details box, blue button, fallback link and footer). It uses tables and inline styles for email clients, escapes all values and only links http(s) URLs. src/lib/email/templates.ts defines the employee invitation, HR Admin invitation and demo result emails, each with HTML and plain text versions. src/lib/email/templates.test.mjs covers rendering, escaping and link safety.
- src/lib/email/send.test.mjs covers both providers, provider selection, configuration, recipient validation, allowlist, retries and failure mapping with a mocked fetch.
- src/features/system-admin/hr-invitation-actions.ts, src/features/employee-onboarding/actions.ts and src/features/system-admin/lib/demo-result-email.ts send through the shared client. src/features/system-admin/demo-request-actions.ts uses the shared failure messages.
- package.json and pnpm-lock.yaml remove the unused nodemailer dependency.
- README.md documents Brevo and Resend setup, sender verification, Supabase SMTP and failure handling. docs/j-24-test-guide.md replaces the Gmail setup steps.

### Environment changes

- Add BREVO_API_KEY (or RESEND_API_KEY), EMAIL_FROM and, outside production, EMAIL_ALLOWED_RECIPIENTS. EMAIL_PROVIDER is optional. Remove GMAIL_SMTP_USER and GMAIL_SMTP_APP_PASSWORD after deployment.
- In Supabase, enable custom SMTP with the chosen provider's SMTP settings (Brevo: smtp-relay.brevo.com, port 587, SMTP login and SMTP key).

### Verification

- TypeScript, production build and all 68 automated tests passed, including 15 new email tests.
- The four email designs were previewed in a browser at desktop and mobile widths, and a design preview of the employee invitation was delivered through Brevo.
- Live check with Resend's test sender (onboarding@resend.dev) and the allowlist set to the account inbox: a test email sent through the shared client arrived in the inbox, and a recipient outside the allowlist was blocked before any request.
- Live check with Brevo (restricted API key with Transactional email access only, verified single sender): Brevo accepted a test email sent through the shared client and it arrived in the inbox (not spam).
- Known limitation: there is no company domain yet. With Brevo, email is sent from a verified free-mail sender, which may be filtered as spam. No code change is needed once a domain is verified.
- Pending: Supabase SMTP configuration, live delivery checks to authorized test recipients for each email type (HR admin invitation, employee invitation, demo result and password reset), and a verified domain.
### Password reset through Brevo (revision)

- Branch feature/J-40-brevo-password-reset from development at 9076e24. Intended PR base is development.
- Email inventory: HR Admin invitations, employee invitations (including Resend invitation) and demo request results are sent by the app through the shared Brevo client. Password reset is the only email sent by Supabase Auth; it was still going through a Gmail SMTP sender (fsudotest@gmail.com) with a plain template and was landing in spam. Accounts are created already confirmed, so Supabase sends no other auth emails. The System Admin "Resend invite" button that sends nothing belongs to the parked demo pages only.
- Supabase Auth custom SMTP for JUANT-DEV now uses Brevo (smtp-relay.brevo.com, port 587, Brevo SMTP login and SMTP key) with sender JuanT <juantmanage@gmail.com>, the same verified sender as the app emails. Configured by the developer in the Supabase and Brevo dashboards; Brevo click tracking is off so token fragments reach the app unchanged.
- The Supabase Reset password template now uses the JuanT email design. `supabasePasswordResetEmail()` in `src/lib/email/templates.ts` renders it from the shared layout with the link `{{ .RedirectTo }}#token_hash={{ .TokenHash }}`, which works across browsers and devices with the existing reset page. The rendered copy to paste into Supabase is `docs/j-40-supabase-reset-password.html`, subject "Reset your JuanT password". A test fails if the docs copy and the code differ.
- Redirect URLs for the reset page include http://localhost:3100/reset-password and https://juant-hr.vercel.app/reset-password.
- Files changed: `src/lib/email/templates.ts`, `src/lib/email/templates.test.mjs`, `docs/j-40-supabase-reset-password.html`, `README.md` (Password recovery setup), `docs/context-file-tickets.md`.
- Verification: the template was previewed in a browser; template tests passed. The developer confirmed a password reset email arrived from the Brevo sender with the new design and that the reset link worked, and that invitation emails are delivered. Demo request approved and declined emails through the live app remain to be checked by the developer.
- Still pending: a verified company sender domain (no domain yet).

## J-43 — Enable Manual Requests for Leave Supporting Documents

- Implemented on `feature/J-43` from the current `development` branch. The local development head matched `origin/development` at `2673580` after fetching.
- HR can request a supporting document from a Pending leave request without an attachment, independent of leave policy thresholds. The request state is saved on the leave request and repeated requests are idempotent.
- Employees see a notice and an Add document action in Leave Management and My Requests. HR sees the requested state in the Approval Center. Approval is rejected by the database while a manually requested document is missing; adding the document clears the block without changing leave policy.
- The Approval Center shows a compact Document requested status after HR sends the request. If HR tries to approve too early, the explanation appears beside Approve and clears after five seconds or when the user clicks elsewhere.
- `docs/j-43-manual-leave-document-requests.sql` adds the request state, HR-only request RPC, scoped request-state read RPC, and approval guard. Apply after J-41 and J-42.
- `src/features/hr/actions.ts` and `src/features/hr/components/request-leave-document.tsx` implement the authenticated HR action and feedback. `src/features/hr/components/approval-queue-table.tsx` exposes the action for eligible leave rows and shows request state.
- `src/lib/supabase/employee-requests.ts`, `src/features/employee/components/leave-document.tsx`, and `src/features/employee/components/requests-page.tsx` surface the saved employee notice and upload action. `src/features/hr/actions.test.mjs` and `src/lib/supabase/employee-requests.test.mjs` cover the server action and history state.
- TypeScript passed. All 56 automated Node tests passed, and `git diff --check` passed. The SQL migration has not been applied to JUANT-DEV; database-level approval and cross-company checks, plus signed-in browser verification, remain pending.
- The employee notice appears in Leave Management and My Requests when the employee loads either view. This ticket-specific notice does not add email or general notification-center delivery.

## J-52 - Shared HR List Page

- Type: New Feature. Role: HR. Pages: Recruitment, Onboarding, Offboarding & Clearance (shared). No dependency.
- Branch task/J-52-Shared-HR-List-Page from development at 9d0f426. Intended PR base is development.

### Behavior

- One shared table template renders the three HR pages: an Add button and form, status filter with counts, search across the page's columns, and status buttons on each row. Every status button opens a confirmation before saving. On narrow screens rows stack into labeled cards using the J-18 responsive table.
- Each page's settings live in one place outside the demo code: `src/features/hr/lists/config.ts` declares the columns, statuses, status buttons with the statuses they are allowed from, the Add form fields, the starting status and whether Add is enabled. J-53 (Recruitment), J-54 (Onboarding) and J-58 (Offboarding) only change their entry. The starting values follow the existing HR prototype screens. Recruitment has Add turned off because the prototype has no candidate form; J-53 decides how candidates are added.
- Rows, adds and status changes are saved in `public.hr_list_items` and load from the database on every visit, so they persist after refresh and on other devices.
- A status button only shows for the statuses in its allowed list. The server action rejects any move not in the page settings before calling the database, and always uses the page's starting status for new rows. The database function also requires the current saved status, so a stale page cannot overwrite a newer change; the list refreshes and explains what happened. Repeating a saved change, or a lost Add response, does not duplicate anything (each opened Add form has a submission ID).
- Only active HR of the workspace can read or change rows. Reads use RLS. Writes go through two security-definer functions that check active HR membership with `auth.uid()`; app roles cannot insert, update or delete the table directly.

### Files changed

- `src/features/hr/lists/config.ts` defines the page settings and the safe section lookup.
- `src/features/hr/lists/contract.ts` validates Add form fields and status moves, formats values and reads saved rows.
- `src/features/hr/lists/actions.ts` provides the add and status-change server actions.
- `src/lib/supabase/hr-lists.ts` is the shared helper for listing (latest 500 rows), adding and changing status.
- `src/features/hr/lists/hr-list-page.tsx` loads the rows and renders the page header and load-error state. `src/features/hr/lists/hr-list-table.tsx` is the shared table, filters, search, Add dialog and status buttons, adapted from the demo `HrModuleView`.
- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx` renders the shared list for the three HR sections.
- `src/features/hr/lists/lists.test.mjs` covers the settings, validation, allowed moves and server actions.
- `docs/j-52-hr-list-items.sql` creates the table (with `organization_id` and RLS), its index, grants and the two database functions. Apply after the J-11 workspace tables are in place.

### Database changes

- New table `public.hr_list_items` (organization_id, list_key, status, fields jsonb, submission ID, created/changed by and timestamps), primary key (organization_id, id).
- RLS select policy for active HR of the same workspace; no direct write grants.
- `add_hr_list_item` and `set_hr_list_item_status` security-definer functions, executable by authenticated users only.

### Verification

- TypeScript, production build, `git diff --check` and all 80 automated tests passed, including 9 new J-52 tests.
- The migration was applied twice to a local PGlite (PostgreSQL) database with stand-ins for the Supabase auth roles and two workspaces. Eight checks passed: active HR adds and reads own rows; HR of each workspace cannot read, add to or change the other workspace's rows; employees, inactive HR and anonymous callers are denied; direct table writes are denied; status changes require the current status and retries are safe; unknown lists and oversized values are rejected; rows persist after the database is reopened.
- Signed-out access to the HR workspace redirects to Sign in.
- The developer applied the migration to JUANT-DEV. Browser checks with the developer's HR session passed on Onboarding: an empty Add form was rejected with field errors; two synthetic hires (QA Test Hire J52, QA Second Hire J52) were saved as Not started; only the allowed button showed per status; cancelling the confirmation left the status unchanged; confirming Start saved In progress and the row then offered only Complete; both rows and the new status were still there after reload; the status filter and search (including no matches) worked. Recruitment shows no Add button, Offboarding shows Start offboarding, and an unknown section such as /hr/constructor returns 404. At 375 px wide the rows stack into labeled cards without horizontal overflow and the confirmation dialog fits.
- Pending: a two-workspace check in JUANT-DEV with a second HR account (covered locally in PGlite), and removal of the two synthetic onboarding rows after review.

### Known limitations

- Allowed status moves are enforced by the server action from the page settings. The database function checks HR access and the current status, but not the per-page move rules, so an HR user calling the database function directly could make a move the page does not offer, within their own workspace only.
- Search and the status filter work on the latest 500 rows of a page; older rows show a notice instead of loading.

## J-53 - Implement Department Setup for HR

- Type: New Feature. Role: HR. Page: Organization Structure. No dependency.
- Branch feature/J-53-Implement-Department-Setup-for-HR from development at 9d0f426. Intended PR base is development.

### Behavior

- HR Organization Structure replaces the placeholder Departments table with the workspace's departments: name, department head, headcount and status (Active or Inactive). The summary cards and headcount chart keep their existing unavailable state; reports-to, the chart and open roles are separate tickets.
- Add department takes a required name and an optional department head (text) and headcount (whole number, 0 or more). A name that already exists in the workspace is rejected, ignoring letter case and outer spaces.
- Each row has Edit, and Deactivate or Reactivate. Saving an edit, deactivating and reactivating each ask for confirmation. Changes show in the table right away. There is no delete, so records keep their department.
- Shared helpers in `src/lib/supabase/departments.ts`: `listActiveDepartments(organizationId)` returns the active departments sorted by name for any dropdown (Recruitment, Onboarding, Employee Management, 201 Files, Attendance, Peer Evaluations, Offboarding). `listDepartments`, `saveDepartment` and `setDepartmentState` serve the Org Structure table. Changes are checked on the server and in the database: only active HR of the workspace can add, edit, deactivate or reactivate.
- Edits pass the row version the page showed, so a stale page cannot overwrite a newer change; the list refreshes and explains why.

### Database changes

- `docs/j-53-departments.sql` extends the existing `public.departments` foundation table. It was written after a read-only inspection of JUANT-DEV: the existing name check, `departments_state_check` (Active or Archived), the case-insensitive unique name index `departments_org_name_ci_key` and the `departments_touch` trigger are unchanged.
- Adds optional `head_name` and `headcount` columns with length and range checks.
- RLS select policy: active Employee and HR members read their own workspace's departments. Direct inserts, updates and deletes are revoked from app roles.
- Functions `save_department` and `set_department_state` (security definer, authenticated only) with internal helpers `require_department_hr` and `ensure_department_version` (not callable by app roles). A deactivated department is stored as `Archived` and shown as Inactive.
- Applied to JUANT-DEV by the developer after review.

### Files changed

- `src/features/hr/departments/contract.ts`: form validation, row reading (Archived shown as Inactive) and dropdown options.
- `src/features/hr/departments/actions.ts`: add, edit and status server actions.
- `src/features/hr/departments/departments-table.tsx`: Departments table, Add and Edit dialog, confirmations.
- `src/features/hr/departments/departments-panel.tsx`: loads departments and shows a load-error state.
- `src/features/hr/departments/departments.test.mjs`: unit tests.
- `src/lib/supabase/departments.ts`: shared department helpers.
- `src/features/workspace/components/workspace-section.tsx`: optional `table` slot that replaces a module's placeholder table.
- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx`: renders the Departments table on HR Organization Structure.
- `docs/j-53-departments.sql`: migration.

### Verification

- TypeScript, production build, `git diff --check` and all 81 automated tests passed, including 10 new J-53 tests.
- The migration was applied twice to a local PGlite (PostgreSQL) database copying the live table definition, run once with a touch trigger that bumps `row_version` and once with one that does not. Ten checks passed in both runs: optional fields, case-insensitive duplicate names, invalid values, stale edits, deactivate stored as Archived and reactivate, two workspaces that cannot read or change each other's departments, employee read-only access, no access for inactive HR or anonymous users, no direct writes, and persistence after reopening.
- Browser checks in JUANT-DEV with the developer's HR session: empty name and negative headcount rejected with field errors and typed values kept; QA Engineering J53 and QA People J53 added; "  qa ENGINEERING j53  " rejected as a duplicate; Edit opened with saved values, cancelling its confirmation saved nothing, confirming saved the new head and headcount; Deactivate and Reactivate each asked for confirmation and persisted after reload. At 375 px the rows stack into cards without horizontal overflow; at 1280 px they show as a table. No server or console errors.
- Pending: a two-workspace check in JUANT-DEV with a second HR account (covered locally), and removing the two synthetic departments after review.

### Known limitations

- Department head is free text for now, and headcount is typed by HR rather than counted from employees, as the ticket specifies.
- The live table has no delete, so the two synthetic QA departments must be removed by the database owner (Supabase Table Editor) after review.

## J-54 - Implement Candidate Pipeline on the Recruitment Page

- Type: New Feature. Role: HR. Page: Recruitment. Depends on J-52 (shared HR list) and J-53 (departments).
- Branch feature/J-54-Implement-Candidate-Pipeline-on-the-Recruitment-Page, fast-forwarded to feature/J-53 at aac0438 (development 5ee330c plus J-53) because J-53 (PR #46) was not yet merged into development. Intended PR base is development; the J-53 commits drop out of the J-54 diff once #46 is merged.

### Behavior

- Recruitment uses the J-52 table template with Add turned on. Add candidate asks for name, personal email, role, department, source and applied date, all required. New candidates start at Screening.
- Personal email must be a valid address. Department is a dropdown of the workspace's active departments from J-53, sorted by name; the server checks the chosen department is still active in the workspace. Source is LinkedIn, JobStreet, Referral, Careers page or Others; Others shows a required "Where did the candidate come from?" field and the table shows that text as the source. The applied date cannot be in the future (Philippine date).
- Each row shows only its allowed actions, each with a confirmation: Move to interview (Screening), Send offer (Interview), Mark hired (Offer) and Reject (Screening, Interview, Offer). Hired and Rejected rows have no actions.
- The Candidates table shows candidate, role, department, source, applied date and status, with the status filter (with counts) and search. Search matches what the table shows, including department names and custom sources.
- Summary stats from saved data: New this week (applied in the last 7 days, Philippine dates), Active candidates (not Hired or Rejected), In interview, and Time to hire (average days from applied date to the saved Hired date). A Pipeline chart shows candidates per stage.
- The date each status is first reached is saved, including the date a candidate is marked Hired. Onboarding (J-55) can reuse the same dates.

### Shared list changes (J-52 template)

- `src/features/hr/lists/config.ts`: new field types `email` and `department`, `notFuture` for dates, an `other` option for selects (required text field with its own message), and `insights` for page summaries. Recruitment configured as above. The file header now names the correct tickets (J-54 Recruitment, J-55 Onboarding, J-58 Offboarding).
- `src/features/hr/lists/contract.ts`: validation for the new field types; display and search use department names and custom sources; rows carry `statusDates`.
- `src/features/hr/lists/actions.ts`: loads the workspace's active departments for department fields and passes today's Philippine date to validation.
- `src/features/hr/lists/recruitment-insights.ts`: pure stats and pipeline calculation.
- `src/features/hr/lists/hr-list-page.tsx`: loads departments (all for names, active for the form) and renders the Recruitment stats and chart with the existing `HrModuleChart`.
- `src/features/hr/lists/hr-list-table.tsx`: department dropdown, Others text field, department names in rows and search.
- `src/lib/supabase/hr-lists.ts`: reads `status_dates`, with a fallback to the J-52 columns before the J-54 migration is applied.
- `src/features/hr/lists/lists.test.mjs`: updated J-52 tests plus Recruitment validation, Others, department names, server department check, status dates and stats.

### Database changes

- `docs/j-54-hr-list-status-dates.sql`: adds `status_dates` (JSON object of status to first timestamp) to `public.hr_list_items`, backfills existing rows with their current status date, and replaces `add_hr_list_item` and `set_hr_list_item_status` with the same signatures and access checks so they also record the date. Apply after J-52. Applied to JUANT-DEV by the developer.

### Verification

- TypeScript, production build and `git diff --check` passed. 93 of 94 automated tests passed, including all 12 list tests; the one failure is the pre-existing J-40 reset-template docs comparison that fails on Windows checkouts because of CRLF line endings.
- Local PostgreSQL (PGlite): J-52 then J-54 applied twice; 10 checks passed, including backfill of existing rows, first-reached dates kept on repeated changes, and two-workspace isolation.
- Browser checks in JUANT-DEV with the developer's HR session: the empty form flagged all six fields; an invalid email, Others without text and a future applied date were rejected; only active departments were offered, sorted by name. QA Candidate One J54 (Others: QA Job Fair J54) moved Screening to Interview to Offer to Hired with a confirmation at each step and only the allowed buttons; after reload the row, status and Time to hire (2 days, applied Dec 20, hired Dec 22) persisted. QA Candidate Two J54 (LinkedIn) moved to Interview (In interview 01) and was rejected (Active 00). Search matched custom source, department name and source; the pipeline chart showed five stages. At 375 px rows stack into cards without horizontal overflow. No server errors.
- Pending: a live check that a deactivated department disappears from the dropdown (covered by unit tests and the server check), and removing the two synthetic candidates after review.

### Known limitations

- Department is saved as the department ID in the row's fields; the database does not enforce it as a foreign key. The server action checks it is an active department of the workspace when the candidate is added.
- Stats and search cover the latest 500 candidates (the J-52 list limit).
- Mark hired does not yet create the onboarding record; J-55 adds the hand-off from Hired candidates to Onboarding.

## J-55 - Implement New Hire Onboarding from Hired Candidates

- Type: New Feature. Role: HR to Employee. Page: Onboarding. Depends on J-52, J-53 (merged) and J-54 (PR #47).
- Branch feature/J-55-Implement-New-Hire-Onboarding-from-Hired-Candidates, fast-forwarded to feature/J-54 at 4366c8b because J-54 was not yet merged into development. Intended PR base is development; the J-54 commits drop out of the J-55 diff once #47 is merged.

### Behavior

- Onboarding uses the J-52 table template with Add turned off. Marking a candidate Hired in Recruitment creates their Onboarding row as Not started in the same database step, keeping name, personal email, role and department; a repeated Hired change never creates a second row.
- Each row shows only its allowed action with a confirmation: Start (Not started) and Complete (In progress). Completed rows have no action. Complete cannot be done through the generic status change.
- Complete opens a modal for employee number, company email and work schedule (work days with Mon–Fri, Mon–Sat and All week presets, shift start and end; Mon–Fri 08:00–17:00 preselected). Employee number and company email are required; the company email must be valid and not already used in the workspace (existing invitation, staff company email or a member's account email). Errors show on the matching field. The modal explains where the invitation goes and is disabled with an explanation for older rows that have no personal email.
- Complete creates, in one transaction: the employee record (employee number, department from Recruitment), staff details (name, role as Position, company email as the login email, personal email for reference), the weekly shifts, and the J-23 invitation. The invitation email is sent to the personal email and says to sign in with the company email; the account it creates uses the company email.
- The new hire appears in the existing Employee Management roster as Pending activation with department, position and schedule, and the existing Resend invitation button sends to the personal email. After sign-up they appear as Active, and My Profile and My Schedule show their details, without changes to those pages.
- The New hires table shows new hire, role, department and status, with search and a status filter with counts.
- Summary stats from saved dates: In onboarding (Not started or In progress), Completed this month, Average days to complete (from entering Onboarding to Completed) and New this month (entered Onboarding this month). The entry and completion dates are saved in the J-54 `status_dates`.

### Database changes

- `docs/j-55-onboarding-new-hires.sql`, applied to JUANT-DEV by the developer. Written after a read-only inspection of the live employees, staff details, shifts and invitation tables. The J-23 functions (`issue_employee_invitation`, `read_employee_invitation`, `redeem_employee_invitation`) are unchanged.
- Adds `employee_invitations.delivery_email` and `workspace_staff_details.company_email` / `personal_email` with format checks, and a unique index on the company email per workspace.
- Replaces `set_hr_list_item_status` (J-52/J-54, same signature): Hired candidates move to Onboarding; Onboarding cannot be set to Completed directly.
- New `complete_onboarding_hire` (creates the employee, details, shifts and invitation; returns the personal email to send to and the company login email) and `resend_employee_invitation` (refreshes the J-23 invitation and returns the delivery email). Both are security definer, authenticated only, and require active HR of the workspace.

### Files changed

- `src/features/hr/lists/config.ts`: Onboarding configuration (Add off, columns, Complete opens a form, insights); `opens` option for moves.
- `src/features/hr/lists/actions.ts`: refuses moves that need a form; refreshes Onboarding after Mark hired.
- `src/features/hr/lists/onboarding-contract.ts`: Complete form rules, schedule presets and Onboarding stats.
- `src/features/hr/lists/complete-onboarding-dialog.tsx`: Complete onboarding modal.
- `src/features/hr/lists/hr-list-table.tsx` and `hr-list-page.tsx`: open the modal and show the Onboarding stats.
- `src/features/employee-onboarding/actions.ts`: new `completeOnboardingHire` action; Resend invitation uses `resend_employee_invitation` (falling back to the J-23 function before the migration is applied) and sends to the delivery email.
- `src/lib/email/templates.ts`: the invitation shows the login email as "Sign in with".
- `src/features/hr/lists/lists.test.mjs` and `onboarding.test.mjs`: tests.

### Verification

- TypeScript and production build passed. 99 of 100 automated tests passed, including the new J-55 tests; the one failure is the pre-existing J-40 reset-template docs comparison that fails on Windows checkouts because of CRLF line endings.
- Local PGlite with the live table definitions and the repository's J-23 SQL, then J-52, J-54 and J-55 (applied twice): 11 checks passed, covering the Hired hand-off, the Completed guard, field validation and duplicates (employee number, invited email, member email), cross-workspace and employee denial, one-step creation of employee, details, shifts and invitation, roster and Pending activation, Resend to the personal email, sign-up and redemption with the company email, My Profile and My Schedule data, the unchanged Employee Management invite, and persistence.
- Live in JUANT-DEV with the developer's HR session: QA New Hire J55 (personal email juantmanage@gmail.com) was added in Recruitment and marked Hired, which showed "They were added to Onboarding"; the row appeared as Not started with role and department and no Add button. Start asked for confirmation; Complete opened the modal with Mon–Fri 08:00–17:00 preselected; the empty form and a company email already used by a workspace member were rejected on the right fields. Completing with QA-J55-001 and qa.newhire.j55@juant-test.ph sent the invitation to the personal email. The roster showed Pending activation with department, position and Mon–Fri schedule. The developer received the invitation, signed up and signed in with the company email; My Profile showed the company work email, employee ID, position and department, My Schedule showed Mon–Fri 08:00–17:00, and the roster switched to Active. The modal fits a 375 px screen. No server errors.

### Known limitations

- Onboarding rows added before Recruitment existed (J-52 testing) have no personal email or department; their Complete modal explains this and stays disabled.
- Stats cover the latest 500 onboarding rows (J-52 list limit).
- Synthetic test data remains in JUANT-DEV: QA New Hire J55 (candidate, onboarding row, employee QA-J55-001 and its account qa.newhire.j55@juant-test.ph), plus older J-52/J-54 rows; remove after review.

## J-51 — Notifications (Page, Unread Count and Sending)

- Type: New Feature. Role: HR to Employee. Page: Notifications. Depends on J-40 (email sending).
- Branch `feature/J-51` from synchronized `origin/development` (`a6d2c7e`). Intended PR base is `development`.

### Behavior

- **Shared notification helper**: `sendNotification()` in `src/lib/supabase/notifications.ts` saves an in-app notification via `create_notification` (scoped to `organization_id` and recipient `user_id`), resolves the recipient's work email (`workspace_staff_details.company_email` with fallback to `auth.users.email`), and sends a matching branded email through the existing J-40 `sendEmail()` client (supporting Brevo or Resend via `EMAIL_PROVIDER`) with the same title, message, and an absolute link built from `JUANT_APP_URL`. If email delivery fails, is unconfigured, or is blocked by `EMAIL_ALLOWED_RECIPIENTS`, the in-app notification stays saved.
- **HR triggers**: `decideEmployeeRequest` notifies the requesting employee whenever a decision is newly saved (`data === 'saved'`) across all 6 employee request types (`leave`, `reimbursement`, `overtime`, `attendance_correction`, `schedule_change`, `certificate_of_employment`), including any decline reason. `requestLeaveSupportingDocument` also notifies the employee when a supporting document is newly requested (`data === 'requested'`). Leave notifications link to Employee Leave Management; all other request types link to Employee My Requests.
- **Employee Notifications page**: Mounted at `/account/workspaces/[organizationId]/employee/notifications` with newest-first ordering, pagination (20 per page), category icons (`CheckCircle2`, `XCircle`, `FileText`, `Bell`), clickable internal links, Manila timestamps, unread count, and unread highlighting. Opening the page keeps unread items highlighted and the unread count visible; clicking an individual unread notification marks only that item as read (decrementing the page and sidebar counts and navigating to its link), and a "Mark all as read" button clears all remaining unread items.
- **Sidebar unread count**: `RoleDashboard` fetches the live unread count for Employee workspaces and passes it to `AccountDashboardSidebar`, showing a badge on the Notifications nav item when unread count > 0 (capped at `99+`).
- **Optional leave document fix (Next.js 16.5.2 compatibility)**: Updated `submitRequest` in `src/features/employee/actions.ts` so zero-byte unselected file placeholders named `undefined` (in addition to `""` and `"blob"`, with empty or `application/octet-stream` MIME type) are treated as absent when submitting optional-document leave requests, while selected 0-byte files remain rejected.
- **Approval queue status filter fix**: Updated `getRequestApprovalQueue`, `RequestApprovals`, `ReimbursementRequests`, and `ApprovalQueueTable` so `All / Pending / Approved / Declined` counts and filtering operate across the full queue (via `?status=...`) rather than only the 10 Pending-first rows on page 1.

### Database changes

- `docs/j-51-notifications.sql` (applied to JUANT-DEV):
  - Creates `public.notifications` with composite foreign key `(organization_id, user_id)` referencing `public.organization_memberships(organization_id, user_id)`, category/title/message/internal-link constraints, and newest-first + partial-unread indexes.
  - Enables RLS with `notifications_select_own` so authenticated active members can only read their own rows within their workspace, with direct table writes revoked.
  - Adds `SECURITY DEFINER` RPCs `create_notification`, `mark_notifications_read`, `mark_notification_read`, and `read_employee_request_for_notification`.

### Files changed

- `docs/j-51-notifications.sql`: Notifications table, indexes, RLS policy, and controlled RPCs.
- `src/lib/email/templates.ts`: Adds `notificationEmail` using the J-40 branded email layout.
- `src/lib/supabase/notifications.ts`: Shared `sendNotification`, `getUnreadNotificationCount`, `getNotificationsPage`, `markNotificationsRead`, and safe link helpers.
- `src/features/hr/lib/request-notification.ts`: Pure notification payload builders for all 6 request types and leave supporting-document requests.
- `src/features/hr/actions.ts`: Wires `sendNotification` into `decideEmployeeRequest` and `requestLeaveSupportingDocument` and revalidates Employee Notifications.
- `src/features/employee/notification-actions.ts`: `markEmployeeNotificationsRead` Server Action.
- `src/features/employee/actions.ts` and `src/features/employee/actions.test.mjs`: Treats Next.js 16.5.2 zero-byte `undefined` file placeholders as absent for optional leave supporting documents, with regression coverage.
- `src/features/employee/components/notifications-read-sync.tsx`: Client mount hook that marks notifications as read and syncs the sidebar badge.
- `src/features/employee/components/notifications-page.tsx`: Live Employee Notifications page with unread highlighting, icons, clickable links, empty/error states, and pagination.
- `src/components/dashboard/sidebar.tsx` and `src/features/workspace/components/role-dashboard.tsx`: Displays and syncs the live unread count badge on the Employee Notifications sidebar link.
- `src/lib/supabase/employee-requests.ts`, `src/features/hr/components/request-approvals.tsx`, and `src/features/hr/components/approval-queue-table.tsx`: Loads full approval queue status counts (`All`, `Pending`, `Approved`, `Declined`) and supports URL-based `?status=` filtering and pagination in Approval Center and Loans & Reimbursements.
- `src/app/account/workspaces/[organizationId]/[role]/[section]/page.tsx`: Mounts `NotificationsPage` for Employee `notifications` and forwards `?status=` to `RequestApprovals` and `ReimbursementRequests`.
- `src/lib/supabase/notifications.test.mjs`, `src/features/hr/lib/request-notification.test.mjs`, `src/features/hr/actions.test.mjs`, `src/lib/email/templates.test.mjs`: Automated unit tests.

### Verification

- `pnpm exec tsc --noEmit` passed with 0 errors after all J-51, optional leave document, and Approval Center status-filter changes.
- Automated unit tests passed:
  - J-51 suites: 11/11 across `notifications.test.mjs`, `request-notification.test.mjs`, and `hr/actions.test.mjs`, plus `notificationEmail` in `templates.test.mjs` and 11/11 in `send.test.mjs` (the pre-existing J-40 Windows CRLF reset-template docs comparison in `templates.test.mjs` remains unchanged).
  - Optional leave document regression: 22/22 in `src/features/employee/actions.test.mjs`.
  - Approval queue / employee requests: 4/4 in `src/lib/supabase/employee-requests.test.mjs`.
- `pnpm build` (Next.js 16.5.2 production build) passed cleanly after all edits (`TSC=0`, `TESTS=48/48`, `BUILD=0`, `DIFF=0`).
- Live QA in JUANT-DEV: `docs/j-51-notifications.sql` applied; leave request submission and HR decision verified end-to-end with both in-app notification and email received by the employee. Live QA on the remaining request types (including reimbursement) can be spot-checked during review.

## J-50 — Shared Workspace File Storage

- Type: Backend / Infrastructure (no UI changes). Role: All roles. Page: System-wide. Dependency: None.

### Behavior

- **Shared file validation (`src/lib/files/file-types.ts`)**: Consolidates allowed file types, size limits, `accept` strings, `FormData` validation, magic-byte / content-signature checks, and safe download filenames into one module usable on both client and server:
  - `requestAttachment` rule set (reimbursement receipts and leave supporting documents): keeps PDF, JPG, and PNG up to **3 MB**.
  - `workspaceDocument` rule set (201 files, company documents, and payslips): accepts PDF, PNG, JPG, WEBP, HEIC (`image/heic` and `image/heif`), DOC, DOCX, XLS, and XLSX up to **10 MB**, with real byte-level content verification for every format (including ISO BMFF `ftyp` brand checks for HEIC, `RIFF`/`WEBP` for WEBP, OLE2 headers for DOC/XLS, and OpenXML `[Content_Types].xml` + `word/` or `xl/` checks for DOCX/XLSX).
- **Shared server-side storage helper (`src/lib/supabase/file-storage.ts`)**: Replaces the receipt/leave-only storage module with a server-only helper and typed `workspaceFileKinds` registry (`reimbursement`, `leave`, `employee_201`, `company_document`, `payslip`):
  - Enforces workspace folder isolation (`<organizationId>/...`) and blocks path traversal (`..`, slashes, non-UUID workspace/owner IDs).
  - Provides `uploadWorkspaceFile` (signature check, SHA-256 hash, idempotent duplicate check, returns `{ path, hash, contentType, sizeBytes }`), `listWorkspaceFiles` (paginated workspace-scoped listing), `downloadWorkspaceFile` / `canAccessWorkspaceFile`, and `deleteWorkspaceFile`.
  - Enforces per-kind server download access with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`: `employee_201` and `payslip` allow active **HR** or the **owner** only; `company_document` allows **any active workspace member**.
  - Preserves `uploadRequestAttachment`, `readRequestAttachments`, and `downloadRequestAttachment` for reimbursement receipts and leave documents on top of the shared helpers.
- **Migrated callers and removed duplicates**: Switched all receipt and leave document callers (Server Actions, download API routes, UI upload/preview components, and tests) to `file-types.ts`, `file-storage.ts`, and `request-contract.ts` (for `reimbursementReceiptHref` / `leaveDocumentHref`), and deleted the old `src/features/employee/lib/reimbursement-receipt.ts` and `src/lib/supabase/request-attachments.ts`.
- **Upload body limit**: Raised `experimental.serverActions.bodySizeLimit` in `next.config.mjs` from `'4mb'` to `'12mb'` so upcoming 10 MB uploads through Server Actions are not rejected by Next.js before reaching `file-storage.ts`.
- **Existing `employee-downloads` left untouched**: `src/lib/supabase/employee-downloads.ts` (J-04) remains unchanged until the new payslip/201 UI flows populate the new buckets.

### Database changes

- `docs/j-50-shared-file-storage.sql` (ready for review and application in Supabase):
  - Creates three private buckets (`public = false`) with a `10485760` byte (10 MB) limit and the 10 allowed MIME types: `employee-201-files`, `company-documents`, and `employee-payslips`.
  - Includes a verification block confirming privacy, 10 MB limit, and exact MIME types for all three buckets.
  - Adds restrictive RLS policy `"J-50 workspace files use the application server"` on `storage.objects` blocking direct `anon` and `authenticated` access so all operations go through the server.

### Files changed

- **Added**: `src/lib/files/file-types.ts`, `src/lib/files/file-types.test.mjs`, `src/lib/supabase/file-storage.ts`, `src/lib/supabase/file-storage.test.mjs`, `docs/j-50-shared-file-storage.sql`.
- **Updated**: `next.config.mjs`, `src/features/employee/lib/request-contract.ts`, `src/features/employee/actions.ts`, `src/features/employee/actions.test.mjs`, `src/lib/supabase/employee-requests.ts`, `src/lib/supabase/employee-requests.test.mjs`, `src/app/api/workspaces/[organizationId]/reimbursement-receipts/[requestId]/route.ts`, `src/app/api/workspaces/[organizationId]/leave-documents/[requestId]/route.ts`, `src/components/dashboard/attachment-preview.tsx`, `src/features/employee/components/leave-document.tsx`, `src/features/employee/components/leave-document-view.tsx`, `src/features/employee/components/new-request.tsx`, `src/features/employee/components/requests-page.tsx`, `src/features/employee/components/selected-document-preview.tsx`, `src/features/hr/components/approval-queue-table.tsx`, `docs/context-file-tickets.md`.
- **Removed**: `src/features/employee/lib/reimbursement-receipt.ts`, `src/lib/supabase/request-attachments.ts`.

### Verification

- **Automated unit tests**: 54/54 passed across `file-types.test.mjs`, `file-storage.test.mjs`, `actions.test.mjs`, `request-contract.test.mjs`, and `employee-requests.test.mjs`. Full repository test run: 120/121 passed (the sole failure is the pre-existing J-40 Windows CRLF reset-template docs comparison in `src/lib/email/templates.test.mjs`).
- **Docker PostgreSQL 17 SQL verification (`postgres:17-alpine`)**: Applied `docs/j-50-shared-file-storage.sql` twice (verifying idempotency), confirmed all three buckets are private with a 10 MB limit and expected MIME types, and verified the restrictive `storage.objects` policy blocks `anon` and `authenticated` `SELECT`, `INSERT`, `UPDATE`, and `DELETE` across all three buckets even with a broad permissive policy present, while leaving unrelated buckets unaffected.
- **TypeScript & build**: `pnpm exec tsc --noEmit --incremental false`, `pnpm build` (Next.js 16.5.2), and `git diff --check` all passed with 0 errors.
- **Pending**: Apply `docs/j-50-shared-file-storage.sql` to JUANT-DEV and run a live browser regression check on reimbursement receipt and leave document uploads/downloads.

## J-44 — Anti-Bot Protection on Public Forms

- Type: Security. Role: Public / unauthenticated visitors. Pages: Sign in (`/signin`), Forgot password (`/forgot-password`), New organization sign up (`/new-org`), Employee sign up (`/employee-signup`), Demo booking (`/demo-booking`).
- Implemented on independent branch `feature/J-44` off `development` (recorded here to avoid merge conflicts in `docs/context-file-tickets.md` while both PRs are open).

### Chosen Method and Rationale

- **Cloudflare Turnstile (Managed mode) + server-side IP & email rate limiting**:
  - **Why Cloudflare Turnstile**: Free tier suitable for JuanT, privacy-preserving (no cross-site ad tracking), low-friction Managed mode (passes normal users automatically and only challenges suspicious traffic), clean server-side `siteverify` verification, and secrets stored purely in environment variables (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`).
  - **Why Postgres-backed rate limiting with in-memory fallback**: Persists across Vercel serverless instances and restarts using Supabase Postgres (`docs/j-44-public-rate-limits.sql`) with SHA-256 hashed keys (no plaintext IPs or emails stored), requires no additional third-party Redis service, and falls back to an in-memory store if the SQL migration has not yet been applied.

### Behavior

- **Server-verified Turnstile on all 5 public forms**: `src/components/security/turnstile-widget.tsx` renders the Turnstile widget in all 5 public forms and resets automatically after failed submissions; `src/lib/security/turnstile.ts` verifies `cf-turnstile-response` against Cloudflare `siteverify` (failing closed if unconfigured or invalid) before auth or database writes. Demo booking disables submission until verified and rejects missing/invalid tokens on the server.
- **Rate limits (`src/lib/security/rate-limit.ts`)**: Failed sign-ins allow up to 5 per email / 15 per IP per 15 minutes (clearing the email counter on successful sign-in). Forgot password, New org sign up, Employee sign up, and Demo booking allow up to 3 per email / 5 per IP per 15 minutes with a clear cooldown message.

### Database changes

- `docs/j-44-public-rate-limits.sql`: creates `public.public_rate_limits` (RLS enabled, `public`/`anon`/`authenticated` revoked) and `service_role`-only RPCs `check_public_rate_limit`, `consume_public_rate_limit`, and `reset_public_rate_limit`.

### Verification

- **Unit tests**: `src/lib/security/security.test.mjs` — 5/5 passed.
- **Docker PostgreSQL 17 SQL verification (`postgres:17-alpine`)**: Applied `docs/j-44-public-rate-limits.sql` twice, verified `anon`/`authenticated` denial, and verified `service_role` consume/block/check/reset.
- **TypeScript & build**: `pnpm exec tsc --noEmit --incremental false` (0 errors), `pnpm build` (Next.js 16.5.2), and `git diff --check` passed.
- **Local browser test**: Sign in (Turnstile + 5 failed attempts rate-limit block on email), Forgot password, and Demo booking verified locally on `localhost:3000`.
- **Pending**: Apply `docs/j-44-public-rate-limits.sql` to JUANT-DEV and configure `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in deployment environments.
