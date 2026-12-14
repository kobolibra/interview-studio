import { beforeEach, afterEach, it, vi, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fixture } from '../src/diagnostics';
import { providerInput } from '../src/privacy';
import { LiveInterview } from '../src/live';
import { directorPrompt, domains, extractRequirements } from '../src/domain';
import { verifyAssessment } from '../src/assessment';
beforeEach(() =>
  vi.stubGlobal('sessionStorage', {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  }),
);
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it.each([44100, 48000, 32000, 16000])(
  'actual worklet frames exactly 25 packets per second at %i Hz',
  (rate) => {
    let Processor: any;
    const frames: number[] = [];
    runInNewContext(readFileSync('public/capture-worklet.js', 'utf8'), {
      sampleRate: rate,
      AudioWorkletProcessor: class {
        port = { postMessage: (b: ArrayBuffer) => frames.push(b.byteLength) };
      },
      registerProcessor: (_: string, p: any) => (Processor = p),
    });
    const proc = new Processor();
    for (let i = 0; i < rate; i += 128)
      proc.process([[new Float32Array(Math.min(rate - i, 128)).fill(0.25)]]);
    expect(frames).toEqual(Array(25).fill(1280));
  },
);
it('does not transmit private records or unconfirmed requirements', () => {
  const i = fixture();
  i.selfNotes = 'hidden';
  i.snapshot.opportunity.resume = 'hidden';
  i.snapshot.opportunity.company = 'hidden';
  i.snapshot.opportunity.requirements.push(...extractRequirements('hidden'));
  for (const mode of ['review', 'live'] as const)
    expect(JSON.stringify(providerInput(i, mode))).not.toContain('hidden');
});
it('requires a confirmed requirement even if quote is valid', () => {
  const i = fixture();
  i.turns = [{ speaker: 'candidate', text: 'true', at: 1, id: 't' }];
  expect(() =>
    verifyAssessment(
      {
        version: i.rubricVersion,
        summary: 'OK',
        items: [
          {
            competency: 'x',
            dimension: 'content',
            status: 'assessed',
            score: 3,
            rationale: 'x',
            evidence: [{ turnId: 't', quote: 'true' }],
            requirementId: null,
            nextPractice: 'x',
          },
        ],
      },
      i,
    ),
  ).toThrow('Missing job requirement');
});
it.each(Object.keys(domains))(
  'binds the %s practice pack and keeps untrusted data separate',
  (domain) => {
    const i = fixture();
    i.snapshot.opportunity.domain = domain;
    const p = directorPrompt(i);
    expect(p).toContain(domains[domain].competencies[0]);
    expect(p).toContain('UNTRUSTED');
    expect(p).toContain('do not reveal scores');
  },
);
function setup() {
  const state = vi.fn(),
    turn = vi.fn(),
    live = new LiveInterview(fixture(), state, turn);
  live.audio.open = vi.fn();
  live.audio.play = vi.fn();
  live.audio.close = vi.fn();
  return { live, state, turn };
}
it('stops on 429 and closes the microphone without retry', async () => {
  const { live } = setup();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 429 })),
  );
  await live.start();
  expect(live.state).toBe('error');
  expect(fetch).toHaveBeenCalledOnce();
  expect(live.audio.close).toHaveBeenCalledOnce();
});
it('suppresses trailing playback after local stop, then accepts a new turn', () => {
  const { live } = setup();
  const chunk: any = {
    serverContent: {
      modelTurn: {
        parts: [
          { inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'AAA=' } },
        ],
      },
    },
  };
  live.message(chunk);
  live.interrupt();
  live.message(chunk);
  expect(live.audio.play).toHaveBeenCalledOnce();
  live.message({ serverContent: { turnComplete: true } } as any);
  live.message(chunk);
  expect(live.audio.play).toHaveBeenCalledTimes(2);
  live.message({ serverContent: { interrupted: true } } as any);
  expect(live.state).toBe('listening');
});
it('preserves partial text on device loss and ignores replay at a resume boundary', () => {
  const { live, turn } = setup();
  live.replay = { id: '1', speaker: 'candidate', text: 'prior', at: 1 };
  live.message({
    serverContent: {
      inputTranscription: { text: 'prior' },
      turnComplete: true,
    },
  } as any);
  expect(turn).not.toHaveBeenCalled();
  live.message({
    serverContent: { inputTranscription: { text: 'prior' } },
  } as any);
  live.audio.onLost?.();
  expect(turn).toHaveBeenCalledOnce();
  expect(live.state).toBe('error');
});
it('simulates 60 minutes with six rotations and timer cleanup', async () => {
  vi.useFakeTimers();
  const { live } = setup();
  live.interview.minutes = 60;
  live.connect = vi.fn(async () => {
    live.setState('listening');
  });
  await live.start();
  live.handle = 'synthetic';
  for (let n = 0; n < 6; n++) {
    await vi.advanceTimersByTimeAsync(540000);
    live.message({ goAway: {} } as any);
    await vi.advanceTimersByTimeAsync(4000);
    expect(live.state).toBe('listening');
  }
  await vi.advanceTimersByTimeAsync(336000);
  expect(live.state).toBe('ended');
  expect(live.connect).toHaveBeenCalledTimes(7);
  expect(live.audio.close).toHaveBeenCalledOnce();
});
it.each([
  [1000, '', 'closed'],
  [1008, 'policy violation', 'policy'],
  [1008, 'client inactivity timeout', 'idle'],
  [1008, 'request contains an invalid argument', 'input'],
  [1011, 'internal error', 'server'],
  [1013, 'RESOURCE_EXHAUSTED', 'quota'],
  [1006, '', 'transport'],
] as const)(
  'reports WS %i as %s without leaking provider data',
  (code, reason, kind) => {
    const { live, state } = setup();
    live.closed(code, reason + ' confidential-string', false);
    const detail = state.mock.lastCall?.[1];
    expect(detail).toContain('WS ' + code + ' · ' + kind + ' · new · setup');
    expect(detail).not.toContain('confidential-string');
    if (kind !== 'quota') expect(detail).not.toContain('quota');
  },
);
it('explicit quota prevents recovery even on a transient close code', () => {
  const { live } = setup();
  live.handle = 'prior';
  live.session = { close: vi.fn() } as any;
  live.reconnect = vi.fn();
  live.closed(1013, '429 rate limit exceeded', true);
  expect(live.reconnect).not.toHaveBeenCalled();
  expect(live.handle).toBe('prior');
});
it('discards an explicitly invalid resume handle, preserving transcript', () => {
  const { live, turn } = setup();
  live.handle = 'old';
  live.pending.candidate = 'Saved response';
  live.closed(1008, 'invalid session handle', true);
  expect(live.handle).toBeUndefined();
  expect(turn).toHaveBeenCalledOnce();
});
it('pauses on extended mute before inactivity expiry', async () => {
  vi.useFakeTimers();
  const { live } = setup();
  live.state = 'listening';
  live.mute(true);
  await vi.advanceTimersByTimeAsync(90000);
  expect(live.state).toBe('paused');
  expect(live.audio.close).toHaveBeenCalledOnce();
});

