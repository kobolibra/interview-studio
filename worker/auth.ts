import { createRemoteJWKSet, jwtVerify, SignJWT, base64url, type JWTPayload } from 'jose';

export interface AuthEnv {
  APP_ORIGIN?: string;
  OWNER_EMAIL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SIGNING_KEY?: string;
}

const googleIssuer = 'https://accounts.google.com';
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const sessionCookie = '__Host-interview-session';
const flowCookie = '__Host-interview-google';
const sessionLifetime = 8 * 60 * 60;
const flowLifetime = 600;
const encoder = new TextEncoder();

function config(env: AuthEnv) {
  const { APP_ORIGIN: origin, GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: secret,
    SESSION_SIGNING_KEY: key, OWNER_EMAIL: owner } = env;
  if (!origin || !clientId || !secret || !key || key.length < 43 || !owner) return;
  const parsed = URL.parse(origin);
  if (!parsed || parsed.protocol !== 'https:' || parsed.origin !== origin) return;
  return { origin, clientId, secret, owner: owner.trim().toLowerCase(),
    signingKey: encoder.encode(key), redirectUri: origin + '/auth/google/callback' };
}
type AuthConfig = NonNullable<ReturnType<typeof config>>;

function readCookie(request: Request, name: string) {
  return request.headers.get('Cookie')?.split(';').map(x => x.trim())
    .find(x => x.startsWith(name + '='))?.slice(name.length + 1);
}

function cookie(name: string, value: string, age: number) {
  return `${name}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
}

function random() { return base64url.encode(crypto.getRandomValues(new Uint8Array(32))); }

function signed(payload: JWTPayload, auth: AuthConfig, purpose: string, lifetime: number) {
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt()
    .setIssuer(auth.origin).setAudience(purpose + ':' + auth.clientId)
    .setExpirationTime(Math.floor(Date.now() / 1000) + lifetime).sign(auth.signingKey);
}
async function verify(token: string, auth: AuthConfig, purpose: string) {
  return (await jwtVerify(token, auth.signingKey, {
    algorithms: ['HS256'], issuer: auth.origin, audience: purpose + ':' + auth.clientId,
    requiredClaims: ['iat', 'exp'],
  })).payload;
}

const privateHeaders = {
  'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
};
function redirect(location: string | URL, cookies: string[] = []) {
  const headers = new Headers({ ...privateHeaders, Location: String(location) });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
}
const failures = {
  cancelled: 'Google sign-in was cancelled. Please start again.',
  flow_missing: 'The sign-in cookie is missing. Start again in the same browser and allow cookies for this site.',
  flow_expired: 'The sign-in session expired or was replaced. Please start again using one tab.',
  state_mismatch: 'The sign-in session does not match. Please start again using one tab.',
  client_rejected: 'Google rejected the application credentials. The site administrator must check the OAuth client secret.',
  code_rejected: 'Google rejected the authorization code. Please start a fresh sign-in.',
  google_unavailable: 'The Google token service could not complete sign-in. Please try again shortly.',
  identity_invalid: 'The Google identity token could not be verified. Please report this error to the site administrator.',
  account_denied: 'This Google account is not authorized for this private workspace.',
  session_failed: 'The site could not create your session. Please report this error to the site administrator.',
  unknown: 'Sign-in could not be completed. Please start again and report the error code if it persists.',
} as const;
type Failure = keyof typeof failures;
function signInPage(ready: boolean, failure?: string | null) {
  const reason: Failure | undefined = failure ? (Object.hasOwn(failures, failure) ? failure as Failure : 'unknown') : undefined;
  const message = !ready ? 'Private sign-in is being set up.'
    : reason ? `${failures[reason]} Error: ${reason}.`
    : 'Sign in with the Google account authorized for this workspace.';
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Interview · Private workspace</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f7f2;color:#203f34;font:16px system-ui}main{width:min(30rem,85vw);padding:2rem}p{line-height:1.6}a{display:inline-block;margin:1rem 0;padding:.8rem 1rem;background:#234f45;color:#fff;border-radius:7px}a:focus-visible{outline:3px solid #234f45;outline-offset:5px}small{letter-spacing:.12em}</style><main><small>NEXT JOURNEY</small><h1>Interview</h1><p>${message}</p>${ready ? '<a href="/auth/google">Continue with Google</a>' : ''}</main></html>`, {
    status: ready ? 200 : 503,
    headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'" },
  });
}

