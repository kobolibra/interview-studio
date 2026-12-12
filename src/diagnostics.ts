import { uid, type Interview } from './domain';
import { GoogleGenAI, Modality } from '@google/genai';
import { verifyAssessment } from './assessment';

export function fixture(): Interview {
  const jd = 'Lead cash management solutions for corporate clients.';
  return {
    id: uid(),
    opportunityId: 'benchmark',
    created: Date.now(),
    mode: 'Full Simulation',
    round: 'Hiring Manager',
    pressure: 'Balanced',
    language: 'English',
    feedbackLanguage: 'English',
    minutes: 15,
    turns: [],
    status: 'active',
    rubricVersion: 'bars-1.0',
    selfNotes: '',
    elapsedSeconds: 0,
    snapshot: {
      stories: [],
      opportunity: {
        id: 'benchmark',
        company: 'Private employer',
        role: 'Transaction Banking Manager',
        jd,
        resume: '',
        level: 'Manager',
        domain: 'Banking & transaction banking',
        created: Date.now(),
        sources: [],
        requirements: [
          { id: 'r1', text: jd, quote: jd, kind: 'explicit', confirmed: true },
        ],
      },
    },
  };
}
export async function benchmark(
  voice: boolean,
  progress: (message: string) => void,
) {
  const interview = fixture();
  if (!voice) {
    interview.status = 'ended';
    interview.turns = [
      {
        speaker: 'interviewer',
        text: 'Which action did you take?',
        id: 'q1',
        at: Date.now() - 2000,
      },
      {
        speaker: 'candidate',
        text: 'I mapped reconciliation exceptions, compared two solutions and led a pilot that reduced manual work.',
        id: 'a1',
        at: Date.now(),
      },
    ];
  }
  progress(
    voice
      ? '1 / 3 · Requesting one-use token…'
      : 'Requesting synthetic assessment…',
  );
  const response = await fetch(voice ? '/api/live-token' : '/api/assess', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(voice ? { interview } : interview),
    signal: AbortSignal.timeout(50000),
  });
  if (!response.ok)
    return (
      'HTTP ' +
      response.status +
      ' · ' +
      (response.status === 429
        ? 'Quota reached. No retry.'
        : 'Check model access and gateway settings.')
    );
  const result = await response.json();
  if (!voice) {
    const review = verifyAssessment(result, interview);
    return (
      'Assessment received · ' +
      review.items.filter((i) => i.status === 'assessed').length +
      ' scored items with matching quotes. Calibration untested.'
    );
  }
  if (!result.token?.startsWith('auth_tokens/')) throw Error();
  progress('2 / 3 · Token received. Connecting to ' + result.model + '…');
  const ai = new GoogleGenAI({
    apiKey: result.token,
    httpOptions: { apiVersion: 'v1beta' },
  });
  let frames = 0,
    bytes = 0,
    transcribed = false,
    resumable = false,
    done = false;
  let complete!: (v: string) => void;
  const finished = new Promise<string>((resolve) => (complete = resolve));
  const timer = setTimeout(() => complete('Timeout · No retry.'), 25000);
  const connection = ai.live.connect({
    model: result.model,
    config: {
      responseModalities: [Modality.AUDIO],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      contextWindowCompression: { slidingWindow: {} },
      sessionResumption: {},
    },
    callbacks: {
      onmessage: (m) => {
        const c = m.serverContent;
        if (m.sessionResumptionUpdate?.resumable) resumable = true;
        if (c?.outputTranscription?.text) transcribed = true;
        for (const p of c?.modelTurn?.parts || []) {
          if (
            p.inlineData?.mimeType?.startsWith('audio/pcm') &&
            p.inlineData.data
          ) {
            frames++;
            bytes += atob(p.inlineData.data).length;
          }
        }
        if (c?.turnComplete)
          complete(
            bytes
              ? result.model +
                  ' · PCM received · ' +
                  frames +
                  ' chunks / ' +
                  bytes +
                  ' bytes · transcript ' +
                  transcribed +
                  ' · resume handle ' +
                  resumable +
                  '. Microphone and playback untested.'
              : 'Turn ended without PCM.',
          );
      },
      onclose: (e) => complete('Socket closed · ' + e.code + ' · No retry.'),
      onerror: () => complete('Socket failed · No retry.'),
    },
  });
  const opened = connection
    .then((s) => {
      if (done) {
        s.close();
        return;
      }
      progress('3 / 3 · Connected. Waiting for PCM…');
      s.sendRealtimeInput({
        text: 'Begin the practice interview. Ask the first question.',
      });
    })
    .catch(() => complete('Setup rejected · Check model and network.'));
  try {
    return await finished;
  } finally {
    done = true;
    clearTimeout(timer);
    void opened;
    void connection.then((s) => s.close()).catch(() => {});
  }
}