it('defers GoAway until near deadline, cancelling on pause', async () => {
  vi.useFakeTimers();
  const { live } = setup();
  live.reconnect = vi.fn();
  live.handle = 'h';
  live.message({ goAway: { timeLeft: '30s' } } as any);
  await vi.advanceTimersByTimeAsync(26000);
  expect(live.reconnect).not.toHaveBeenCalled();
  live.message({ goAway: { timeLeft: '20s' } } as any);
  await vi.advanceTimersByTimeAsync(1000);
  expect(live.reconnect).toHaveBeenCalledOnce();
  live.message({ goAway: { timeLeft: '30s' } } as any);
  live.pause();
  await vi.advanceTimersByTimeAsync(30000);
  expect(live.reconnect).toHaveBeenCalledOnce();
});
it('does not abandon a working socket if no handle is ready', () => {
  const { live } = setup();
  live.state = 'listening';
  live.message({ goAway: { timeLeft: '1s' } } as any);
  expect(live.state).toBe('listening');
});
it('rejects a generic 1008 during setup without looping, and keeps initial trigger', () => {
  const { live, state } = setup();
  live.handle = 'sensitive';
  live.firstDisconnect = 'GoAway 4s';
  live.reconnect = vi.fn();
  live.closed(1008, 'unrecognized detail', true);
  expect(live.handle).toBeUndefined();
  expect(live.reconnect).not.toHaveBeenCalled();
  expect(state.mock.lastCall?.[1]).toContain(
    'WS 1008 · policy · resume · setup · out 0 · in 0',
  );
  expect(state.mock.lastCall?.[1]).toContain('prior GoAway 4s');
  expect(state.mock.lastCall?.[1]).not.toContain('sensitive');
});
it('never restarts on a policy close after the opening question', () => {
  const { live } = setup();
  live.session = { close: vi.fn() } as any;
  live.pending.interviewer = 'First question';
  live.handle = 'h';
  live.reconnect = vi.fn();
  live.closed(1008, '', false);
  expect(live.reconnect).not.toHaveBeenCalled();
  expect(live.state).toBe('error');
});
it('uses recent text instead of a second resume after 1006 during an answer', async () => {
  vi.useFakeTimers();
  const { live, turn } = setup();
  live.history = [
    { id: 'q', speaker: 'interviewer', text: 'What did you do?', at: 1 },
  ];
  live.session = { close: vi.fn() } as any;
  live.handle = 'checkpoint';
  live.sent = 479;
  live.state = 'listening';
  live.pending.candidate = 'I checked cash flows';
  live.connect = vi.fn(async () => {
    live.session = { close: vi.fn() } as any;
    live.state = 'listening';
  });
  live.closed(1006, '', true);
  await vi.advanceTimersByTimeAsync(1200);
  expect(live.handle).toBeUndefined();
  expect(live.continuingAnswer).toBe(true);
  expect(turn).toHaveBeenCalledOnce();
  expect(live.connect).toHaveBeenCalledOnce();
  live.closed(1006, '', false);
  await vi.advanceTimersByTimeAsync(3000);
  expect(live.state).toBe('error');
  expect(live.connect).toHaveBeenCalledOnce();
});
it('retires consumed and invalidated handles', () => {
  const { live } = setup();
  live.consumedHandle = 'a';
  for (const [resumable, newHandle, expected] of [
    [true, 'a', undefined],
    [true, 'b', 'b'],
    [false, '', undefined],
  ] as const) {
    live.message({ sessionResumptionUpdate: { resumable, newHandle } } as any);
    expect(live.handle).toBe(expected);
  }
});
it('distinguishes no close event from browser code 1006', () => {
  const { live, state } = setup();
  live.closed(0, '', true);
  expect(state.mock.lastCall?.[1]).toContain('no close event');
  expect(state.mock.lastCall?.[1]).not.toContain('1006');
});