export async function authorized(request: Request, env: AuthEnv) {
  const auth = config(env);
  const token = readCookie(request, sessionCookie);
  if (!auth || !token || new URL(request.url).origin !== auth.origin) return false;
  try {
    const payload = await verify(token, auth, 'session');
    return payload.email === auth.owner && typeof payload.sub === 'string' && !!payload.sub;
  } catch { return false; }
}

export async function googleAuthRoute(request: Request, env: AuthEnv): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/auth/')) return;
  const auth = config(env);
  if (!auth || url.origin !== auth.origin) return signInPage(false);
  if (url.pathname === '/auth/logout' && request.method === 'POST') {
    if (request.headers.get('Origin') !== auth.origin) return new Response(null, {status: 403});
    return redirect('/auth/sign-in', [cookie(sessionCookie, '', 0), cookie(flowCookie, '', 0)]);
  }
  if (request.method !== 'GET') return new Response(null, {status: 405, headers: privateHeaders});
  if (url.pathname === '/auth/sign-in') return signInPage(true, url.searchParams.get('failed'));
  if (url.pathname === '/auth/google') {
    const state = random(), nonce = random(), verifier = random();
    const challenge = base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))));
    const flow = await signed({ state, nonce, verifier }, auth, 'google-flow', flowLifetime);
    const destination = new URL(googleIssuer + '/o/oauth2/v2/auth');
    destination.search = new URLSearchParams({
      client_id: auth.clientId, redirect_uri: auth.redirectUri, response_type: 'code',
      scope: 'openid email', state, nonce, code_challenge: challenge, code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    return redirect(destination, [cookie(flowCookie, flow, flowLifetime)]);
  }
  if (url.pathname !== '/auth/google/callback') return new Response(null, {status: 404, headers: privateHeaders});
  const clearFlow = cookie(flowCookie, '', 0);
  let failure: Failure = 'flow_expired';
  try {
    const token = readCookie(request, flowCookie);
    const code = url.searchParams.get('code');
    if (url.searchParams.has('error')) { failure = 'cancelled'; throw new Error(); }
    if (!token || !code) { failure = 'flow_missing'; throw new Error(); }
    const flow = await verify(token, auth, 'google-flow');
    failure = 'state_mismatch';
    if (flow.state !== url.searchParams.get('state') || typeof flow.verifier !== 'string' ||
        typeof flow.nonce !== 'string') throw new Error('Invalid authorization');
    failure = 'google_unavailable';
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ code, client_id: auth.clientId, client_secret: auth.secret,
        redirect_uri: auth.redirectUri, grant_type: 'authorization_code', code_verifier: flow.verifier }),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (result.error === 'invalid_client' || result.error === 'unauthorized_client') failure = 'client_rejected';
      else if (result.error === 'invalid_grant') failure = 'code_rejected';
      throw new Error('Google rejected authorization');
    }
    failure = 'identity_invalid';
    const { id_token } = await response.json() as { id_token?: string };
    if (typeof id_token !== 'string') throw new Error('Missing Google identity');
    const { payload } = await jwtVerify(id_token, googleKeys, {
      issuer: [googleIssuer, 'accounts.google.com'], audience: auth.clientId, algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'sub', 'nonce'],
    });
    if (payload.nonce !== flow.nonce || payload.email_verified !== true ||
        typeof payload.email !== 'string' ||
        (payload.azp !== undefined && payload.azp !== auth.clientId) ||
        (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== auth.clientId) ||
        !payload.sub) throw new Error('Unauthorized Google identity');
    failure = 'account_denied';
    if (payload.email.toLowerCase() !== auth.owner) throw new Error('Unauthorized Google identity');
    failure = 'session_failed';
    const session = await signed({ sub: payload.sub, email: auth.owner }, auth, 'session', sessionLifetime);
    return redirect('/', [clearFlow, cookie(sessionCookie, session, sessionLifetime)]);
  } catch {
    return redirect('/auth/sign-in?failed=' + failure, [clearFlow]);
  }
}
