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
  session?: Session;
  state: LiveState = 'paused';
  handle?: string;
  stopped = false;
  generation = 0;
  retries = 0;
  dropping = false;
  sent = 0;
  received = 0;
  openedAt = 0;
  openingTimer?: ReturnType<typeof setTimeout>;
  muteTimer?: ReturnType<typeof setTimeout>;
  socketErrorTimer?: ReturnType<typeof setTimeout>;
  forgetHandle() {
    sessionStorage.removeItem('resume:' + this.interview.id);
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
      'WS ' + code,
      result.kind,
      resuming ? 'resume' : 'new',
      stage,
      'out ' + this.sent,
      'in ' + this.received,
      Math.floor((performance.now() - this.openedAt) / 1000) + 's',
    ].join(' · ');
    if (result.kind === 'resume') this.forgetHandle();
    if (
      result.kind === 'transport' &&
      this.session &&
      this.handle &&
      this.retries < 8
    ) {
      void this.reconnect();
      return;
    }
    this.fail(result.message + ' [' + detail + ']');
  }
  pending = { candidate: '', interviewer: '' };
  history: Turn[];
  replay?: Turn;
  timer?: ReturnType<typeof setTimeout>;
  metrics: { event: string; ms: number }[] = [];
  constructor(
    public interview: Interview,
    public onState: (s: LiveState, message?: string) => void,
    public onTurn: (t: Turn) => void,
  ) {
    this.history = interview.turns.slice(-6);
    this.handle = sessionStorage.getItem('resume:' + interview.id) || undefined;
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
        if (this.state === 'listening' || this.state === 'speaking') {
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
    const resuming = !!this.handle;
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
              if (generation === this.generation)
                this.closed(1006, '', resuming);
            }, 500);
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
      if (resuming) {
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
    const update = m.sessionResumptionUpdate;
    if (update?.resumable && update.newHandle) {
      this.handle = update.newHandle;
      sessionStorage.setItem('resume:' + this.interview.id, this.handle);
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
    if (c?.inputTranscription?.text)
      this.pending.candidate += c.inputTranscription.text;
    if (!this.dropping && !c?.interrupted) {
      if (c?.outputTranscription?.text)
        this.pending.interviewer += c.outputTranscription.text;
      for (const part of c?.modelTurn?.parts || []) {
        if (
          part.inlineData?.data &&
          part.inlineData.mimeType?.startsWith('audio/pcm')
        ) {
          clearTimeout(this.openingTimer);
          this.received++;
          try {
            this.audio.play(part.inlineData.data);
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
      if (this.state === 'opening' && !this.received) {
        this.fail('Opening turn ended without audio. [opening · out 0 · in 0]');
        return;
      }
      this.flush();
      this.dropping = false;
      this.setState('listening');
    }
    if (m.goAway) void this.reconnect();
  }
  flush() {
    for (const speaker of ['candidate', 'interviewer'] as const) {
      const text = this.pending[speaker].trim();
      this.pending[speaker] = '';
      if (!text) continue;
      const replay = this.replay;
      this.replay = undefined;
      if (replay?.speaker === speaker && text === replay.text) continue;
      const turn = { id: uid(), speaker, text, at: Date.now() };
      this.history = [...this.history.slice(-5), turn];
      this.onTurn(turn);
    }
  }
  async reconnect() {
    if (this.stopped || this.state === 'reconnecting') return;
    if (!this.handle || this.retries++ >= 8) {
      this.fail('Recovery stopped. Resume manually.');
      return;
    }
    clearTimeout(this.openingTimer);
    clearTimeout(this.socketErrorTimer);
    this.socketErrorTimer = undefined;
    this.setState('reconnecting');
    this.generation++;
    this.flush();
    this.session?.close();
    this.session = undefined;
    this.audio.interrupt();
    await new Promise((r) =>
      setTimeout(r, Math.min(500 * 2 ** this.retries, 4000)),
    );
    if (this.stopped) return;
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
  interrupt() {
    this.dropping = this.state === 'speaking';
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
    this.stopped = true;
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
    sessionStorage.removeItem('resume:' + this.interview.id);
    this.handle = undefined;
    this.setState('ended');
  }
}
