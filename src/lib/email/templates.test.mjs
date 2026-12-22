import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Compile the real layout and templates into a temporary folder so templates can import layout.
const dir = mkdtempSync(join(tmpdir(), 'juant-email-'))
const compile = (name) => ts.transpileModule(readFileSync(new URL('./' + name, import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
writeFileSync(join(dir, 'layout.mjs'), compile('layout.ts'))
writeFileSync(join(dir, 'templates.mjs'), compile('templates.ts').replace("from './layout'", "from './layout.mjs'"))
const layout = await import(pathToFileURL(join(dir, 'layout.mjs')).href)
const templates = await import(pathToFileURL(join(dir, 'templates.mjs')).href)

const link = 'https://app.juant.test/employee-signup#token=abc123'
const schedule = 'Mon, Dec 28, 2026, 10:30 AM to 11:30 AM (Philippine time, UTC+8)'

test('every email has a subject, a branded HTML body and a plain text body with the link', () => {
  const emails = [
    templates.employeeInvitationEmail({ email: 'worker@example.com', link }),
    templates.hrAdminInvitationEmail({ email: 'owner@example.com', link }),
    templates.demoResultEmail({ approved: true, fullName: 'Maria', companyName: 'Acme', schedule, meetingLink: 'https://meet.example.com/x' }),
    templates.demoResultEmail({ approved: false, fullName: 'Maria', companyName: 'Acme', schedule, reason: 'Fully booked', bookingLink: 'https://app.juant.test/demo-booking' }),
  ]
  for (const email of emails) {
    assert.ok(email.subject.length > 0)
    assert.match(email.html, /^<!DOCTYPE html>/)
    assert.match(email.html, /JUANT/)
    assert.match(email.text, /https:\/\//)
    assert.doesNotMatch(email.text, /<[a-z]/i)
  }
  assert.ok(emails[0].html.includes('href="' + link + '"'))
  assert.ok(emails[0].text.includes(link))
})

test('values from users and the database are escaped in HTML', () => {
  const email = templates.demoResultEmail({
    approved: false, fullName: '<script>alert(1)</script>', companyName: 'A & "B" <Inc>', schedule,
    reason: "It's <b>booked</b>", bookingLink: null,
  })
  assert.doesNotMatch(email.html, /<script>|<b>booked/)
  assert.ok(email.html.includes('&lt;script&gt;'))
  assert.ok(email.html.includes('A &amp; &quot;B&quot; &lt;Inc&gt;'))
  assert.ok(email.text.includes('A & "B" <Inc>'), 'text version keeps the original characters')
})

test('only http(s) links become buttons', () => {
  assert.equal(layout.safeHref('javascript:alert(1)'), null)
  assert.equal(layout.safeHref('not a url'), null)
  assert.equal(layout.safeHref(undefined), null)
  assert.equal(layout.safeHref('https://meet.example.com/x'), 'https://meet.example.com/x')

  const email = templates.demoResultEmail({ approved: true, fullName: 'Maria', companyName: 'Acme', schedule, meetingLink: 'javascript:alert(1)' })
  assert.doesNotMatch(email.html, /javascript:/)
  assert.doesNotMatch(email.html, /Join the meeting/)
})

test('the Supabase reset template keeps the token_hash link and matches the docs copy', () => {
  const email = templates.supabasePasswordResetEmail()
  const link = '{{ .RedirectTo }}#token_hash={{ .TokenHash }}'
  assert.equal(email.subject, 'Reset your JuanT password')
  assert.ok(email.html.includes('href="' + link + '"'), 'button and fallback link use the Supabase variables')
  assert.equal(email.html.split(link).length - 1, 3, 'button href, fallback href and fallback text')
  assert.doesNotMatch(email.html, /supabase-template\.invalid/)
  assert.ok(email.text.includes(link))
  const docs = readFileSync(new URL('../../../docs/j-40-supabase-reset-password.html', import.meta.url), 'utf8')
  assert.equal(docs.trimEnd(), email.html.trimEnd(), 'regenerate docs/j-40-supabase-reset-password.html after changing the template')
})

test('a declined demo without a booking link has no button', () => {
  const email = templates.demoResultEmail({ approved: false, fullName: 'Maria', companyName: 'Acme', schedule, reason: 'Booked', bookingLink: null })
  assert.doesNotMatch(email.html, /Book another time/)
  assert.match(email.html, /Fully booked|Booked/)
})

test('notificationEmail renders subject, message, optional link, and escapes HTML', () => {
  const withLink = templates.notificationEmail({
    title: 'Leave request approved',
    message: 'HR approved your <Vacation> & sick leave.',
    link: 'https://app.juant.test/account/workspaces/1/employee/leave',
  })
  assert.equal(withLink.subject, 'Leave request approved')
  assert.ok(withLink.html.includes('href="https://app.juant.test/account/workspaces/1/employee/leave"'))
  assert.ok(withLink.html.includes('&lt;Vacation&gt; &amp; sick leave.'))
  assert.ok(withLink.text.includes('https://app.juant.test/account/workspaces/1/employee/leave'))

  const withoutLink = templates.notificationEmail({
    title: 'Policy update',
    message: 'Review the updated policy.',
    link: null,
  })
  assert.doesNotMatch(withoutLink.html, /Open in JuanT/)
})
