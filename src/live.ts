import { describeClose } from './live-close';
import {
  GoogleGenAI,
  Modality,
  type Session,
  type LiveServerMessage,
} from '@google/genai';
import { AudioIO } from './audio';
import { uid, type Interview, type Turn } from './domain';
import { providerInput } from './privacy';

export type LiveState =
  | 'connecting'
  | 'opening'
  | 'listening'
  | 'speaking'
  | 'paused'
  | 'reconnecting'
  | 'error'
  | 'ended';
class GatewayError extends Error {}
export class LiveInterview {
  audio = new AudioIO();
  onAnswer?: (state: 'idle' | 'captured' | 'waiting') => void;
  answerState: 'idle' | 'captured' | 'waiting' = 'idle';
  answerTimer?: ReturnType<typeof setTimeout>;
  answerLimit?: ReturnType<typeof setTimeout>;
  private answerStatus(state: 'idle' | 'captured' | 'waiting') {
    if (state === 'idle') {
      clearTimeout(this.answerTimer);
      clearTimeout(this.answerLimit);
    }
    if (this.answerState !== state) {
      this.answerState = state;
      this.onAnswer?.(state);
    }
  }
  // Only the candidate can explicitly yield the floor. Silence is not consent.
  finishAnswer() {
    if (
      this.stopped ||
      !this.session ||
      this.state !== 'listening' ||
      this.answerState !== 'captured' ||
      this.dropping ||
      this.audio.muted
    )
      return false;
    const generation = this.generation;
    const pending = () =>
      this.generation === generation &&
      !this.stopped &&
      this.answerState === 'waiting';
    this.answerStatus('waiting');
    try {
      this.session.sendRealtimeInput({ audioStreamEnd: true });
    } catch {
      this.fail('Could not end audio input. Transcript retained.');
      return false;
    }
    this.answerTimer = setTimeout(() => {
      if (!pending() || this.pending.interviewer.trim()) return;
      try {
        this.session?.sendRealtimeInput({
          text: 'My answer is complete. Ask the next relevant question now, without repeating the previous question.',
        });
      } catch {
        this.fail('Connection lost after your answer. Transcript retained.');
      }
    }, 9500);
    this.answerLimit = setTimeout(() => {
      if (!pending()) return;
      this.forgetHandle();
      this.fail(
        'No audio reply. Your transcript is saved. Start a fresh connection to continue.',
      );
    }, 25000);
    return true;
  }
  session?: Session;
  state: LiveState = 'paused';
  handle?: string;
  stopped = false;
  generation = 0;
  retries = 0;
  dropping = false;
  draining = false;
  stamp: Partial<Record<Turn['speaker'], number>> = {};
  sent = 0;
  received = 0;
  openedAt = 0;
  openingTimer?: ReturnType<typeof setTimeout>;
  muteTimer?: ReturnType<typeof setTimeout>;
  socketErrorTimer?: ReturnType<typeof setTimeout>;
  rotationTimer?: ReturnType<typeof setTimeout>;
  rotationDue = 0;
  firstDisconnect = '';
  lastRecovery = -Infinity;
  lastInbound?: number;
  serverEvents = 0;
  inputFragments = 0;
  connectedAt?: number;
  consumedHandle?: string;
  continuingAnswer = false;
  recoveryWait?: AbortController;
  cancelRotation() {
    clearTimeout(this.rotationTimer);
    this.rotationTimer = undefined;
    this.rotationDue = 0;
  }
  scheduleRotation(timeLeft?: string) {
    const match = /^(\d+(?:\.\d+)?)s$/.exec(timeLeft || '');
    const delay = match ? Math.max(0, Number(match[1]) * 1000 - 3000) : 0;
    const due = performance.now() + delay;
    if (this.rotationTimer !== undefined && this.rotationDue <= due) return;
    this.cancelRotation();
    const generation = this.generation;
    const rotate = () => {
      if (this.stopped || this.generation !== generation) return;
      this.rotationTimer = undefined;
      // An advisory alone is not enough to abandon a working connection.
      if (!this.handle) return;
      this.firstDisconnect =
        'GoAway ' +
        (match ? Number(match[1]) + 's' : 'unspecified') +
        ' · out ' +
        this.sent +
        ' · in ' +
        this.received;
      void this.reconnect();
    };
    if (delay === 0) {
      rotate();
      return;
    }
    this.rotationDue = due;
    this.rotationTimer = setTimeout(rotate, delay);
  }
  forgetHandle() {
    sessionStorage.removeItem('resume-v2:' + this.interview.id);
    this.handle = undefined;
  }
  closed(code: number, reason: string, resuming: boolean) {
    clearTimeout(this.socketErrorTimer);
    this.socketErrorTimer = undefined;
    const result = describeClose(code, reason, resuming);
    const stage = !this.session
      ? 'setup'
      : this.received
        ? 'conversation'
        : this.sent
          ? 'mic'
          : 'opening';
    const detail = [
      code ? 'WS ' + code : 'Socket error (no close event)',
      result.kind,
      resuming ? 'resume' : 'new',
      stage,
      'out ' + this.sent,
      'in ' + this.received,
      Math.floor((performance.now() - this.openedAt) / 1000) + 's',
      'events ' + this.serverEvents,
      'speechText ' + this.inputFragments,
      'lastRx ' +
        (this.lastInbound === undefined
          ? 'none'
          : Math.round((performance.now() - this.lastInbound) / 1000) + 's'),
      'micMs ' + this.sent * 40,
      'liveMs ' +
        (this.connectedAt === undefined
          ? 0
          : Math.round(performance.now() - this.connectedAt)),
      'checkpoint ' + (this.handle ? 'yes' : 'no'),
    ].join(' · ');
    const rejectedSetup =
      resuming &&
      stage === 'setup' &&
      code === 1008 &&
      result.kind === 'policy';
    if (result.kind === 'resume' || rejectedSetup) this.forgetHandle();
    const first = this.firstDisconnect
      ? ' · prior ' + this.firstDisconnect
      : '';
    if (result.kind === 'transport' && this.session && this.retries < 8) {
      const hasHistory = !!(
        this.history.length ||
        this.pending.interviewer.trim() ||
        this.pending.candidate.trim()
      );
      // A recovered socket that failed before model audio must not cascade
      // into another resume handshake. Use the consented transcript once.
      const transcript =
        hasHistory &&
        (resuming ||
          !this.received ||
          !this.handle ||
          performance.now() - this.openedAt < 60000 ||
          !!this.pending.candidate.trim());
      if (transcript) this.forgetHandle();
      if (performance.now() - this.lastRecovery < 30000) {
        this.fail(
          'Connection dropped again. Automatic recovery paused. [' +
            detail +
            first +
            ']',
        );
        return;
      }
      if (code !== 1013 && (transcript || this.handle)) {
        this.firstDisconnect = detail;
        this.lastRecovery = performance.now();
        void this.reconnect(transcript);
        return;
      }
    }
    const message = rejectedSetup
      ? 'Resume handshake rejected. Saved transcript retained. Start a fresh connection when ready.'
      : result.message;
    this.fail(message + ' [' + detail + first + ']');
  }
  onCaption?: (speaker: Turn['speaker'], text: string) => void;
  pending = { candidate: '', interviewer: '' };
  history: Turn[];
  replay?: Turn;
  timer?: ReturnType<typeof setTimeout>;
  responseStart?: { at: number; event: string };
  metrics: { event: string; ms: number }[] = [];
  constructor(
    public interview: Interview,
    public onState: (s: LiveState, message?: string) => void,
    public onTurn: (t: Turn) => void,
  ) {
    this.metrics = [...(interview.timings ?? [])];
    this.history = interview.turns.slice(-6);
    // The previous release could retain a rejected handle indefinitely.
    sessionStorage.removeItem('resume:' + interview.id);
    this.handle =
      sessionStorage.getItem('resume-v2:' + interview.id) || undefined;
    if (this.handle) this.firstDisconnect = 'manual resume';
    this.audio.onDrained = () => {
      if (this.draining && !this.stopped && this.state === 'speaking') {
        this.draining = false;
        this.setState('listening');
      }
    };
    this.audio.onLost = () =>
      this.fail('Microphone disconnected. Check your device before resuming.');
  }
  setState(s: LiveState, message?: string) {
    this.state = s;
    this.onState(s, message);
  }
  fail(message: string) {
    if (this.stopped) return;
    this.pause();
    this.setState('error', message);
  }
  async start() {
    const remaining =
      this.interview.minutes * 60 - this.interview.elapsedSeconds;
    if (remaining <= 0) {
      this.setState('ended');
      return;
    }
    this.stopped = false;
    this.setState('connecting');
    try {
      await this.audio.open((data) => {
        if (
          this.answerState !== 'waiting' &&
          (this.state === 'listening' || this.state === 'speaking')
        ) {
          try {
            this.session?.sendRealtimeInput({
              audio: { data, mimeType: 'audio/pcm;rate=16000' },
            });
            this.sent++;
          } catch {
            this.fail('Audio connection lost. Resume when online.');
          }
        }
      });
      if (this.stopped) return;
      this.timer = setTimeout(() => this.stop(), remaining * 1000);
      await this.connect();
    } catch (e) {
      this.fail(
        e instanceof GatewayError
          ? e.message
          : e instanceof DOMException && e.name === 'NotAllowedError'
            ? 'Allow microphone access in browser settings.'
            : 'Microphone or voice connection unavailable. Check your device and network.',
      );
    }
  }
  async connect() {
    const generation = ++this.generation;
    const requestedHandle = this.handle;
    const resuming = !!requestedHandle;
    this.connectedAt = this.lastInbound = undefined;
    this.serverEvents = this.inputFragments = 0;
    this.sent = this.received = 0;
    this.openedAt = performance.now();
    const response = await fetch('/api/live-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interview: providerInput(
          { ...this.interview, turns: this.history },
          'live',
          !!this.handle,
        ),
        resumeHandle: this.handle,
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok)
      throw new GatewayError(
        response.status === 429
          ? 'Free quota reached. No automatic retry.'
          : response.status === 401
            ? 'Session expired. Sign in again.'
            : 'Voice gateway unavailable. Check the model and free access in Settings.',
      );
    const { token, model } = await response.json();
    if (this.stopped || generation !== this.generation) return;
    if (
      typeof token !== 'string' ||
      !token.startsWith('auth_tokens/') ||
      typeof model !== 'string'
    )
      throw new GatewayError('Invalid gateway response.');
    const ai = new GoogleGenAI({
      apiKey: token,
      httpOptions: { apiVersion: 'v1beta' },
    });
    this.replay = this.handle ? this.history.at(-1) : undefined;
    this.dropping = false;
    const deadline = setTimeout(() => {
      if (generation === this.generation)
        this.fail('Voice setup timed out. Check the network and model.');
    }, 15000);
    try {
      const session = await ai.live.connect({
        model,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          contextWindowCompression: { slidingWindow: {} },
          sessionResumption: this.handle ? { handle: this.handle } : {},
        },
        callbacks: {
          onmessage: (m) => {
            if (generation === this.generation) this.message(m);
          },
          onerror: () => {
            if (generation !== this.generation) return;
            // Browser error events omit the close code. Wait briefly for close.
            clearTimeout(this.socketErrorTimer);
            this.socketErrorTimer = undefined;
            this.socketErrorTimer = setTimeout(() => {
              if (generation === this.generation) this.closed(0, '', resuming);
            }, 1500);
          },
          onclose: (e) => {
            if (generation !== this.generation || this.stopped) return;
            this.closed(e.code, e.reason || '', resuming);
          },
        },
      });
      if (this.stopped || generation !== this.generation) {
        session.close();
        return;
      }
      this.session = session;
      this.connectedAt = performance.now();
      this.consumedHandle = requestedHandle;
      if (requestedHandle && this.handle === requestedHandle)
        this.forgetHandle();
      if (
        resuming ||
        this.continuingAnswer ||
        this.history.at(-1)?.speaker === 'interviewer'
      ) {
        // The last question is still outstanding. Don't ask a second question.
        // Recent conversation is already included in the constrained prompt.
        this.setState('listening');
      } else {
        // Match the verified text opener. Drop pre-roll instead of uploading
        // background audio over the opening instruction.
        this.setState('opening');
        this.openingTimer = setTimeout(() => {
          if (generation === this.generation && this.state === 'opening')
            this.fail(
              'No opening audio received within 20 seconds. [opening · out 0 · in 0]',
            );
        }, 20000);
        session.sendRealtimeInput({
          text: this.history.length
            ? 'Continue from the recent conversation. Ask one new follow-up.'
            : 'Begin the practice interview. Ask the first question.',
        });
      }
    } catch (error) {
      if (
        generation !== this.generation ||
        this.stopped ||
        this.socketErrorTimer !== undefined
      )
        return;
      throw error;
    } finally {
      clearTimeout(deadline);
    }
  }
  message(m: LiveServerMessage) {
    this.serverEvents++;
    this.lastInbound = performance.now();
    const update = m.sessionResumptionUpdate;
    if (update?.resumable === false) this.forgetHandle();
    if (
      update?.resumable &&
      update.newHandle &&
      update.newHandle !== this.consumedHandle
    ) {
      this.handle = update.newHandle;
      sessionStorage.setItem('resume-v2:' + this.interview.id, this.handle);
    }
    const c = m.serverContent;
    if (c?.interrupted) {
      this.metrics.push({
        event: 'server-interruption-to-clear',
        ms: this.audio.interrupt(),
      });
      this.flush();
      this.dropping = false;
      this.setState('listening');
    }
    if (c?.inputTranscription?.text) {
      this.inputFragments++;
      if (
        this.answerState === 'idle' &&
        this.state === 'listening' &&
        c.inputTranscription.text.trim()
      )
        this.answerStatus('captured');
      if (this.state !== 'speaking')
        this.responseStart = {
          at: performance.now(),
          event: 'input-caption-to-queue',
        };
      this.stamp.candidate ??= Date.now();
      this.pending.candidate += c.inputTranscription.text;
      this.onCaption?.('candidate', this.pending.candidate);
    }
    if (!this.dropping && !c?.interrupted) {
      if (c?.outputTranscription?.text) {
        this.stamp.interviewer ??= Date.now();
        this.pending.interviewer += c.outputTranscription.text;
        this.onCaption?.('interviewer', this.pending.interviewer);
      }
      for (const part of c?.modelTurn?.parts || []) {
        if (
          part.inlineData?.data &&
          part.inlineData.mimeType?.startsWith('audio/pcm')
        ) {
          clearTimeout(this.openingTimer);
          this.draining = false;
          this.received++;
          this.answerStatus('idle');
          try {
            const delay = this.audio.play(part.inlineData.data);
            if (
              this.responseStart &&
              typeof delay === 'number' &&
              Number.isFinite(delay)
            ) {
              this.metrics.push({
                event: this.responseStart.event,
                ms: Math.max(
                  0,
                  performance.now() - this.responseStart.at + delay * 1000,
                ),
              });
              this.responseStart = undefined;
            }
          } catch {
            this.fail(
              'Cannot play the received audio. Check your output device.',
            );
            return;
          }
          if (this.state !== 'speaking') this.setState('speaking');
        }
      }
    }
    if (c?.turnComplete) {
      this.responseStart = undefined;
      if (this.state === 'opening' && !this.received) {
        this.fail('Opening turn ended without audio. [opening · out 0 · in 0]');
        return;
      }
      this.flush();
      this.dropping = false;
      this.draining = this.audio.queue.size > 0;
      this.setState(this.draining ? 'speaking' : 'listening');
    }
    if (m.goAway) this.scheduleRotation(m.goAway.timeLeft);
  }
  flush() {
    this.onCaption?.('interviewer', '');
    const speakers: Turn['speaker'][] = ['candidate', 'interviewer'];
    speakers.sort(
      (a, b) => (this.stamp[a] ?? Infinity) - (this.stamp[b] ?? Infinity),
    );
    for (const speaker of speakers) {
      const at = this.stamp[speaker] ?? Date.now();
      delete this.stamp[speaker];
      const text = this.pending[speaker].trim();
      this.pending[speaker] = '';
      if (!text) continue;
      const replay = this.replay;
      this.replay = undefined;
      if (replay?.speaker === speaker && text === replay.text) continue;
      const turn = { id: uid(), speaker, text, at };
      this.history = [...this.history.slice(-5), turn];
      this.onTurn(turn);
    }
  }
  async reconnect(fromTranscript = false) {
    if (this.stopped || this.state === 'reconnecting') return;
    if ((!fromTranscript && !this.handle) || this.retries++ >= 8) {
      this.fail('Recovery stopped. Resume manually.');
      return;
    }
    clearTimeout(this.openingTimer);
    clearTimeout(this.socketErrorTimer);
    this.socketErrorTimer = undefined;
    this.cancelRotation();
    const submitted = this.answerState === 'waiting';
    this.answerStatus('idle');
    this.responseStart = undefined;
    this.setState('reconnecting');
    this.generation++;
    this.continuingAnswer =
      fromTranscript &&
      !submitted &&
      !!this.pending.candidate.trim() &&
      !this.pending.interviewer.trim();
    this.flush();
    if (fromTranscript) this.forgetHandle();
    this.session?.close();
    this.session = undefined;
    if (!fromTranscript) this.audio.interrupt();
    await new Promise((r) =>
      setTimeout(r, Math.min(500 * 2 ** this.retries, 4000)),
    );
    if (this.stopped) return;
    if (globalThis.navigator?.onLine === false) {
      const wait = (this.recoveryWait = new AbortController());
      await new Promise<void>((resolve) => {
        const done = () => wait.abort();
        const timer = setTimeout(done, 30000);
        wait.signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            window.removeEventListener('online', done);
            resolve();
          },
          { once: true },
        );
        window.addEventListener('online', done);
        if (navigator.onLine) done();
      });
      this.recoveryWait = undefined;
      if (this.stopped) return;
      if (!navigator.onLine)
        return this.fail(
          'Still offline. Transcript retained. Resume when online.',
        );
    }
    try {
      await this.connect();
    } catch (error) {
      this.fail(
        error instanceof GatewayError
          ? error.message
          : 'Session recovery failed. Resume manually.',
      );
    }
  }
  sendTyped(raw: string) {
    const text = raw.trim();
    if (
      !text ||
      text.length > 2000 ||
      this.stopped ||
      !this.session ||
      this.state !== 'listening' ||
      !this.audio.muted ||
      this.dropping
    )
      return false;
    try {
      this.session.sendRealtimeInput({ text });
      this.responseStart = { at: performance.now(), event: 'typed-to-queue' };
    } catch {
      this.fail('Could not send. Your draft is retained.');
      return false;
    }
    this.answerStatus('idle');
    this.flush();
    const turn: Turn = {
      id: uid(),
      at: Date.now(),
      speaker: 'candidate',
      text,
    };
    this.history = [...this.history.slice(-5), turn];
    this.onTurn(turn);
    return true;
  }
  interrupt() {
    this.dropping = this.state === 'speaking' && !this.draining;
    this.draining = false;
    this.metrics.push({
      event: 'manual-interruption-to-clear',
      ms: this.audio.interrupt(),
    });
    this.setState('listening');
  }
  mute(value: boolean) {
    this.audio.muted = value;
    clearTimeout(this.muteTimer);
    if (value) {
      try {
        if (this.sent)
          this.session?.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        this.fail('Connection lost while muting.');
        return;
      }
      this.muteTimer = setTimeout(() => {
        if (this.audio.muted && !this.stopped) {
          this.pause();
          this.onState(
            'paused',
            'Paused after 90 seconds on mute. Resume when ready.',
          );
        }
      }, 90000);
    }
  }
  pause() {
    if (this.stopped) return;
    this.cancelRotation();
    this.answerStatus('idle');
    this.stopped = true;
    this.recoveryWait?.abort();
    this.generation++;
    this.session?.close();
    this.audio.close();
    this.flush();
    clearTimeout(this.timer);
    clearTimeout(this.muteTimer);
    clearTimeout(this.openingTimer);
    clearTimeout(this.socketErrorTimer);
    this.socketErrorTimer = undefined;
    this.setState('paused');
  }
  stop() {
    this.pause();
    sessionStorage.removeItem('resume-v2:' + this.interview.id);
    this.handle = undefined;
    this.setState('ended');
  }
}
