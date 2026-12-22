import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

function loadTs(relativePath, transforms = []) {
  let code = ts.transpileModule(readFileSync(new URL(relativePath, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText.replace(/import 'server-only';/, '')
  for (const [pattern, replacement] of transforms) {
    code = code.replace(pattern, replacement)
  }
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
}

const turnstile = await loadTs('./turnstile.ts')
const clientIp = await loadTs('./client-ip.ts', [
  [/import \{ headers \} from 'next\/headers';/, 'const headers = async () => new Headers();'],
])
const rateLimit = await loadTs('./rate-limit.ts', [
  [
    /import \{ createAdminClient \} from '@\/lib\/supabase\/admin';/,
    'const createAdminClient = () => { throw new Error("fallback to memory"); };',
  ],
])

test('verifyTurnstileToken fails closed when secret is missing or token is empty', async () => {
  const previous = process.env.TURNSTILE_SECRET_KEY
  try {
    delete process.env.TURNSTILE_SECRET_KEY
    const unconfigured = await turnstile.verifyTurnstileToken('some-token', '203.0.113.10')
    assert.equal(unconfigured.ok, false)
    assert.equal(unconfigured.reason, 'unconfigured')

    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    let called = false
    const missing = await turnstile.verifyTurnstileToken('', '203.0.113.10', async () => {
      called = true
      return new Response('{}')
    })
    assert.equal(missing.ok, false)
    assert.equal(missing.reason, 'missing')
    assert.equal(called, false)
  } finally {
    if (previous === undefined) delete process.env.TURNSTILE_SECRET_KEY
    else process.env.TURNSTILE_SECRET_KEY = previous
  }
})

test('verifyTurnstileToken validates against Cloudflare siteverify and handles invalid/error responses', async () => {
  const previous = process.env.TURNSTILE_SECRET_KEY
  process.env.TURNSTILE_SECRET_KEY = 'secret-key-123'
  try {
    let sentBody = ''
    const valid = await turnstile.verifyTurnstileToken('valid-token', '203.0.113.42', async (_url, init) => {
      sentBody = String(init?.body ?? '')
      return Response.json({ success: true })
    })
    assert.deepEqual(valid, { ok: true })
    assert.match(sentBody, /secret=secret-key-123/)
    assert.match(sentBody, /response=valid-token/)
    assert.match(sentBody, /remoteip=203\.0\.113\.42/)

    const invalid = await turnstile.verifyTurnstileToken('bad-token', '203.0.113.42', async () =>
      Response.json({ success: false, 'error-codes': ['invalid-input-response'] }),
    )
    assert.equal(invalid.ok, false)
    assert.equal(invalid.reason, 'invalid')

    const unavailable = await turnstile.verifyTurnstileToken('token', '203.0.113.42', async () =>
      new Response('error', { status: 500 }),
    )
    assert.equal(unavailable.ok, false)
    assert.equal(unavailable.reason, 'unavailable')
  } finally {
    if (previous === undefined) delete process.env.TURNSTILE_SECRET_KEY
    else process.env.TURNSTILE_SECRET_KEY = previous
  }
})

test('hashRateLimitKey produces normalized SHA-256 hex without storing plaintext', () => {
  const a = rateLimit.hashRateLimitKey('demo_booking', 'email', '  User@Example.com ')
  const b = rateLimit.hashRateLimitKey('demo_booking', 'email', 'user@example.com')
  assert.equal(a, b)
  assert.match(a, /^[0-9a-f]{64}$/)
  assert.ok(!a.includes('example.com'))
})

test('enforcePublicFormRateLimit blocks repeated email and IP attempts with a clear message', async () => {
  rateLimit.__resetMemoryRateLimitsForTests()

  // Same email from different IPs: 3 allowed, 4th blocked
  for (let i = 1; i <= 3; i += 1) {
    const res = await rateLimit.enforcePublicFormRateLimit('demo_booking', {
      ip: `198.51.100.${i}`,
      email: 'lead@company.ph',
    })
    assert.equal(res.allowed, true)
  }
  const emailBlocked = await rateLimit.enforcePublicFormRateLimit('demo_booking', {
    ip: '198.51.100.99',
    email: 'LEAD@company.ph',
  })
  assert.equal(emailBlocked.allowed, false)
  assert.match(emailBlocked.message, /Too many attempts\. Wait \d+ minutes? and try again\./)

  // Same IP with different emails: 5 allowed, 6th blocked
  rateLimit.__resetMemoryRateLimitsForTests()
  for (let i = 1; i <= 5; i += 1) {
    const res = await rateLimit.enforcePublicFormRateLimit('forgot_password', {
      ip: '203.0.113.5',
      email: `user${i}@company.ph`,
    })
    assert.equal(res.allowed, true)
  }
  const ipBlocked = await rateLimit.enforcePublicFormRateLimit('forgot_password', {
    ip: '203.0.113.5',
    email: 'user6@company.ph',
  })
  assert.equal(ipBlocked.allowed, false)
  assert.match(ipBlocked.message, /Too many attempts/)
})

test('failed sign-in rate limiter blocks after 5 failed attempts and clears on success', async () => {
  rateLimit.__resetMemoryRateLimitsForTests()
  const ip = '203.0.113.88'
  const email = 'employee@company.ph'

  assert.equal((await rateLimit.checkSignInRateLimit({ ip, email })).allowed, true)

  for (let i = 1; i <= 5; i += 1) {
    const recorded = await rateLimit.recordFailedSignIn({ ip, email })
    assert.equal(recorded.allowed, true)
  }

  const blocked = await rateLimit.checkSignInRateLimit({ ip, email })
  assert.equal(blocked.allowed, false)
  assert.match(blocked.message, /Too many failed sign-in attempts/)

  await rateLimit.clearSignInEmailRateLimit(email)
  assert.equal((await rateLimit.checkSignInRateLimit({ ip, email })).allowed, true)
})

test('resolveClientIpFromHeaders prefers proxy headers and falls back to 127.0.0.1 on localhost', () => {
  assert.equal(
    clientIp.resolveClientIpFromHeaders(new Headers({ 'cf-connecting-ip': '203.0.113.10', host: 'localhost:3000' })),
    '203.0.113.10',
  )
  assert.equal(
    clientIp.resolveClientIpFromHeaders(new Headers({ 'x-forwarded-for': '198.51.100.7, 10.0.0.1', host: 'juant.ph' })),
    '198.51.100.7',
  )
  assert.equal(
    clientIp.resolveClientIpFromHeaders(new Headers({ host: 'localhost:3000' })),
    '127.0.0.1',
  )
  assert.equal(
    clientIp.resolveClientIpFromHeaders(new Headers({ host: 'juant.ph' })),
    'unknown',
  )
})
