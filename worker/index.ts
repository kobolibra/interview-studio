import { design } from './design';
import { providerInput } from '../src/privacy';
import { GoogleGenAI, Modality } from '@google/genai';
import { authorized, googleAuthRoute, type AuthEnv } from './auth';
export { authorized } from './auth';
import { assessmentPrompt, verifyAssessment } from '../src/assessment';
import { sessionSchema, directorPrompt } from '../src/domain';
interface Env extends AuthEnv {
  ASSETS: { fetch: (r: Request) => Promise<Response> };
  GEMINI_API_KEY?: string;
  AI_ENABLED?: string;
  BILLING_VERIFIED_FREE?: string;
  LIVE_MODEL?: string;
  TEXT_MODEL?: string;
}
const json = (v: unknown, status = 200) =>
  Response.json(v, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
const maxRequestBytes = 512000;
async function readBoundedJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get('Content-Length') || 0) > maxRequestBytes)
    throw new RangeError();
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let result = '';
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxRequestBytes) {
        await reader.cancel();
        throw new RangeError();
      }
      result += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(result + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}
export function freeGate(env: Env) {
  return (
    env.AI_ENABLED === 'true' &&
    env.BILLING_VERIFIED_FREE === 'true' &&
    !!env.GEMINI_API_KEY
  );
}
export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url);
    const authResponse = await googleAuthRoute(req, env);
    if (authResponse) return authResponse;
    const owner = await authorized(req, env);
    if (
      !owner &&
      (url.pathname.startsWith('/api/') ||
        !['GET', 'HEAD'].includes(req.method))
    )
      return json({ error: 'Google sign-in required.' }, 401);
    if (url.pathname === '/api/status')
      return json({
        enabled: freeGate(env) && !!env.LIVE_MODEL,
        secret: !!env.GEMINI_API_KEY,
        switchOn: env.AI_ENABLED === 'true',
        text: freeGate(env) && !!env.TEXT_MODEL,
        textModel: env.TEXT_MODEL || null,
        model: env.LIVE_MODEL || null,
        billing:
          env.BILLING_VERIFIED_FREE === 'true'
            ? 'operator-verified-free'
            : 'unverified',
      });
    if (url.pathname === '/api/models') {
      if (req.method !== 'POST')
        return json({ error: 'Method not allowed' }, 405);
      if (req.headers.get('Origin') !== url.origin)
        return json({ error: 'Origin rejected' }, 403);
      if (!freeGate(env) || !env.GEMINI_API_KEY)
        return json({ error: 'Verify free project and secret first.' }, 503);
      try {
        const r = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
          {
            headers: { 'x-goog-api-key': env.GEMINI_API_KEY },
            redirect: 'error',
            signal: AbortSignal.timeout(8000),
          },
        );
        if (!r.ok)
          return json(
            { error: 'Model listing rejected (' + r.status + '). No retry.' },
            r.status === 429 ? 429 : 502,
          );
        const data = (await r.json()) as {
          models?: { name: string; supportedGenerationMethods?: string[] }[];
          nextPageToken?: string;
        };
        return json({
          partial: !!data.nextPageToken,
          models: (data.models || [])
            .filter((m) => /^models\/gemini-[\w.-]+$/.test(m.name))
            .map((m) => ({
              id: m.name.slice(7),
              methods: m.supportedGenerationMethods || [],
            })),
        });
      } catch {
        return json({ error: 'Model list unavailable.' }, 502);
      }
    }
    if (url.pathname === '/api/design') {
      if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
      if (req.headers.get('Origin') !== url.origin)
        return json({ error: 'Origin rejected' }, 403);
      if (!req.headers.get('Content-Type')?.startsWith('application/json'))
        return json({ error: 'JSON required' }, 415);
      if (!freeGate(env) || !env.TEXT_MODEL || !env.GEMINI_API_KEY)
        return json({ error: 'Free project unavailable' }, 503);
      try {
        return json(
          await design(
            await readBoundedJson(req),
            env.GEMINI_API_KEY,
            env.TEXT_MODEL,
          ),
        );
      } catch (e) {
        if (e instanceof RangeError) return json({ error: 'Too large' }, 413);
        if ((e as { status?: number }).status === 429)
          return json({ error: 'Quota exhausted' }, 429);
        return json(
          { error: 'Design unavailable or source verification failed' },
          502,
        );
      }
    }
    if (url.pathname === '/api/assess') {
      if (req.method !== 'POST')
        return json({ error: 'Method not allowed' }, 405);
      if (req.headers.get('Origin') !== url.origin)
        return json({ error: 'Origin rejected' }, 403);
      if (!freeGate(env) || !env.TEXT_MODEL)
        return json(
          {
            error:
              'Text analysis is locked until free billing and model access are verified.',
          },
          503,
        );
      let stage = 'request';
      try {
        const interview = providerInput(
          sessionSchema.parse(await readBoundedJson(req)),
          'review',
        );
        if (
          !interview.snapshot.opportunity.requirements.length ||
          !interview.turns.some(
            (t) => t.speaker === 'candidate' && t.text.trim(),
          )
        )
          return json(
            { error: 'Confirm a JD requirement and record an answer first.' },
            400,
          );
        if (interview.status !== 'ended')
          return json(
            { error: 'End the simulation before requesting an assessment.' },
            400,
          );
        const ai = new GoogleGenAI({
          apiKey: env.GEMINI_API_KEY,
          httpOptions: { timeout: 45000, retryOptions: { attempts: 1 } },
        });
        const contents = assessmentPrompt(interview);
        stage = 'provider';
        const result = await ai.models.generateContent({
          model: env.TEXT_MODEL,
          contents,
          config: {
            responseMimeType: 'application/json',
            maxOutputTokens: 6000,
          },
        });
        // Report only the failed step. Never echo a provider message or a transcript.
        stage = 'format';
        const output = JSON.parse(result.text || '');
        stage = 'validation';
        return json(verifyAssessment(output, interview));
      } catch (e) {
        if (e instanceof RangeError)
          return json({ error: 'Request too large' }, 413);
        return json(
          {
            error:
              (e as { status?: number }).status === 429
                ? 'Free quota exhausted. No retry or paid fallback.'
                : 'Assessment unavailable or evidence validation failed. No score was saved.',
            stage,
          },
          (e as { status?: number }).status === 429 ? 429 : 502,
        );
      }
    }
    if (url.pathname === '/api/live-token') {
      if (req.method !== 'POST')
        return json({ error: 'Method not allowed' }, 405);
      if (req.headers.get('Origin') !== url.origin)
        return json({ error: 'Origin rejected' }, 403);
      if (!freeGate(env))
        return json(
          {
            error:
              'AI is locked: verify a free-tier project with billing disabled and configure the Worker secret.',
          },
          503,
        );
      if (!req.headers.get('Content-Type')?.startsWith('application/json'))
        return json({ error: 'JSON required' }, 415);
      if (Number(req.headers.get('Content-Length') || 0) > 512000)
        return json({ error: 'Request too large' }, 413);
      try {
        const payload = (await readBoundedJson(req)) as {
          interview?: unknown;
          resumeHandle?: unknown;
        };
        const handle = payload.resumeHandle;
        const interview = providerInput(
          sessionSchema.parse(payload.interview),
          'live',
          !!handle,
        );
        if (
          interview.status === 'ended' ||
          interview.elapsedSeconds >= interview.minutes * 60
        )
          return json({ error: 'Session has ended.' }, 400);
        if (
          handle !== undefined &&
          (typeof handle !== 'string' || handle.length > 4096)
        )
          return json({ error: 'Invalid session handle' }, 400);
        const client = new GoogleGenAI({
          apiKey: env.GEMINI_API_KEY,
          httpOptions: {
            apiVersion: 'v1beta',
            timeout: 10000,
            retryOptions: { attempts: 1 },
          },
        });
        const model = env.LIVE_MODEL;
        if (!model) return json({ error: 'No verified model configured' }, 503);
        const token = await client.authTokens.create({
          config: {
            uses: 1,
            expireTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            newSessionExpireTime: new Date(Date.now() + 60000).toISOString(),
            liveConnectConstraints: {
              model,
              config: {
                responseModalities: [Modality.AUDIO],
                systemInstruction: directorPrompt(interview),
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                contextWindowCompression: { slidingWindow: {} },
                sessionResumption: handle ? { handle } : {},
              },
            },
          },
        });
        if (!token.name?.startsWith('auth_tokens/'))
          return json({ error: 'Invalid provider token' }, 502);
        return json({ token: token.name, model });
      } catch (e) {
        if (e instanceof RangeError)
          return json({ error: 'Request too large' }, 413);
        const status = (e as { status?: number }).status;
        return json(
          {
            error:
              status === 429
                ? 'Free quota exhausted. Session preserved; no automatic retry.'
                : 'Token request failed. Verify the configured model and free-tier access.',
          },
          status === 429 ? 429 : 502,
        );
      }
    }
    if (url.pathname.startsWith('/api/'))
      return json({ error: 'Not found' }, 404);
    const response = await env.ASSETS.fetch(req);
    const headers = new Headers(response.headers);
    headers.set(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' wss://generativelanguage.googleapis.com https://generativelanguage.googleapis.com; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    );
    headers.set('Cache-Control', 'private, no-store');
    headers.set('Permissions-Policy', 'microphone=(self), camera=()');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Content-Type-Options', 'nosniff');
    if (
      owner &&
      req.method === 'GET' &&
      response.status === 200 &&
      headers.get('Content-Type')?.startsWith('text/html')
    ) {
      headers.delete('Content-Length');
      headers.delete('ETag');
      headers.delete('Content-Encoding');
      return new Response(
        (await response.text()).replace('<html ', '<html data-owner="true" '),
        { headers },
      );
    }
    return new Response(response.body, { status: response.status, headers });
  },
};
