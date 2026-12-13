import {afterEach, expect, it, vi} from 'vitest';
import {exportJWK, generateKeyPair, SignJWT} from 'jose';
import worker from '../worker/index';

const origin = 'https://studio.example.com';
const owner = 'owner@gmail.com';
const env = {
 APP_ORIGIN: origin, OWNER_EMAIL: owner, GOOGLE_CLIENT_ID: 'example.apps.googleusercontent.com',
 GOOGLE_CLIENT_SECRET: 'test-value', SESSION_SIGNING_KEY: 'x'.repeat(48),
 ASSETS: {fetch: async () => new Response('private content')},
};
const request = (path: string, init?: RequestInit) => worker.fetch(new Request(origin + path, init), env);
const cookiePair = (response: Response, name: string) => response.headers.getSetCookie()
 .find(value => value.startsWith(name + '='))!.split(';')[0];

afterEach(() => vi.unstubAllGlobals());

it('serves local practice while protecting all AI routes', async () => {
 expect((await request('/')).status).toBe(200);
 for (const path of ['/api/status','/api/models','/api/assess','/api/live-token']) expect((await request(path)).status).toBe(401);
 expect((await request('/assets/studio.js')).status).toBe(200);
 expect((await request('/api/live-token', {method: 'POST'})).status).toBe(401);
});

it('exchanges an OAuth code only with matching state and grants a session only to the verified owner', async () => {
 const pair = await generateKeyPair('RS256');
 const publicKey = await exportJWK(pair.publicKey);
 const issuer = 'https://accounts.google.com';
 let email = 'other@gmail.com', verified = true, nonce = '', audience = env.GOOGLE_CLIENT_ID;
 let exchangeCount = 0;
 vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
  if (String(url).endsWith('/certs')) return Response.json({keys: [{...publicKey,kid:'test',alg:'RS256',use:'sig'}]});
  expect(String(url)).toBe('https://oauth2.googleapis.com/token');
  expect((init?.body as URLSearchParams).get('code_verifier')).toMatch(/^[\w-]{43}$/);
  exchangeCount++;
  const token = await new SignJWT({email,email_verified:verified,nonce}).setIssuer(issuer)
   .setAudience(audience).setIssuedAt().setExpirationTime('5m').setSubject('example-google-sub')
   .setProtectedHeader({alg:'RS256',kid:'test'}).sign(pair.privateKey);
  return Response.json({id_token:token});
 });
 async function attempt(useInvalidState = false) {
  const start = await request('/auth/google');
  const redirect = new URL(start.headers.get('Location')!);
  expect(redirect.searchParams.get('scope')).toBe('openid email');
  expect(redirect.searchParams.get('code_challenge_method')).toBe('S256');
  nonce = redirect.searchParams.get('nonce')!;
  const state = useInvalidState ? 'invalid' : redirect.searchParams.get('state');
  return request('/auth/google/callback?code=code&state=' + state,{
   headers:{Cookie:cookiePair(start,'__Host-interview-google')},
  });
 }
 expect((await attempt(true)).headers.get('Location')).toContain('failed');
 expect(exchangeCount).toBe(0);
 expect((await attempt()).headers.get('Location')).toContain('failed');
 email = owner;
 verified = false;
 expect((await attempt()).headers.get('Location')).toContain('failed');
 verified = true;
 audience = 'another-client';
 expect((await attempt()).headers.get('Location')).toContain('failed');
 audience = env.GOOGLE_CLIENT_ID;
 const callback = await attempt();
 expect(callback.headers.get('Location')).toBe('/');
 expect(callback.headers.getSetCookie().join()).toMatch(/Secure; HttpOnly; SameSite=Lax/);
 const session = cookiePair(callback,'__Host-interview-session');
 expect(await (await request('/',{headers:{Cookie:session}})).text()).toBe('private content');
 expect((await request('/api/status',{headers:{Cookie:session+'tampered'}})).status).toBe(401);
 expect((await request('/auth/logout',{method:'POST',headers:{Origin:'https://other.example.com'}})).status).toBe(403);
 expect((await request('/auth/logout',{method:'POST',headers:{Origin:origin,Cookie:session}}))
  .headers.getSetCookie().join()).toContain('Max-Age=0');
});

it('distinguishes credential rejection, expired codes, and network errors without exposing provider details', async () => {
 for (const [providerError, expected] of [['invalid_client','client_rejected'], ['invalid_grant','code_rejected'], ['server_error','google_unavailable']]) {
  vi.stubGlobal('fetch', async () => Response.json({error:providerError,error_description:'sensitive-provider-detail'}, {status:400}));
  const start = await request('/auth/google');
  const state = new URL(start.headers.get('Location')!).searchParams.get('state');
  const result = await request('/auth/google/callback?code=fake&state='+state, {headers:{Cookie:cookiePair(start,'__Host-interview-google')}});
  expect(result.headers.get('Location')).toBe('/auth/sign-in?failed='+expected);
  expect(result.headers.getSetCookie().join()).not.toContain('__Host-interview-session=');
  const page = await (await request(result.headers.get('Location')!)).text();
  expect(page).toContain('Error: '+expected);
  expect(page).not.toContain('sensitive-provider-detail');
 }
});

it('explains missing cookies and cancellations, and never reflects untrusted error text', async () => {
 expect((await request('/auth/google/callback?code=fake')).headers.get('Location')).toBe('/auth/sign-in?failed=flow_missing');
 expect((await request('/auth/google/callback?error=access_denied')).headers.get('Location')).toBe('/auth/sign-in?failed=cancelled');
 const page = await (await request('/auth/sign-in?failed=%3Cscript%3E')).text();
 expect(page).toContain('Error: unknown');
 expect(page).not.toContain('<script>');
});

it('selects the owner database only for an authenticated document', async () => {
 const html = '<!doctype html><html lang="en"><body></body></html>';
 const config = {...env, ASSETS: {fetch:async()=>new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}})}};
 const signed = await new SignJWT({email:owner,sub:'123'})
   .setProtectedHeader({alg:'HS256'}).setIssuer(origin).setAudience('session:'+env.GOOGLE_CLIENT_ID)
   .setIssuedAt().setExpirationTime('2m').sign(new TextEncoder().encode(env.SESSION_SIGNING_KEY));
 for (const value of ['', signed+'invalid', signed]) {
   const response = await worker.fetch(new Request(origin+'/',{headers:{Cookie:'__Host-interview-session='+value}}),config);
   expect(response.headers.get('Cache-Control')).toContain('no-store');
   expect((await response.text()).includes('data-owner="true"')).toBe(value===signed);
 }
});