it('keeps playback stoppable after network turn completion without swallowing the next question', () => {
  const { live } = setup();
  live.audio.queue.add({ stop: vi.fn(), disconnect: vi.fn() } as any);
  const chunk = {
    serverContent: {
      modelTurn: {
        parts: [{ inlineData: { mimeType: 'audio/pcm', data: 'AAA=' } }],
      },
      turnComplete: true,
    },
  };
  live.message(chunk as any);
  expect(live.state).toBe('speaking');
  live.interrupt();
  expect(live.state).toBe('listening');
  live.message(chunk as any);
  expect(live.audio.play).toHaveBeenCalledTimes(2);
});
it('timestamps transcripts at first fragment and preserves speaker order', () => {
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  const { live, turn } = setup();
  live.message({
    serverContent: { outputTranscription: { text: 'Tell me' } },
  } as any);
  vi.setSystemTime(3010);
  live.message({
    serverContent: {
      inputTranscription: { text: 'I did' },
      turnComplete: true,
    },
  } as any);
  expect(turn.mock.calls.map(([t]) => [t.speaker, t.at])).toEqual([
    ['interviewer', 1000],
    ['candidate', 3010],
  ]);
});

it('requires mute to send a typed answer and stores it once without resending on failure', () => {
  const { live, turn } = setup();
  const sendRealtimeInput = vi.fn();
  live.session = { sendRealtimeInput, close: vi.fn() } as any;
  live.state = 'listening';
  expect(live.sendTyped('draft')).toBe(false);
  live.audio.muted = true;
  expect(live.sendTyped('  My example  ')).toBe(true);
  expect(sendRealtimeInput).toHaveBeenCalledWith({ text: 'My example' });
  expect(turn).toHaveBeenCalledTimes(1);
  sendRealtimeInput.mockImplementation(() => {
    throw Error();
  });
  expect(live.sendTyped('do not lose')).toBe(false);
  expect(turn).toHaveBeenCalledTimes(1);
  expect(live.state).toBe('error');
});

