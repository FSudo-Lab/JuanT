# J-24 QA Guide

Verify that a System Admin can invite an HR Admin, the invitee can create a company workspace through New Org, and the new HR Admin can sign in to that workspace.

## Setup

- Use a QA deployment with the J-24 files. For a new installation, apply the [J-24 SQL migration](./j-24-hr-admin-onboarding.sql). If the original J-24 migration is already installed, apply the [registration trigger fix](./j-24-fix-registration-trigger.sql) to that Supabase project. An unused, unexpired invitation works after the fix.
- Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` for the same Supabase project.
- Have an active System Admin, a regular Employee or HR account, and three fresh email addresses with inbox access. Use a separate address for successful registration, the expiry test, and the duplicate-submission test.
- Prepare a valid PNG or JPEG under 512 KB, an image over 512 KB, and a file of an unsupported type such as SVG.

### Configure Gmail for invitations

1. Sign in to the Gmail account that the team will use as the invitation sender.
2. Enable **2-Step Verification** in the Google Account's Security settings. Open [Google App Passwords](https://myaccount.google.com/apppasswords), create a password named **JuanT Invitations**, and copy it. If App Passwords is unavailable on a managed account, check with the Google Workspace administrator. [Google App Passwords guide](https://support.google.com/accounts/answer/185833)
3. Add these settings to `.env.local` for local testing. Replace the sample email and app password with the sender account's details.

   ```dotenv
   GMAIL_SMTP_USER=your-team-gmail-address@gmail.com
   GMAIL_SMTP_APP_PASSWORD=your-google-app-password
   JUANT_APP_URL=http://localhost:3000
   ```

4. Restart the dev server. Open local invitation links on the same computer while the server is running. For client invitations and testing from another device, set these variables in the deployment's environment settings, set `JUANT_APP_URL` to the deployed HTTPS origin, and redeploy before issuing the invitations. Keep the App Password in the server environment.

If JuanT reports that Gmail rejected the login, check the sender email and App Password. If it cannot confirm the send, check the Gmail sender's Sent folder and whether the app server can connect to `smtp.gmail.com:465`.

## 1. Send an invitation and register

1. Sign in as the System Admin and go to **User access** at `/account/system-admin/users`.
2. Enter the first fresh test email and select **Send invitation**. Confirm that the page reports that the invitation was sent and that the email arrives in the recipient's inbox.
3. Open the email link in a private window. Confirm that it opens **New account** at `/new-org` and displays the invited email.
4. Enter a unique test company name, a hotline such as `+63 2 8123 4567`, and a company address. Upload the valid logo. Enter a password that meets the QA project's password policy and enter it again in **Confirm password**.
5. Select **Create account**. Confirm that the page shows **Your HR account is ready** and provides a **Sign in** link.
6. Sign in with the invited email and new password. Confirm that the app opens the new company's HR dashboard at `/account/workspaces/<organization-id>/hr`.
7. Reopen the original email link. Confirm that it shows **This invitation has already been used** and offers **Sign in**.

## 2. Check access and validation

Run the form validation cases on the same invitation before selecting **Create account** in step 5 of the registration test. Correct the field after each case and confirm that the same link remains usable.

| Test | Steps | Expected result |
| --- | --- | --- |
| Access control | Visit `/account/system-admin/users` while signed out, then while signed in as a regular Employee or HR account. | Signed-out users go to Sign in. Users without the System Admin assignment see a 404. |
| Existing account | Invite an email that already has a JuanT account. | User access displays an existing-account message. |
| Missing link | Visit `/new-org` directly. | The page reports a missing or invalid invitation and hides the registration form. |
| Invalid link | In a copy of an invitation URL, change one character in the value after `#token=` and open it. | The page reports an invalid invitation and hides the form. |
| Expired link | Send a separate invite, expire it using the QA SQL below, and open the email link. | The page reports that the invitation expired and hides the form. |
| Required fields | Leave the company name, address, hotline, logo, or password blank. Submit once per field. | The form blocks submission and identifies the required field. |
| Hotline | Enter letters or fewer than seven digits. | The form reports an invalid hotline. |
| Password | Try a password under eight characters, then enter two different passwords that meet the length requirement. | The form blocks the short password and reports the mismatch. |
| Logo | Try an SVG, an oversized PNG or JPEG, and a text file renamed to `.png`. | Unsupported and oversized files are rejected. A renamed file with invalid image bytes is rejected on submission. |
| Duplicate submission | Open the same fresh invitation in two private windows. Complete both forms and submit them close together. | The database contains one account and one HR membership for that email. The losing submission reports that the invitation has already been used or the account already exists. |

## 3. Check the layout

- Open a valid invitation at roughly **390 px** wide. Confirm the logo upload, fields, and submit button fit in a single column without horizontal scrolling. Check that messages are visible and labels remain readable.
- Repeat at **1440 px**. Confirm the logo panel sits beside the form and the fields fit their columns.
- Use Tab and Shift+Tab to reach the logo picker, every field, and **Create account**. Confirm focus is visible. Try the successful registration and Sign in link on at least one viewport.

## 4. Verify the saved records

Use the Supabase SQL editor in QA. Replace the sample value with the email used for successful registration. Expect one row with the submitted values, a nonzero logo size, an `Active` membership with role `HR`, and a redemption timestamp.

```sql
select
  u.email,
  o.id as organization_id,
  o.name as company_name,
  d.hotline,
  d.address,
  d.logo_type,
  octet_length(d.logo) as logo_bytes,
  m.workspace_role,
  m.state,
  i.redeemed_at
from public.hr_admin_invitations as i
join auth.users as u on u.id = i.redeemed_by
join public.organization_memberships as m on m.user_id = u.id
join public.organizations as o on o.id = m.organization_id
join public.organization_onboarding_details as d on d.organization_id = o.id
where u.email = lower('replace-with-registration-test-email');
```

Use the separate expiry-test email for the following update. It targets the newest unused invitation for that recipient. After the update returns one row, open that invitation from the inbox.

```sql
with latest_invite as (
  select token_hash
  from public.hr_admin_invitations
  where email = lower('replace-with-expiry-test-email')
    and redeemed_at is null
  order by created_at desc
  limit 1
)
update public.hr_admin_invitations as i
set expires_at = now() - interval '1 minute'
from latest_invite
where i.token_hash = latest_invite.token_hash
returning i.email, i.expires_at;
```

Record the QA URL, browser and viewport, Pass or Fail per case, and the company organization ID from the success test. Mask invitation tokens and passwords in any screenshots or notes.
