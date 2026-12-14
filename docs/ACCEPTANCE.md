# Interview workspace · 14 December 2026

Studio navigation opens a blank editor even with existing roles. A separate recent-session shortcut opens the exact saved session. Selecting an existing role resumes its matching unfinished interview or opens setup if none exists. A running interview must be paused before navigating. Saving and leaving returns to the blank editor. Overview and Opportunities use the same session selector. Performance retains the entire history, including archived snapshots after an edit or deletion.

Company, job title and JD are required. Résumé is optional. Domain and function use automatic matching. Earlier manual overrides are preserved and can be reset from role details. Continue to setup saves to this browser. Guest and owner data stay separate. Review materials opens a private copy. Only Generate interview after consent requests a plan. Canceling creates no session. Returning to a plan does not request a new generation.

A résumé supplied only in the design dialog becomes available from a successfully saved plan with matching role ID, title, company, level and original JD. A saved original always takes precedence over a redacted copy. Explicit résumé removal sets a local time boundary against recovering older copies. Historical snapshots remain untouched. Session badges describe what the specific plan used, while role details describe current local sources. The regression suite covers both entry points, refreshing, cross-role isolation, a second plan and clearing.

The setup form also offers Practise without an AI plan. In this path voice uses confirmed JD excerpts, and offline text uses local rules. Performance opens unfinished sessions in Studio to avoid premature review. The application brief links to the latest saved plan with its own approved copy and date. A completed plan is available for review and rehearsal.

Run npm test, npm run build, npm run test:auth-runtime and CHROMIUM_PATH=/path/to/chromium npm run test:e2e. New English and Chinese cases exercise consent cancellation, plan creation, question confidentiality, navigation and recovery on desktop and mobile Chromium. test-results/screens holds the UI captures. The AI and device cases use fixtures. A separate production-build guest check at 1440 and 390 px tested local creation through typed rehearsal with no requests to /api/. No new provider or physical device test is implied by this UI release.

# Spoken answers and source attribution · 14 December 2026

[Observed runs with fictional inputs](audio-recovery-2026-12-14.json) cover five text-only cases and three designs with real provider audio. The Worker harness exercised constrained ephemeral credentials and the v1beta WebSocket. It generated a separate candidate voice, converted PCM from 24 to 16 kHz and streamed 40 ms frames with 30 trailing silent frames. No human microphone or local speaker was involved.

| Case | Candidate frames | Explicit end | Follow-up chunks | Result |
| --- | ---: | --- | ---: | --- |
| English, automatic detection | 229 | No | 27 | Asked about steps for the dual-clock tracker |
| Chinese | 303 | Yes | 50 | Asked about managing client expectations under constraints |
| English after deliberate disconnect | 233 | Yes | 53 | Asked how the tracker mitigated delays |

All three returned input transcription and a completed audio turn without a text nudge. The last test closed the socket after the first question, waited 1.5 seconds and used a new constrained credential with the latest resumable handle. The earlier echo test remains a failed test with a different stimulus. These results do not establish VPN reliability, an acoustic latency percentile, device compatibility or a real hour-long session. The Chinese output included unsolicited praise. A subsequent instruction discourages praise and asks for specific career evidence alongside scenarios. That final wording has automated coverage but was not rerun through the provider.

The revised oyster case asks how the candidate would design monitoring from existing mapping. The denial of incident-management experience yielded a hypothetical migration incident. Direct evidence now requires the model to identify shared wording. This conservative check can downgrade valid paraphrases. Matching text alone cannot establish the candidate's true responsibility. All eight plans leaned on hypothetical questions. Review each against the original materials.

The browser exposes Finish answer after input transcription. It stops sending microphone frames until audio returns, sends one end marker and, only after 9.5 seconds without a response, can ask for a follow-up once. At 25 seconds without audio it suspends and retains the transcript. Pauses alone do not trigger this behavior. Browser tests use simulated sockets. The 108 unit and gateway checks include a virtual-clock 90,000-frame scheduling test. The 30 Chromium checks cover desktop and mobile emulation. The Worker build and auth runtime checks also passed.

# Application design and Live checks · 14 December 2026

The [fixed fictional inputs and observed provider responses](provider-check-2026-12-14.json) are dated observations, not deterministic expected wording. The temporary diagnostic was separate from the owner login. It required a short-lived signature, accepted only predefined cases and returned no credentials. The test client used a Worker socket, not an end-user browser. The application still sends audio directly from the browser.

