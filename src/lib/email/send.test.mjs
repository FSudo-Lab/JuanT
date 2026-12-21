import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// Compile the real module with only `server-only` removed. fetch is replaced per test,
// so no provider account or network access is needed.
const source = readFileSync(new URL('./send.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/import 'server-only';/, '')
const email = await import('data:text/javascript,' + encodeURIComponent(compiled))

const realFetch = globalThis.fetch
const realSetTimeout = globalThis.setTimeout
const envKeys = ['EMAIL_PROVIDER', 'BREVO_API_KEY', 'RESEND_API_KEY', 'EMAIL_FROM', 'EMAIL_ALLOWED_RECIPIENTS']
const brevo = { BREVO_API_KEY: 'xkeysib-test', EMAIL_FROM: 'JuanT <team@example.com>' }
const resend = { RESEND_API_KEY: 're_test_key', EMAIL_FROM: 'JuanT <no-reply@mail.juant.test>' }

function setup(env, responses = []) {
  for (const key of envKeys) delete process.env[key]
  Object.assign(process.env, env)
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) })
    const next = responses.shift()
    if (next instanceof Error) throw next
    const isBrevo = url.includes('brevo')
    const { status = isBrevo ? 201 : 200, body = isBrevo ? { messageId: '<msg-1@brevo>' } : { id: 'email_1' }, headers = {} } = next ?? {}
    return new Response(JSON.stringify(body), { status, headers })
  }
  globalThis.setTimeout = (fn) => realSetTimeout(fn, 0)
  return calls
}

test.afterEach(() => {
  globalThis.fetch = realFetch
  globalThis.setTimeout = realSetTimeout
  for (const key of envKeys) delete process.env[key]
})

const message = { to: 'person@example.com', subject: 'Hello', text: 'Body' }
const quietly = async (fn) => {
  const original = console.error
  console.error = () => {}
  try { await fn() } finally { console.error = original }
}

test('sends through Brevo with the configured sender', async () => {
  const calls = setup(brevo)
  assert.deepEqual(await email.sendEmail(message), { status: 'sent', id: '<msg-1@brevo>' })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email')
  assert.equal(calls[0].init.headers['api-key'], 'xkeysib-test')
  assert.deepEqual(calls[0].body, {
    sender: { name: 'JuanT', email: 'team@example.com' }, to: [{ email: 'person@example.com' }], subject: 'Hello', textContent: 'Body',
  })
})

test('sends through Resend with an idempotency key', async () => {
  const calls = setup(resend)
  assert.deepEqual(await email.sendEmail({ ...message, idempotencyKey: 'demo-result/1' }), { status: 'sent', id: 'email_1' })
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.equal(calls[0].init.headers.Authorization, 'Bearer re_test_key')
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'demo-result/1')
  assert.deepEqual(calls[0].body, { from: 'JuanT <no-reply@mail.juant.test>', to: ['person@example.com'], subject: 'Hello', text: 'Body' })
})

test('sends the HTML version alongside the text version when given', async () => {
  let calls = setup(brevo)
  await email.sendEmail({ ...message, html: '<p>Body</p>' })
  assert.equal(calls[0].body.htmlContent, '<p>Body</p>')
  assert.equal(calls[0].body.textContent, 'Body')
  calls = setup(resend)
  await email.sendEmail({ ...message, html: '<p>Body</p>' })
  assert.equal(calls[0].body.html, '<p>Body</p>')
  assert.equal(calls[0].body.text, 'Body')
})

test('picks the provider from EMAIL_PROVIDER, otherwise from the key that is set', async () => {
  let calls = setup({ ...brevo, ...resend, EMAIL_FROM: 'team@example.com' })
  await email.sendEmail(message)
  assert.match(calls[0].url, /brevo/)
  calls = setup({ ...brevo, ...resend, EMAIL_PROVIDER: 'Resend' })
  await email.sendEmail(message)
  assert.match(calls[0].url, /resend/)
  assert.equal(calls[0].body.from, 'JuanT <no-reply@mail.juant.test>')
})

