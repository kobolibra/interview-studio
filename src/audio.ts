export class AudioIO {
  onDrained?: () => void;
  onLost?: () => void;
  context?: AudioContext;
  stream?: MediaStream;
  capture?: AudioWorkletNode;
  source?: MediaStreamAudioSourceNode;
  silent?: GainNode;
  queue = new Set<AudioBufferSourceNode>();
  next = 0;
  muted = false;
  async open(onPCM: (data: string) => void) {
    const context = new AudioContext();
    this.context = context;
    try {
      await context.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (this.context !== context) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream
        .getAudioTracks()
        .forEach((t) => (t.onended = () => this.onLost?.()));
      await context.audioWorklet.addModule('/capture-worklet.js');
      if (this.context !== context) return;
      this.source = this.context.createMediaStreamSource(this.stream);
      this.capture = new AudioWorkletNode(this.context, 'pcm-capture');
      this.silent = this.context.createGain();
      this.silent.gain.value = 0;
      this.capture.port.onmessage = (e) => {
        if (this.context === context && !this.muted) {
          const bytes = new Uint8Array(e.data);
          let binary = '';
          for (const b of bytes) binary += String.fromCharCode(b);
          onPCM(btoa(binary));
        }
      };
      this.source.connect(this.capture);
      this.capture.connect(this.silent);
      this.silent.connect(this.context.destination);
    } catch (e) {
      this.close();
      throw e;
    }
  }
  play(data: string, rate = 24000) {
    if (!this.context) return;
    const raw = atob(data);
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    const buffer = this.context.createBuffer(
      1,
      Math.floor(bytes.length / 2),
      rate,
    );
    const out = buffer.getChannelData(0);
    for (let i = 0; i < out.length; i++)
      out[i] = view.getInt16(i * 2, true) / 32768;
    const node = this.context.createBufferSource();
    node.buffer = buffer;
    node.connect(this.context.destination);
    const start = Math.max(this.context.currentTime + 0.01, this.next);
    node.start(start);
    this.next = start + buffer.duration;
    this.queue.add(node);
    node.onended = () => {
      if (this.queue.delete(node) && !this.queue.size) this.onDrained?.();
    };
    return start - this.context.currentTime;
  }
  interrupt() {
    const t = performance.now();
    for (const node of this.queue) {
      try {
        node.stop();
        node.disconnect();
      } catch {}
    }
    this.queue.clear();
    this.next = 0;
    return performance.now() - t;
  }
  close() {
    this.interrupt();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.source?.disconnect();
    this.capture?.disconnect();
    this.silent?.disconnect();
    const context = this.context;
    this.context = undefined;
    if (context && context.state !== 'closed')
      void context.close().catch(() => {});
  }
}
