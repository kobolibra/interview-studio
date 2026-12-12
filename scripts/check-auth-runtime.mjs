import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Miniflare, convertV4MiniflareOptions} from 'miniflare';

// This regression must run in workerd: Node accepts redirect:error even when
// the deployed Workers compatibility configuration rejects it before fetch.
const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
const runtime = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  script: `export default { fetch() {
    try {
      new Request('https://oauth2.googleapis.com/token', {method:'POST',redirect:'error'});
      return Response.json({accepted:true});
    } catch { return Response.json({accepted:false}); }
  } }`,
}));
try {
  const result = await (await runtime.dispatchFetch('https://runtime-test.invalid')).json();
  assert.equal(result.accepted, true, 'Workers configuration must support the OAuth token request redirect policy');
  console.log('PASS: production compatibility configuration accepts OAuth redirect:error in workerd');
} finally {
  await runtime.dispose();
}