test('reports missing or malformed configuration without sending', async () => {
  const broken = [
    {}, { EMAIL_FROM: 'team@example.com' }, { ...brevo, BREVO_API_KEY: 're_wrong_prefix' }, { ...resend, RESEND_API_KEY: 'xkeysib-wrong' },
    { ...brevo, EMAIL_FROM: '' }, { ...brevo, EMAIL_FROM: 'JuanT <not an email>' }, { ...brevo, EMAIL_PROVIDER: 'gmail' },
    { ...brevo, EMAIL_PROVIDER: 'resend' },
  ]
  for (const env of broken) {
    const calls = setup(env)
    assert.equal(email.isEmailConfigured(), false, JSON.stringify(env))
    assert.deepEqual(await email.sendEmail(message), { status: 'unconfigured' })
    assert.equal(calls.length, 0)
  }
})

test('rejects invalid recipients before sending', async () => {
  const calls = setup(brevo)
  for (const to of ['', 'no-at-sign', 'a@b', 'x@example.com\r\nBcc: y@example.com']) {
    assert.deepEqual(await email.sendEmail({ ...message, to }), { status: 'invalid_recipient' })
  }
  assert.equal(calls.length, 0)
})

test('only sends to authorized test recipients when an allowlist is set', async () => {
  const calls = setup({ ...brevo, EMAIL_ALLOWED_RECIPIENTS: 'Tester@Example.com, qa@example.com' })
  assert.deepEqual(await email.sendEmail(message), { status: 'blocked_recipient' })
  assert.equal(calls.length, 0)
  assert.equal((await email.sendEmail({ ...message, to: 'tester@example.com' })).status, 'sent')
})

test('Brevo retries only rate limits, so an email is never sent twice', async () => {
  let calls = setup(brevo, [{ status: 429, body: { code: 'too_many_requests' }, headers: { 'retry-after': '1' } }, {}])
  assert.equal((await email.sendEmail(message)).status, 'sent')
  assert.equal(calls.length, 2)
  await quietly(async () => {
    calls = setup(brevo, [{ status: 500 }])
    assert.deepEqual(await email.sendEmail(message), { status: 'failed' })
    assert.equal(calls.length, 1)
    calls = setup(brevo, [new TypeError('fetch failed')])
    assert.deepEqual(await email.sendEmail(message), { status: 'failed' })
    assert.equal(calls.length, 1)
  })
})

test('Resend retries rate limits, provider errors and timeouts with the same key', async () => {
  for (const first of [{ status: 429 }, { status: 500 }, new TypeError('fetch failed')]) {
    const calls = setup(resend, [first, {}])
    assert.equal((await email.sendEmail(message)).status, 'sent')
    assert.equal(calls.length, 2)
    assert.equal(calls[0].init.headers['Idempotency-Key'], calls[1].init.headers['Idempotency-Key'])
  }
})

test('maps provider failures to rejected or failed', async () => {
  await quietly(async () => {
    for (const env of [brevo, resend]) {
      for (const status of [400, 401, 402, 403, 422]) {
        setup(env, [{ status, body: { code: 'unauthorized', message: 'Key not found or sender not valid' } }])
        assert.deepEqual(await email.sendEmail(message), { status: 'rejected' }, status + ' ' + env.EMAIL_FROM)
      }
      setup(env, [{ status: 429 }, { status: 429 }])
      assert.deepEqual(await email.sendEmail(message), { status: 'failed' })
      setup(env, [{ body: {} }])
      assert.deepEqual(await email.sendEmail(message), { status: 'failed' })
    }
    setup(resend, [{ status: 503 }, { status: 503 }])
    assert.deepEqual(await email.sendEmail(message), { status: 'failed' })
  })
})

test('failure descriptions name no specific provider', () => {
  for (const status of ['unconfigured', 'invalid_recipient', 'blocked_recipient', 'rejected', 'failed']) {
    const text = email.describeEmailFailure(status)
    assert.ok(text.length > 0)
    assert.doesNotMatch(text, /gmail|smtp|brevo|resend/i)
  }
})
