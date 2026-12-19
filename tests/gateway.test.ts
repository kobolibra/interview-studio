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
async function request(path: string, from = origin, body?: unknown) {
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
      body: JSON.stringify(body ?? { interview: i }),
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
it('designs an unknown role through the authenticated SDK with approved documents only', async () => {
  const stage = (x: string) => ({
    competency: x,
    jdId: 'J1',
    cvId: 'C1',
    match: 'transferable',
    hypothesis: 'verify',
    question: 'How would you handle ' + x + '?',
    sharedAction: '',
    scenario: 'How would you plan ' + x + '?',
    clarify: x + ' role?',
    challenge: x + ' costs?',
    standard: 'ownership',
  });
  const output = {
    industry: 'Maritime',
    mission: 'light',
    jobFunction: 'navigation',
    trajectory: 'sea',
    stages: [stage('rescue'), stage('maintenance')],
  };
  const fetcher = vi.fn(async (_url: string, opts: RequestInit) =>
    Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(output) }] } }],
    }),
  );
  vi.stubGlobal('fetch', fetcher);
  const input = {
    role: 'Keeper',
    level: 'Manager',
    mode: 'Full Simulation',
    round: 'Case',
    pressure: 'Balanced',
    minutes: 30,
    language: 'English',
    documents: {
      jd: 'Maintain lighthouse',
      resume: 'marine safety',
      letter: '',
      focus: '',
      notes: 'secret-note',
    },
  };
  expect(
    (await request('/api/design', 'https://other.invalid', input)).status,
  ).toBe(403);
  expect(fetcher).not.toHaveBeenCalled();
  const r = await request('/api/design', origin, input);
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({
    ...output,
    stages: output.stages.map(
      ({ jdId, cvId, sharedAction, scenario, ...s }) => ({
        ...s,
        jdQuote: 'Maintain lighthouse',
        cvQuote: 'marine safety',
      }),
    ),
  });
  expect(String(fetcher.mock.calls[0][1].body)).toContain('marine safety');
  expect(String(fetcher.mock.calls[0][1].body)).not.toContain('secret-note');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it.each([
  ['malformed response', 'malformed', 502],
  ['provider failure', 'provider', 502],
  ['empty array', 'empty', 502],
  ['wrong quote', 'wrong', 502],
  ['valid but unscored', 'none', 200],
  ['matching quote', 'ok', 200],
] as const)('assessment route with synthetic provider: %s', async (_, scenario, expected) => {
  const i = fixture();
  i.status = 'ended';
  i.turns = [{ id: 'a1', speaker: 'candidate', text: 'I mapped exceptions.', at: Date.now() }];
  const none = scenario === 'none';
  const output = {
    version: 'bars-1.0', summary: 'Synthetic only',
    items: scenario === 'empty' ? [] : [{
      competency: 'Controls', dimension: 'content',
      status: none ? 'insufficient-evidence' : 'assessed',
      score: none ? null : 3, requirementId: none ? null : 'r1',
      rationale: 'Synthetic', nextPractice: 'Explain the check.',
      evidence: none ? [] : [{ turnId: 'a1', quote: scenario === 'wrong' ? 'Unsupported' : 'I mapped exceptions.' }],
    }],
  };
  const provider = vi.fn(async () => {
    if (scenario === 'provider') return new Response('private fixture', { status: 503 });
    const text = scenario === 'malformed' ? 'private fixture' : JSON.stringify(output);
    return Response.json({candidates: [{ content: { parts: [{ text }] } }]});
  });
  vi.stubGlobal('fetch', provider);
  const response = await request('/api/assess', origin, i);
  expect(provider).toHaveBeenCalledTimes(1);
  expect(response.status).toBe(expected);
  const result = await response.json();
  if (expected === 200) expect(result).toEqual(output);
  else {
    expect(result).not.toHaveProperty('items');
    expect(result).toHaveProperty('stage', scenario === 'provider' ? 'provider' :
      scenario === 'malformed' ? 'format' : 'validation');
    expect(JSON.stringify(result)).not.toMatch(/private fixture|I mapped exceptions/);
  }
});