- First pass included unsupported premises. For instance, a candidate who delegated implementation was asked about overseeing operational onboarding. The revised prompt requests explicit verification or hypothetical questions for gaps. One revised response was rejected on citation validation.
- The final design step supplies full authorized text plus source IDs. The model selects an ID and code resolves the exact quote. All seven final cases passed structural checks across sixteen stages. Client service tested a named migration, GSG tested global credit coordination and wallet share, and FIG tested origination and exposure. A different CV for client service triggered an operational experience check.
- Source matches cannot prove correct interpretation. Case 5 conflated mapping oyster beds with designing a monitoring programme. Case 3 asked about incident handling despite an explicit denial. These remain quality failures. Do not treat inferred fit labels as verified facts.
- Early test-client upgrades returned 101 with no PCM. The test harness subsequently matched application setup, encoded the short-lived credential and explicitly handled binary frames as array buffers. These changes were not isolated, so no root cause for prior device disconnects is claimed.
- In the final English and Chinese runs, scripted text replies to real Live audio elicited a follow-up. Both had two completed interviewer turns, additional partial PCM and a 33-second harness timeout. Only completed interviewer turns and scripted replies went into assessment. English received one scored stage and Chinese two, each with matching candidate text. No grading calibration is implied. A resumption handle was observed but not exercised.
- Regression included 99 unit and gateway tests, 28 desktop and mobile-emulated Chromium tests, production build and local OAuth runtime check. No physical microphone, device playback, VPN recovery, hour-long soak or acoustic latency percentiles are certified.

- Audio-only loopback failed the reply criterion. After an opening with 47 PCM chunks, 272 frames of synthetic speech and silence at 16 kHz triggered input transcription but no next audio turn before the 72-second overall limit. Replaying interviewer audio is not a human answer.

# Session-specific interview design · 14 December 2026

In Studio, enter a new session and select Review materials before the first question. The owner can edit the session copy of the JD and résumé, add a letter and explicitly approve a single design call. Editing clears consent. The default path still omits résumé text. No original workspace attachments, notes or stories are added to the approved packet. Audio and review have separate confirmations. Exported sessions include the private documents. Use a trusted browser profile.

The authenticated /api/design route uses the existing free gate, configured text model, one SDK attempt, origin enforcement, a 512000-byte cap and no tools. Every design is checked for exact source substrings and duplicate questions. This cannot establish that a quoted statement is true, relevant or complete. Extracted document text should be checked against the file. A redacted JD focus is omitted if absent. Only session copies are used for new designs. Prior application snapshots can be copied into new opportunities. Rehearsing an entire session reuses the saved design.

With a design, Live receives the approved documents and derived stages. The local fallback can also use a saved design with a simple clarification/challenge heuristic. Without design, legacy local templates remain available. Assessment references stage-N and requires candidate quotes. No evidence of hiring validity is implied.

Tests use synthetic applications (including ecology and maritime occupations), a stubbed Google transport and Chromium desktop/mobile emulation. They cover full-text round trips, removal of private originals, malformed citations, consent changes, 429, rehearsal and review. These tests do not measure provider output quality, hardware behavior or 60-minute reliability. Prior release notes below describe older defaults.

# Backup integrity and gateway audit · 13 December 2026

70 unit tests, 22 Chromium tests across desktop and Pixel 7 emulation, production build and workerd redirect check passed. The browser backup test uses only synthetic data and an isolated browser profile.

Backup export reads all three tables under a single transaction. Restore adds new records, skips identical records and rolls back the full transaction for conflicting or duplicate IDs. The file import limit remains 10 MB. Clearing data affects the current workspace. Only the owner workspace clears its matching stored session handles. The global AI switch now covers model discovery as well as Live and assessment. This switch does not query Google billing.

# Studio recovery and diagnostics · 13 December 2026

Local typed drafts are stored separately from turns after a 250 ms debounce and during pause. Closing abruptly can lose the newest edits. Full browser backups include these drafts. AI payloads, single-session JSON exports and repeat sessions exclude them. Never enter unredacted customer information.

Voice reports separate typed input from last input transcript receipt. Both end at the estimated scheduled start of the first PCM chunk in Web Audio. Interruptions measure synchronous playback queue clearing after the button or provider event. These are browser observations, not end-of-speech, audible silence or device latency. Nearest-rank P95 is hidden under 20 samples per category. No remote telemetry.

69 unit cases and 20 desktop and mobile-emulated Chromium cases passed on the final build source. The browser tests use synthetic media and simulated provider traffic.

