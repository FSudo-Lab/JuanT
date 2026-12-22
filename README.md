# JuanT

JuanT is a role-based employee and HR operations platform for small and medium-sized organizations. It brings attendance, schedules, leave, employee records, payroll records, documents, approvals, performance, and support into one workspace.

This repository contains the current functional prototype built with Next.js. It uses demo accounts and browser-local or in-memory state for demonstration purposes.

## Features

- Employee self-service workspace
- HR operations workspace
- Employee management and access permissions
- Attendance and time-in controls
- Schedules, leave, and request workflows
- Payroll and payslip record views
- Employee documents and 201 files
- Performance and peer evaluation screens
- Notifications and Ask Juan support experience
- System administrator workspace for HR users and system configuration
- Responsive desktop and mobile interface

## Technology

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Lucide React
- Recharts
- pnpm

## Getting Started

### Requirements

- Node.js 20 or newer
- pnpm 12 or newer

### Install dependencies

```bash
pnpm install
```

### Start the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Create a production build

```bash
pnpm build
```

### Start the production server

```bash
pnpm start
```

## Demo Accounts

The sign-in page pre-fills these accounts:

| Role | Email | Password |
| --- | --- | --- |
| Employee | `employee@juant.demo` | `employee123` |
| HR | `hr@juant.demo` | `hr123456` |
| System admin | `admin@juant.demo` | `admin12345` |

These accounts are for the prototype only. They do not create real user accounts.

## Project Structure

```text
docs/               Product documentation, scope, and ticket context
public/             Static assets
src/
  app/              Next.js App Router pages, layouts, and global styles
  components/       Shared UI primitives (ui/) and dashboard shell (dashboard/)
  features/         Feature modules (auth, employee, hr, marketing, system-admin, workspace)
  hooks/            Shared React hooks
  lib/
    config/         Navigation, access, roles, and system configuration
    demo/           Prototype/demo datasets
    supabase/       Supabase client, server helpers, and workspace access
    utils.ts        Shared utilities
```

## Environment Variables

Local environment files are ignored by Git. Add project-specific variables to `.env.local` when needed.

Do not commit secrets, API keys, database credentials, or production tokens.

### Email delivery (Brevo or Resend)

JuanT sends system-generated email (HR admin invitations, employee invitations and demo request results) through one transactional email provider. [Brevo](https://www.brevo.com) is used while there is no company domain, because it can send from a single verified sender address. [Resend](https://resend.com) is supported for when a domain is verified. Supabase Auth sends password reset email through the same provider's SMTP service.

```dotenv
EMAIL_PROVIDER=brevo                                   # optional: brevo or resend; otherwise chosen by which key is set
BREVO_API_KEY=xkeysib-...                              # Brevo > SMTP & API > API Keys
RESEND_API_KEY=re_...                                  # only when using Resend
EMAIL_FROM=JuanT <sender@example.com>                  # Brevo: a verified sender. Resend: an address on a verified domain
EMAIL_ALLOWED_RECIPIENTS=you@example.com,qa@example.com # optional: only these addresses receive mail
JUANT_APP_URL=http://localhost:3000
```

**Brevo**

1. Under **Senders, Domains & Dedicated IPs > Senders**, add the sender address and confirm the verification email Brevo sends to it.
2. Under **SMTP & API > API Keys**, create an API key. Store it only in `.env.local` and the deployment's environment settings, never in the repository.
3. If Brevo blocks requests from new IP addresses (**Security > Authorised IPs**), allow the development machine's and the deployment's IP addresses, or turn off the IP restriction for API keys.
4. For password reset email, open Supabase **Authentication > Emails > SMTP Settings**, enable custom SMTP and enter host `smtp-relay.brevo.com`, port `587`, the SMTP login and SMTP key from Brevo's **SMTP** tab (not the API key), and the same sender address and name as `EMAIL_FROM`.

Brevo's free plan sends up to 300 emails a day. Email sent from a free mailbox such as Gmail is more likely to land in spam; a verified company domain fixes this.

**Resend**

1. Add the approved sender domain under **Domains**, publish the DNS records it shows and wait until the domain is **Verified**.
2. Create an API key with **Sending access** limited to that domain and set `EMAIL_PROVIDER=resend`.
3. For password reset email, use Supabase custom SMTP with host `smtp.resend.com`, port `465`, username `resend` and the Resend API key as the password.

Set `EMAIL_ALLOWED_RECIPIENTS` in development and staging so test runs only reach authorized test recipients. Leave it unset in production.

When the provider cannot deliver, the action shows why (setup missing, recipient not authorized, sender rejected, or provider unavailable) and the invitation or demo decision is kept so it can be sent again. Rate limits are retried once. Resend also retries provider errors and timeouts once with the same idempotency key; Brevo has no idempotency key, so those are not retried, to avoid duplicates. Server logs record only the provider's error code and message, not recipients or content.

## Current Prototype Limitations

- Authentication is simulated with demo credentials.
- Data is not backed by a production database.
- Most updates use in-memory state or browser local storage.
- Production authorization and permission enforcement are not implemented server-side.
- Payroll, statutory contributions, tax filing, notifications, audit logs, billing, and integrations require production implementation and validation.

## Production Roadmap

1. Add secure authentication and organization isolation.
2. Add a persistent database and server-side authorization.
3. Add audit logs, notifications, file storage, backups, and retention controls.
4. Complete attendance, leave, payroll, performance, and offboarding workflows.
5. Validate Philippine privacy, payroll, tax, and statutory compliance requirements.
6. Add integrations, billing, reporting exports, and multi-country configuration.

## Privacy and Security

JuanT is intended to handle sensitive employee information. A production deployment should include least-privilege access, encryption in transit and at rest, secure authentication, audit logging, retention and deletion policies, backups, breach response procedures, and compliance review under applicable privacy and employment laws.

## License

No license has been declared for this prototype.

### Password recovery

Supabase Auth sends the password reset email, delivered through Brevo SMTP with the JuanT email design. Set it up once per Supabase project:

1. **Authentication > Emails > SMTP Settings**: enable custom SMTP with host `smtp-relay.brevo.com`, port `587`, the SMTP login and SMTP key from Brevo **SMTP & API > SMTP** (not the API key), sender email equal to the `EMAIL_FROM` address (a sender verified in Brevo) and sender name `JuanT`.
2. **Authentication > Emails > Templates > Reset password**: subject `Reset your JuanT password`, and paste the contents of [`docs/j-40-supabase-reset-password.html`](docs/j-40-supabase-reset-password.html) as the message body. The file is generated from `supabasePasswordResetEmail()` in `src/lib/email/templates.ts`; a test fails if the two differ.
3. **Authentication > URL Configuration**: allow every application origin that sends reset links, ending in `/reset-password` (for example `http://localhost:3000/reset-password`, `http://localhost:3100/reset-password` and the deployed `https://…/reset-password`). Set `JUANT_APP_URL` to that origin in each environment.

The template link uses `{{ .RedirectTo }}#token_hash={{ .TokenHash }}`, so it works when opened in another browser or device. Turn off click tracking for transactional email in Brevo so the token fragment reaches the reset page unchanged.

To verify delivery and recovery, request a link for a registered test account and check that it arrives from the Brevo sender with the JuanT design, open it in a different browser profile, set a new password, and sign in. Check that an unregistered address displays the same request confirmation without receiving an email, and that an expired or already-used link cannot reset a password.