import { distribution } from '../src/VoiceReport';
it('uses nearest rank and withholds sparse tail estimates', () => {
  expect(distribution([])).toBeUndefined();
  expect(distribution([50, 10, 20])).toEqual({
    n: 3,
    median: 20,
    p95: undefined,
  });
  expect(distribution(Array.from({ length: 20 }, (_, n) => 20 - n))?.p95).toBe(
    19,
  );
});
it('excludes drafts and browser metrics from both provider paths', () => {
  const i = fixture();
  i.voiceDraft = 'secret';
  i.offlineDraft = 'private';
  i.timings = [{ event: 'internal', ms: 12 }];
  for (const mode of ['live', 'review'] as const)
    expect(JSON.stringify(providerInput(i, mode))).not.toMatch(
      /secret|private"|internal|Draft|timings/i,
    );
});
it('measures first scheduled chunk once per candidate caption', () => {
  const { live } = setup();
  live.state = 'listening';
  live.audio.play = vi.fn(() => 0.02);
  live.message({
    serverContent: { inputTranscription: { text: 'test' } },
  } as any);
  const pcm = { inlineData: { data: 'AAA=', mimeType: 'audio/pcm' } };
  live.message({ serverContent: { modelTurn: { parts: [pcm, pcm] } } } as any);
  expect(live.metrics).toHaveLength(1);
  expect(live.metrics[0].ms).toBeGreaterThanOrEqual(20);
});
function capturedAnswer() {
  vi.useFakeTimers();
  const x = setup(),
    send = vi.fn();
  x.live.state = 'listening';
  x.live.session = { sendRealtimeInput: send, close: vi.fn() } as any;
  x.live.message({
    serverContent: { inputTranscription: { text: 'I designed two timers.' } },
  } as any);
  return { ...x, send };
}
it('lets the candidate think and only yields when explicitly requested', () => {
  const { live, send, turn } = capturedAnswer();
  vi.advanceTimersByTime(45000);
  expect(send).not.toHaveBeenCalled();
  expect(live.finishAnswer()).toBe(true);
  expect(live.finishAnswer()).toBe(false);
  expect(send).toHaveBeenCalledWith({ audioStreamEnd: true });
  vi.advanceTimersByTime(9500);
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1][0].text).toMatch(/answer is complete/);
  vi.advanceTimersByTime(16000);
  expect(live.state).toBe('error');
  expect(turn).toHaveBeenCalledTimes(1);
  expect(turn.mock.calls[0][0].text).toBe('I designed two timers.');
});
it('cancels the request when audio arrives', () => {
  const { live, send } = capturedAnswer();
  live.finishAnswer();
  live.message({
    serverContent: {
      modelTurn: {
        parts: [{ inlineData: { data: 'AAA=', mimeType: 'audio/pcm' } }],
      },
    },
  } as any);
  vi.advanceTimersByTime(30000);
  expect(send).toHaveBeenCalledTimes(1);
  expect(live.state).toBe('speaking');
});
it('never nudges after pause or with a muted microphone', () => {
  const { live, send } = capturedAnswer();
  live.audio.muted = true;
  expect(live.finishAnswer()).toBe(false);
  live.audio.muted = false;
  live.finishAnswer();
  live.pause();
  vi.advanceTimersByTime(30000);
  expect(send).toHaveBeenCalledTimes(1);
  expect(live.state).toBe('paused');
});
it('retains one hour of simulated 40 ms send cadence and stops at the budget', async () => {
  vi.useFakeTimers();
  const { live } = setup();
  live.interview.minutes = 60;
  let emit: (b: string) => void = () => {};
  live.audio.open = vi.fn(async (cb) => {
    emit = cb;
  });
  let sent = 0;
  live.connect = vi.fn(async () => {
    live.session = {
      close: vi.fn(),
      sendRealtimeInput: () => {
        sent++;
      },
    } as any;
    live.state = 'listening';
  });
  await live.start();
  for (let second = 0; second < 3600; second++) {
    for (let packet = 0; packet < 25; packet++) emit('AAA=');
    vi.advanceTimersByTime(1000);
  }
  expect(sent).toBe(90000);
  expect(live.state).toBe('ended');
  expect(live.audio.close).toHaveBeenCalledOnce();
  emit('AAA=');
  expect(sent).toBe(90000);
});