## Current release evidence · 13 December 2026

The signed-out site offers local practice using a separate guest database. The original owner database is selected only by the signed-in document. Anyone controlling a browser profile may access its local storage. The owner session remains mandatory for status, models, live credentials and assessment. Settings is public for local configuration.

### Real provider checks

A temporary signed, expiring, fixed-scenario Worker diagnostic used the deployed free gate and Gemini 4 Live. It did not grant a browser session or return credentials, audio, transcripts or session handles. The diagnostic was removed after the tests. All four runs received HTTP 200 for constrained credential creation and 101 for WebSocket upgrade. This exercise used a direct Worker test client, not the app browser or a physical microphone. Normal voice remains browser-to-Google.

| Input after opening | Sent frames | Opening PCM chunks | Input transcription | Reply |
| --- | ---: | ---: | --- | --- |
| Synthetic English speech, automatic activity detection | 285 | 23 | No | No follow-up within the 40 s overall window |
| Same speech, explicit activity start and end | 285 | 29 | No | No follow-up within the 40 s overall window |
| Same speech using media chunks plus trailing silence, then a text control | 325 | 37 | No | 36 PCM chunks after text |
| Fictional Gemini speech looped back in memory, 24 to 16 kHz, automatic detection | 270 | 43 | Yes | 24 PCM chunks, no text control |

Frames are 40 ms mono PCM16. The loopback contained 240 speech frames and 30 trailing silent frames. Only presence of transcripts and PCM was checked. Semantic relevance, acoustic quality and human speech recognition remain unverified. All runs returned a resumption handle. No handle was exercised in the real tests. Neither the reported 1006 nor 1008 was reproduced here. The text control delay includes a deliberate 5.5 s wait. It does not establish any latency percentile.

### Product changes and boundaries

- Confirmed JD focus is a source ID. CV suggestions use local topic overlap. Unconfirmed data, résumé text and story text stay out of provider requests. A new snapshot includes only confirmed stories linked to confirmed requirements.
- Offline practice uses bilingual rules for role, round, pressure, answer cues and previous questions. Adaptive practice uses the last comparable session's first unmatched cue. A missing keyword is not a negative evaluation. Historical source IDs and exact candidate quotes are verified again before showing a score.
- Audio captions update while fragments arrive. Transcript time is the first fragment receipt time, not the acoustic onset. Playback remains stoppable after turn completion. While muted, a user can explicitly send a redacted typed answer. No automatic submission.
- Unit and synthetic browser results below the historical heading refer to earlier builds. Current regression covers 66 unit cases, including simulated connection rotations, typed input, fixed evidence anchors, duplicate IDs and five domain packs. All 20 Chromium browser cases passed on desktop and Pixel 7 emulation. The workerd OAuth runtime check and the production build passed.

## Historical evidence from earlier releases

# Interview acceptance · 13 December 2026

## Reproducible evidence

Node 24.24, npm ci from the lockfile, @google/genai 3.9.0. Run npm test, npm run test:auth-runtime, npm run build and npm run test:e2e. Set CHROMIUM_PATH for a compatible local Chromium binary. Browser traces stay off to avoid capturing private tokens. Synthetic screenshots are produced in test-results/screens.

* 33 unit tests including the actual PCM worklet at 16, 32, 44.1 and 48 kHz. A fake clock drove 60 minutes and six connection rotations with a stub connection. The SDK serialized a constrained v1beta token request against a mocked HTTP provider and stopped on the first HTTP 429. No real Google credential was used in this suite.
* 12 Playwright cases on headless Linux Chromium 158.0.8127.0, desktop and Pixel 7 emulation. Local JD, story confirmation, practice, pause, refresh, report, rehearsal, locked mic and the SDK against a simulated WebSocket. A synthetic browser microphone drove real AudioWorklet capture at 640 bytes per packet, silent PCM playback, stop, mute, pause and transcript review. Axe scans on six navigation pages are partial checks. These runs do not establish WCAG conformance, Safari support or device audio quality.
* Worker runtime check exercises OAuth redirect configuration in workerd. CI currently covers unit tests and build only.

## Private acceptance

