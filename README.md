# Next Journey — Interview Studio

An independent, local-first interview preparation workspace. Original React/TypeScript UI with source-backed opportunity files, confirmed STAR(R) stories, private Gemini Live gateway and evidence-validated review.

**Status: engineering preview, not production acceptance.** Local workflows have automated browser coverage. Real Gemini access, free billing, acoustic latency, 60-minute sessions and physical Safari/Android/iPhone compatibility are not verified. The Worker refuses all requests until private identity is configured; AI is disabled by default. No production Next Journey resources were modified.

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
- Cloudflare Worker Access JWT verification; short-lived one-use model-constrained credentials; long-term key only in secrets.
- Separate text assessment endpoint; schema and exact candidate-quote validation, no score when not assessed or evidence is insufficient. No hiring probability.

## Independent deployment

The repository may be public. The application must remain private. `workers_dev` is false by default. Do not bind to the existing Next Journey production hostname or Worker.

1. Authenticate using `npx wrangler login` and verify using `npx wrangler whoami`.
2. Complete [Zero Trust Free onboarding](https://developers.cloudflare.com/learning-paths/secure-internet-traffic/initial-setup/create-zero-trust-org/) if the account has no Access organization. Select an independent hostname and configure a Cloudflare Access self-hosted application allowing only the owner's email. Record its audience and team domain.
3. Set `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `OWNER_EMAIL` and the dedicated account/route in `wrangler.jsonc`. Never commit user data or credentials. Prefer Worker secrets for owner email if desired.
4. Inspect the Google project's actual billing state. Use a project with billing disabled and a verified free-tier Live model. Quota screenshots are insufficient. No billing activation is authorized.
5. Configure `GEMINI_API_KEY` through Cloudflare's secret input or interactive `npx wrangler secret put GEMINI_API_KEY`. Do not paste it into chat, source, command arguments or logs. Configure the verified `LIVE_MODEL` and optional `TEXT_MODEL` separately.
6. Only after the free-project and model checks set `BILLING_VERIFIED_FREE=true` and `AI_ENABLED=true`. This is an operator attestation, not automated billing proof.
7. `npm run build` then `npx wrangler deploy`. Verify unauthorized requests return 401, authenticated assets load, and real voice works before declaring acceptance.

No automatic deployment or paid fallback is configured. Never enable a paid plan to make a test pass. 429 stops the request; transcripts remain local.

## Privacy

Audio is not recorded by the application. Live audio, selected source material and transcripts for assessment are sent to Google only on explicit action. Free Gemini data may be used to improve Google products; redact sensitive employer/client/transaction information first. IndexedDB and JSON exports are not encrypted. Browser profile access implies access to local data. Keep backups private.

## Evidence and outstanding acceptance

- `docs/RESEARCH.md`: audited sources, implementation decisions and limitations.
- `docs/open-source-audit.json`: repository metadata, timestamps and licenses.
- `docs/BENCHMARK.md`: reproducible real-device/acoustic acceptance protocol.
- `docs/*-chrome-*.png`: screenshots from synthetic automated tests, not personal data.

Not yet accepted: true live voice, proactive turn-taking calibration, semantic duplicate-transcript recovery, 60-minute soak, model evaluation calibration, complete Chinese translation, accessibility conformance, comparable longitudinal trends, full domain/role generalization, and private production deployment. These are not represented as passed tests.
