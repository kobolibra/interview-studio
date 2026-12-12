# Research and implementation decisions — 2026-12-12

## Verified repository metadata
See `open-source-audit.json`, queried using GitHub API. A missing SPDX license does not authorize copying. No complete product was forked. No source files from these repositories were copied into this application.

Code reviewed:
- google-gemini/live-api-web-console: `src/lib/audio-recorder.ts`, `audio-streamer.ts`, `audioworklet-registry.ts`. AudioWorklet capture; 24 kHz PCM playback; the example uses a 100 ms initial buffer and a 100 ms gain ramp / 200 ms graph replacement on stop. Our playback explicitly stops scheduled nodes; that operation is instrumented but is not an acoustic latency result.
- euron-sde-team/euron-open-real-time-ai-conversation-system: API `integrations/realtime/gemini.ts` and `integrations/llm/gemini.ts`, web `lib/realtime/gemini.ts`. Constrained one-use ephemeral credentials; separate text and voice paths. Its browser adapter uses ScriptProcessorNode and nearest-sample downsampling; we use AudioWorklet. Its v1alpha endpoint is not copied blindly: current official documentation specifies v1beta.
- DeepInterview source tree inspected; full context/agent implementation audit remains outstanding. Other repository checks are metadata only, not runtime tests.

## Official API evidence
- https://aistudio.google.com/docs/live-api — current example model `gemini-4-live`.
- https://aistudio.google.com/docs/live-api/ephemeral-tokens — v1beta ephemeral credentials, backend authentication required, model/config constraints.
- https://aistudio.google.com/docs/live-api/session-management — context compression, resumption handles, GoAway, roughly 10-minute connection rotation, 120-second idle timeout.
- https://aistudio.google.com/docs/pricing — free tier data can be used to improve products. Quota and free pricing do not establish this account's billing state.

Account model access, billing and live-call behavior remain unverified. No inference request has been made. Search grounding is disabled. There is no paid fallback.

## Product boundary
Commercial products listed in the handover are prior public-page research, not independently tested here. Do not present their marketing as performance evidence. This build is an original local-first implementation. Offline rehearsal is explicitly labeled deterministic and is not a substitute for verified model intelligence.

## Security and cost
The Worker validates Google OpenID Connect signatures, issuer, client audience, nonce, and the configured verified owner email before creating a private session. All app assets and APIs require that session. The independent workers.dev route remains disabled pending release verification. API keys live only in Worker secrets. Token and API responses use no-store. Source documents are untrusted data in the Director context; no tool execution or search is exposed. This reduces prompt-injection impact, but does not prove immunity.

`BILLING_VERIFIED_FREE=true` is an operator attestation, not an API-based proof. Set it only after inspecting the Google project and confirming billing is disabled. The application cannot guarantee zero spend for a billing-enabled project. Keep AI_ENABLED=false while verification is incomplete. A 429 stops without retries or model fallback. No cloud database or paid audio intermediary is used.

## Interview methodology
Reference pages checked: [OPM structured interviews](https://www.opm.gov/policy-data-oversight/assessment-and-selection/structured-interviews/), [McKinsey interviewing](https://www.mckinsey.com/careers/interviewing), [O*NET content model](https://www.onetcenter.org/content.html). The implementation's bars-1.0 anchors are original practice heuristics. They are not an OPM-certified scale, validated selection instrument or employer-specific rubric. Professional calibration remains an acceptance task.

## Follow-up source inspection · 13 December 2026

The audit JSON records GitHub push times, branch commit IDs, SPDX metadata and one inspected path per project. No upstream code imported. The original route-disabled note above is historical. The interview route is live behind owner OAuth.

| Source | Observation and decision |
| --- | --- |
| DeepInterview | The voice coach delegates heavy planning to offline code. Keep review outside the live turn. |
| euron | Model-bound ephemeral credentials. Its v1alpha setting differs from current Google examples. |
| Mockmate | Interview engine uses Firestore and bounds resume history. Use a small local recovery context. |
| adrianhajdin | Feedback page reads by interview ID. Keep a session snapshot and link individual quotes. |
| Google Live console | AudioContext capture at 16 kHz. Resample in a worklet when browser rates differ. |
| Google Live examples | Constrained v1beta socket, realtime text opener. Avoid logging credential-bearing URLs. |
| Google Cloud Live Studio | Playback initialized by sample rate, flush on interruption. Test queue clearing separately from acoustic stop. |
| Pipecat | Smart turn combines silence tracking with further analysis. Plain silence cannot confirm user intent. |
| LiveKit | Separate false-interruption controls. Do not promise reliable backchannel detection from prompting. |
| PersonaPlex | Sample-buffer and stream-delay accounting. Distinguish local scheduling from audible output. Code license does not imply model-weight rights. |

Missing GitHub license metadata remains unresolved for two repositories. No upstream product or model was run.