Only the owner can use Settings. Check the model catalog, then Test Live PCM, then Test assessment. These are separate, explicit requests. Stop on quota errors. The first operation lists models, the second checks a constrained WebSocket setup and counts returned PCM from a synthetic text opener without playback, the third checks a fictional answer against the assessment schema. None measures acoustics. The SDK still emits a v1alpha warning, while Google's current [ephemeral credential documentation](https://aistudio.google.com/docs/live-api/ephemeral-tokens) and reference frontend use v1beta. The authenticated browser check below confirms v1beta worked for this run. [Pricing](https://aistudio.google.com/docs/pricing) lists gemini-4-live and gemini-3.5-flash-lite with free input and output. Catalog presence cannot prove project entitlements.

The owner confirmed the same Google project has no linked billing account and shows Free. No independent Cloud Billing API access. Set AI_ENABLED and BILLING_VERIFIED_FREE only on the verified deployment. A clean Wrangler deployment deliberately resets both to false. Recheck before changing the key, model, billing association or project. Disable AI before linking any billing. No automatic paid fallback. Local assessment reuse avoids repeating completed assessments. No server-side daily budget ledger. Only the browser stores records. An exported file or shared browser profile can disclose them.

## Further validation

Use BENCHMARK.md for acoustic latency, bidirectional turn-taking and hardware tests. Manual playback stop drops subsequent chunks until turn completion. Duplicate suppression only matches the previous final turn on resumption and can mistake an immediately repeated answer for a replay. Partial mid-turn audio can be lost on reload. Long sessions with unusually large transcripts may hit the 512,000-byte request ceiling. A browser crash can lose the newest few seconds. Generalization and BARS validity require human review. Offline questions remain deterministic. The interface is partially localized. Story links and CV remain local, so AI does not automatically personalize using those materials.

## Deployment record

