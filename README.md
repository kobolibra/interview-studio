# Next Journey — Interview

An independent, local-first interview preparation workspace. Original React/TypeScript UI with source-backed opportunity files, confirmed STAR(R) stories, private Gemini Live gateway and evidence-validated review.

**Status: engineering preview, not production acceptance.** Local workflows have automated browser coverage. Real Gemini access, free billing, acoustic latency, 60-minute sessions and physical Safari/Android/iPhone compatibility are not verified. The Worker refuses all requests until Google sign-in is configured; AI is disabled by default. No production Next Journey resources were modified.

## Run locally

Use Node 24 LTS (recommended; the development host has Node 25, outside Vitest's declared support range).

```sh
npm ci --include=optional
npm run dev
npm test
npm run build
npm run test:e2e
```

The browser test configuration uses installed Google Chrome. It emulates a mobile viewport; it does not establish Android hardware compatibility. `npm run dev` serves the local workspace without a backend; AI endpoints intentionally fail closed. Do not expose the development server publicly.

## What is implemented

- Five primary sections plus Settings; responsive, keyboard-operable forms and native modal focus containment.
- Separate opportunities, source JD extraction/confirmation, resume snapshots and typed manual company research sources.
- STAR(R) story provenance and confirmation, version numbers, immutable session snapshots.
- IndexedDB persistence, validated transactional JSON import, export and deletion. No seed data masquerades as user history.
- Offline text rehearsal, transcripts, pause/save/resume, review, reflections and re-practice. Offline prompts are deterministic, clearly labeled and do not claim AI intelligence.
- Gemini Live SDK over native WebSocket: AudioWorklet 16 kHz PCM capture, 24 kHz WebAudio playback, echo cancellation request, clear playback on interruption, mute/pause, context compression, bounded reconnect with newly minted credentials and resumption handle storage.
- Google OAuth single-owner authentication at the Cloudflare Worker; short-lived one-use model-constrained credentials; long-term key only in secrets.
- Separate text assessment endpoint; schema and exact candidate-quote validation, no score when not assessed or evidence is insufficient. No hiring probability.

## Independent deployment

The repository may be public. Local practice opens without an email. Guest data uses a separate IndexedDB database. Only the verified owner configured in `OWNER_EMAIL` can use AI APIs. Database separation prevents accidental mixing, not access by someone controlling the same browser profile. The Google flow requests only `openid email`. No Cloudflare Zero Trust setup is required.

1. Verify the account has a Workers Free plan before enabling the independent route. Use the existing free `workers.dev` subdomain under a new `interview` Worker. Keep version preview URLs disabled.
2. Create a Google Auth Platform Web application OAuth client. Register `https://interview.claudecowork.workers.dev/auth/google/callback` as its exact redirect URI. If the consent screen is in Testing mode, add the intended owner as a test user.
3. Set `APP_ORIGIN` to the Worker origin without a trailing slash and set `GOOGLE_CLIENT_ID`. Store `OWNER_EMAIL`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SIGNING_KEY` as Worker secrets. Generate the signing key from at least 32 bytes of secure randomness. Never put secret values in the repository or a command argument.
4. Deploy the independent Worker with AI disabled. Verify that the production `workers.dev` URL offers local practice and denies AI calls while OAuth secrets are missing. Once configured, test signed-out navigation, the owner login, asset and API authorization, and logout. Every served app asset must pass through the Worker.
5. Confirm the separate Gemini API project has billing disabled and can use the intended free-tier models before storing `GEMINI_API_KEY` in Worker Secrets. Enable Gemini only after verification, using explicit `LIVE_MODEL` and `TEXT_MODEL` settings as applicable. No paid fallback is configured.

When the Worker lacks OAuth configuration it returns a setup page and does not serve the app's assets or APIs. Sign-in uses authorization code with PKCE, signed state and nonce, and an eight-hour host-only cookie. Logout clears the browser session. Rotating the signing key invalidates existing sessions.

## Privacy

Audio is not recorded by the application. Live audio, selected source material and transcripts for assessment are sent to Google only on explicit action. Free Gemini data may be used to improve Google products; redact sensitive employer/client/transaction information first. IndexedDB and JSON exports are not encrypted. Browser profile access implies access to local data. Keep backups private.

## Evidence and outstanding acceptance

See [current acceptance and limitations](docs/ACCEPTANCE.md) for test scope, private diagnostics and deployment defaults.

- `docs/RESEARCH.md`: audited sources, implementation decisions and limitations.
- `docs/open-source-audit.json`: repository metadata, timestamps and licenses.
- `docs/BENCHMARK.md`: reproducible real-device/acoustic acceptance protocol.
- `docs/*-chrome-*.png`: screenshots from synthetic automated tests, not personal data.

Not yet accepted: true live voice, proactive turn-taking calibration, semantic duplicate-transcript recovery, 60-minute soak, model evaluation calibration, complete Chinese translation, accessibility conformance, comparable longitudinal trends, full domain/role generalization, and authenticated production voice acceptance. These are not represented as passed tests.
