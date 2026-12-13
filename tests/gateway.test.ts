import { afterEach, it, expect, vi } from 'vitest';
import { SignJWT } from 'jose';
import worker from '../worker/index';
import { fixture } from '../src/diagnostics';

const origin = 'https://test.invalid';
const env = {
  ASSETS: { fetch: async () => new Response() },
  APP_ORIGIN: origin,
  GOOGLE_CLIENT_ID: 'test',
  GOOGLE_CLIENT_SECRET: 'test',
  SESSION_SIGNING_KEY: 'a'.repeat(50),
  OWNER_EMAIL: 'owner@example.com',
  GEMINI_API_KEY: 'fixture-only',
  AI_ENABLED: 'true',
  BILLING_VERIFIED_FREE: 'true',
  LIVE_MODEL: 'gemini-4-live',
  TEXT_MODEL: 'gemini-3.5-flash-lite',
};
async function request(path: string, from = origin) {
  const token = await new SignJWT({ email: env.OWNER_EMAIL, sub: '123' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer(origin)
    .setAudience('session:test')
    .setExpirationTime('2m')
    .sign(new TextEncoder().encode(env.SESSION_SIGNING_KEY));
  const i = fixture();
  i.selfNotes = 'private-notes';
  i.snapshot.opportunity.resume = 'private-cv';
  return worker.fetch(
    new Request(origin + path, {
      method: 'POST',
      headers: {
        Origin: from,
        'Content-Type': 'application/json',
        Cookie: '__Host-interview-session=' + token,
      },
      body: JSON.stringify({ interview: i }),
    }),
    env,
  );
}
afterEach(() => vi.unstubAllGlobals());
it('uses SDK to mint one constrained credential without forwarding the CV or notes', async () => {
  const fetcher = vi.fn(async (_url: string, opts: RequestInit) =>
    Response.json({ name: 'auth_tokens/synthetic' }),
  );
  vi.stubGlobal('fetch', fetcher);
  const r = await request('/api/live-token');
  expect(r.status).toBe(200);
  expect(String(fetcher.mock.calls[0][0])).toContain('/v1beta/auth_tokens');
  const payload = JSON.parse(String(fetcher.mock.calls[0][1].body));
  expect(payload.uses).toBe(1);
  expect(payload.bidiGenerateContentSetup.model).toBe('models/gemini-4-live');
  expect(payload.bidiGenerateContentSetup.systemInstruction).toBeTruthy();
  expect(JSON.stringify(payload)).not.toMatch(/private-cv|private-notes/);
  expect(await r.text()).not.toContain(env.GEMINI_API_KEY);
});
it('does not retry SDK 429 or relay provider errors', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        {
          error: {
            message: 'private-detail',
            code: 429,
            status: 'RESOURCE_EXHAUSTED',
          },
        },
        { status: 429 },
      ),
    ),
  );
  const r = await request('/api/live-token');
  expect(r.status).toBe(429);
  expect(fetch).toHaveBeenCalledOnce();
  expect(await r.text()).not.toContain('private-detail');
});
it('rejects foreign origins on every metered or key-backed operation', async () => {
  vi.stubGlobal('fetch', vi.fn());
  for (const path of ['/api/live-token', '/api/assess', '/api/models'])
    expect((await request(path, 'https://other.invalid')).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});
it('disables all key-backed operations including catalog when the operator switch is off', async () => {
  const spy = vi.fn();
  vi.stubGlobal('fetch', spy);
  const original = env.AI_ENABLED;
  try {
    env.AI_ENABLED = 'false';
    for (const endpoint of ['models', 'live-token', 'assess'])
      expect((await request('/api/' + endpoint)).status).toBe(503);
    expect(spy).not.toHaveBeenCalled();
  } finally {
    env.AI_ENABLED = original;
  }
});
