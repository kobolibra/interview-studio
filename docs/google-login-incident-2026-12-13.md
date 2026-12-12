# Google login incident — 2026-12-13 (Asia/Shanghai)

Root cause: the OAuth token fetch used `redirect: 'error'`, but the Worker used compatibility date 2026-12-01 without `fetch_redirect_error`. workerd rejected the request before sending it. Node-only mocked authentication tests did not catch this runtime difference.

Evidence:
- workerd without the flag: `Invalid redirect value. Use "follow" or "manual". To use "error", enable the fetch_redirect_error compatibility flag.`
- workerd with the flag: request construction succeeds.
- Production test using a fresh signed flow cookie and deliberately invalid authorization code: before fix `google_unavailable`; after fix `code_rejected` (Google `invalid_grant`). No real user authorization code, Google secret, session cookie or identity token is retained in this report.

Changes:
- Enable `fetch_redirect_error` in deployed settings and wrangler.jsonc.
- Replace the catch-all account-selection error with allowlisted, stage-specific errors. No provider error descriptions or arbitrary query values are reflected.
- Add `npm run test:auth-runtime` to verify production compatibility settings inside workerd.

Validation: 15 unit tests passed, TypeScript/Vite build passed, workerd regression passed, deployed bindings retained, unauthenticated API/assets remain protected. Diagnostics deployed as Worker version 7bacb7b1-325f-4344-b3f7-ff5b5199f353, followed by the compatibility settings update. Temporary deployment credential revoked.

Boundary: the invalid-code probe verifies the token request now reaches Google; it does not prove successful owner login or a complete valid token exchange. Owner must start a new Google login. Gemini remains disabled; existing Next Journey resources were not changed.

Reference: https://developers.cloudflare.com/workers/runtime-apis/request/#redirect-handling