Application commit 9c6e21fb77b29029ca0aaaf9535a660ec2a997d0 passed [GitHub verification](https://github.com/kobolibra/interview-studio/actions/runs/49002842806). Worker version 23722b24-d7ea-4170-a225-4c034147ca26 received 100% traffic. Owner approved production enablement with both flags true. Cloudflare confirmed four encrypted secrets, the two configured model IDs and disabled preview URLs. The production root returned 303, sign-in 200, and signed-out requests to the JavaScript entry, worklet, status, models, live-token and assess returned 401. The signed-out checks cover access control only.

[Desktop synthetic voice](desktop-chrome-simulated-live.png) · [Mobile synthetic voice](mobile-chrome-simulated-live.png)

## Authenticated production checks · 13 December 2026

Owner-reported Settings results on the deployed application. The provider was live and the scenario was synthetic. These checks required a valid signed-in session.

| Check | Result | Scope |
| --- | --- | --- |
| Model catalog | Passed | Listed gemini-4-live for bidiGenerateContent and gemini-3.5-flash-lite for generateContent. Other catalog entries were not exercised. |
| Live PCM | Passed | gemini-4-live returned 41 PCM chunks totaling 473,762 bytes from a text opener. Output transcription and a resumable handle were both observed. |
| Assessment | Passed | One scored item matched the original synthetic candidate quote. The configured text target was gemini-3.5-flash-lite. The UI did not independently report the resolved model version. |

A handle was issued. Reconnection remains untested on the real service. No live microphone, speaker, latency, billing or grading calibration conclusion follows from these results.

### Next device check

Use a fictional Transaction Banking Manager role with the confirmed requirement “Lead cash management solutions for corporate clients.” Start a 15-minute English Full Simulation, Hiring Manager, Balanced, with Chinese feedback. Listen for an opening question. Answer with a reconciliation pilot, pause for three seconds, then clarify personal ownership. Test a short acknowledgment and an intentional interruption separately. Pause, resume, check continuity and duplicate captions, then end and review. Compare candidate quotes and confirmed JD links with the transcript. Record device, browser, audio route and network type without identifiers. Use BENCHMARK.md for measured acceptance.

## Live closure follow-up

The first user-reported live closure had no recorded code. The previous blanket access/quota warning cannot establish the cause. Keep microphone pre-roll off the wire until the first model audio on fresh connections. Permit explicit reconnection with the last six transcript turns when a saved handle fails. A long mute pauses at 90 seconds. Show close code, category, fresh/resumed path, stage, packet counts and elapsed seconds only. Do not copy raw close reasons or credentials.

43 unit tests and 12 browser tests passed. A subsequent extension of both synthetic microphone cases injected 1011 after the text opener, verified zero early audio packets, checked redaction and confirmed prior transcript preservation. This simulated code is not the user's actual close code. A new real conversation is required for verification.

## First-question recovery regression

The owner heard the initial question and reported an automatic resume rejected at WS 1008 during setup, with no packets on the second connection. The previous client lost the original trigger. The first socket's close code and the provider's exact reason are unknown.

The client now records the prior trigger in the next failure, schedules planned rotation using GoAway timeLeft and retires legacy and policy-rejected setup handles. If an early 1006 or 1012 transport loss leaves a question awaiting an answer, one new connection can use the consented recent transcript. No opening text is sent when an interviewer question is outstanding. A policy rejection stops automation. Continue from last question is an explicit new connection. Quota errors stop without a retry. No raw reasons or tokens are included in the UI.

47 unit tests and 16 Chromium tests passed. Desktop and mobile emulation covered an injected 1012 after the question and a GoAway followed by a 1008 on resume. In the latter scenario the test explicitly continued from the saved question. Both reached a second question with one opener and one copy of the original question. These simulations do not confirm the real first-socket trigger or real recovery. Speech during a connection gap is not recorded or replayed.

## Resumed microphone transport loss

The previous release reported 479 outgoing 20 ms packets and zero returned PCM chunks on a resumed connection before a 1006 diagnostic, followed by WS 1008 on the next resume setup. The old error timer could also synthesize 1006. Outgoing calls do not prove delivery. The PCM count excludes server events and input transcription.

Current build uses 40 ms / 1,280-byte PCM at 16 kHz (25 messages/second). This halves message count, with up to 20 ms extra capture buffering. It does not establish the cause of the transport loss. The UI separates missing close events, server events, transcription fragments, time since last server event, connection duration and sent audio duration. A successful resume retires the submitted checkpoint and explicit non-resumable updates clear it. When a resumed transport fails with usable text, use recent transcript context instead of another native resume. Preserve partial candidate text without asking another question. Repeated transport loss within 30 seconds stops automatic recovery. Quota and policy closures stop immediately.

50 unit tests and 18 Chromium tests passed. The new browser regression runs desktop and mobile emulation with a synthetic microphone and simulated Gemini socket. A planned rotation succeeds, then 240 packets (9.6 seconds) with partial input transcription and no model PCM precede injected 1006. The next connection has no old handle, carries partial text, and reaches the next question without a repeated opener. Real network stability still requires hardware testing.

## Job function routing · 14 December 2026

Business domain, primary job function, seniority, interview round and pressure are separate. Function suggestions are deterministic, may be ambiguous and can be overridden. A manual selection takes priority. For multiple title matches a confirmed JD excerpt can break a tie. Without title matches the first matching rule from confirmed excerpts is used. Selecting Other suppresses automatic function routing. New sessions freeze the resolved function. The question sets are practice scenarios, with no claim of employer provenance.

When confirming a JD excerpt the user may select a verified résumé line. Only lines up to 1,000 characters are selectable. The first matched category is a topic for a transfer question, never proof of achievement. No matching topic means no résumé cue. The Live projection sends the category with consent and omits the source line. The review projection omits the category field. Spoken or submitted answers and interview questions may themselves contain identifying details. Full backups contain the local records.

Tests cover role overrides, input selection, source omission in both gateway projections, bilingual scenarios and a complete browser exercise with synthetic data. These checks verify prompt construction and offline behavior. The live model may paraphrase or choose a different follow-up. No new authenticated provider call was performed for this change.

## Practice journey regression

The focus picker lists exact JD lines. A previously unconfirmed selection needs explicit approval, scoped to the session snapshot. A new role must start without another role’s focus or résumé. Choosing whole role does not confirm anything. The optional AI flow still requires separate consent. The local path uses rules, including scenarios for NAV discrepancies, onboarding and payment operations. This is not a test of Gemini's interview quality.

In text mode the current question stays visible independently of voice captions. Previous turns expand on demand. Pause, save, reload and resume must recover a draft without converting it to a submitted answer. An individual text retry ends after one submission. Only an exact source question with an answer from the same role can show the previous answer. The source reference stays out of the provider payload. Voice mode remains conversational. The timeline and any assessed evidence belong to the new session alone.

After the build, run `CHROMIUM_PATH=/path/to/chromium node scripts/check-guest.mjs https://interview.claudecowork.workers.dev/` in a clean environment. It uses disposable browser contexts and synthetic material, blocks and fails on any API request, checks the navigation clearance at 390 × 844, and saves screenshots under test-results/screens. Run this after Playwright, which clears the screenshot directory. Test physical keyboards, mobile microphones, Safari, VPN switching and hour-long Gemini sessions separately.
