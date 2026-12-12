import {GoogleGenAI,Modality} from '@google/genai';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {assessmentPrompt,verifyAssessment} from '../src/assessment';
import {sessionSchema,directorPrompt} from '../src/domain';
interface Env {ASSETS:{fetch:(r:Request)=>Promise<Response>};GEMINI_API_KEY?:string;AI_ENABLED?:string;BILLING_VERIFIED_FREE?:string;LIVE_MODEL?:string;TEXT_MODEL?:string;ACCESS_TEAM_DOMAIN?:string;ACCESS_AUD?:string;OWNER_EMAIL?:string;}
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const maxRequestBytes = 150000;
async function readBoundedJson(request: Request): Promise<unknown> {
 if (Number(request.headers.get('Content-Length') || 0) > maxRequestBytes) throw new RangeError();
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
   if (bytes > maxRequestBytes) { await reader.cancel(); throw new RangeError(); }
   result += decoder.decode(chunk.value, {stream: true});
  }
  return JSON.parse(result + decoder.decode());
 } finally { reader.releaseLock(); }
}
export function freeGate(env:Env){return env.AI_ENABLED==='true'&&env.BILLING_VERIFIED_FREE==='true'&&!!env.GEMINI_API_KEY;}
export async function authorized(req:Request,env:Env){if(!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD||!env.OWNER_EMAIL)return false;const token=req.headers.get('Cf-Access-Jwt-Assertion');if(!token)return false;try{const issuer=`https://${env.ACCESS_TEAM_DOMAIN}`;const {payload}=await jwtVerify(token,createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`)),{issuer,audience:env.ACCESS_AUD});return payload.email===env.OWNER_EMAIL;}catch{return false;}}
export default {async fetch(req:Request,env:Env){const url=new URL(req.url);if(!await authorized(req,env))return json({error:'Private access is not configured or authorization failed.'},401);
 if(url.pathname==='/api/status')return json({enabled:freeGate(env),model:env.LIVE_MODEL||null,billing:env.BILLING_VERIFIED_FREE==='true'?'operator-verified-free':'unverified'});
 if(url.pathname==='/api/assess'){
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(req.headers.get('Origin')!==url.origin)return json({error:'Origin rejected'},403);
  if(!freeGate(env)||!env.TEXT_MODEL)return json({error:'Text analysis is locked until free billing and model access are verified.'},503);
  try{const interview=sessionSchema.parse(await readBoundedJson(req));if(interview.status!=='ended')return json({error:'End the simulation before requesting an assessment.'},400);
   const ai=new GoogleGenAI({apiKey:env.GEMINI_API_KEY});const result=await ai.models.generateContent({model:env.TEXT_MODEL,contents:assessmentPrompt(interview),config:{responseMimeType:'application/json',maxOutputTokens:6000}});return json(verifyAssessment(JSON.parse(result.text||'{}'),interview));
  }catch(e){if(e instanceof RangeError)return json({error:'Request too large'},413);return json({error:(e as {status?:number}).status===429?'Free quota exhausted. No retry or paid fallback.':'Assessment unavailable or evidence validation failed. No score was saved.'},(e as {status?:number}).status===429?429:502);}
 }
 if(url.pathname==='/api/live-token'){
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(req.headers.get('Origin')!==url.origin)return json({error:'Origin rejected'},403);
  if(!freeGate(env))return json({error:'AI is locked: verify a free-tier project with billing disabled and configure the Worker secret.'},503);
  if(!req.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required'},415);
  if(Number(req.headers.get('Content-Length')||0)>150000)return json({error:'Request too large'},413);
  try{const payload=await readBoundedJson(req) as {interview?:unknown;resumeHandle?:unknown};const interview=sessionSchema.parse(payload.interview);const handle=payload.resumeHandle;if(handle!==undefined&&(typeof handle!=='string'||handle.length>4096))return json({error:'Invalid session handle'},400);
   const client=new GoogleGenAI({apiKey:env.GEMINI_API_KEY,httpOptions:{apiVersion:'v1beta'}});
   const model=env.LIVE_MODEL;if(!model)return json({error:'No verified model configured'},503);
   const token=await client.authTokens.create({config:{uses:1,expireTime:new Date(Date.now()+15*60*1000).toISOString(),newSessionExpireTime:new Date(Date.now()+60000).toISOString(),liveConnectConstraints:{model,config:{responseModalities:[Modality.AUDIO],systemInstruction:directorPrompt(interview),inputAudioTranscription:{},outputAudioTranscription:{},contextWindowCompression:{slidingWindow:{}},sessionResumption:handle?{handle}:{}}}}});
   if(!token.name?.startsWith('auth_tokens/'))return json({error:'Invalid provider token'},502);
   return json({token:token.name,model});
  }catch(e){if(e instanceof RangeError)return json({error:'Request too large'},413);const status=(e as {status?:number}).status;return json({error:status===429?'Free quota exhausted. Session preserved; no automatic retry.':'Token request failed. Verify the configured model and free-tier access.'},status===429?429:502);}
 }
 if(url.pathname.startsWith('/api/'))return json({error:'Not found'},404);
 const response=await env.ASSETS.fetch(req);const headers=new Headers(response.headers);headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' wss://generativelanguage.googleapis.com https://generativelanguage.googleapis.com; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");headers.set('Cache-Control','private, no-store');headers.set('Permissions-Policy','microphone=(self), camera=()');headers.set('Referrer-Policy','no-referrer');headers.set('X-Content-Type-Options','nosniff');return new Response(response.body,{status:response.status,headers});}};
