import { uid, type Interview } from './domain';
import { GoogleGenAI, Modality } from '@google/genai';
import { assessmentFailure, verifyAssessment } from './assessment';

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
  zh = false,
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
      : zh ? '正在请求虚构样本评估…' : 'Requesting synthetic assessment…',
  );
  const response = await fetch(voice ? '/api/live-token' : '/api/assess', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(voice ? { interview } : interview),
    signal: AbortSignal.timeout(50000),
  });
  if (!voice && response.status === 502) {
    const failure = await response.json().catch(() => null);
    return 'HTTP 502 · ' + assessmentFailure(failure?.stage, zh) +
      (zh ? '未保存评分，未自动重试。' : ' No score saved. No automatic retry.');
  }
  if (!response.ok)
    return (
      'HTTP ' +
      response.status +
      ' · ' +
      (response.status === 429
        ? (zh ? '额度受限，未重试。' : 'Quota reached. No retry.')
        : voice ? 'Check model access and gateway settings.'
        : zh ? '评估不可用，未保存评分，原因未确定。' : 'Assessment unavailable. No score saved. Cause not determined.')
    );
  const result = await response.json();
  if (!voice) {
    const review = verifyAssessment(result, interview);
    const count = review.items.filter((i) => i.status === 'assessed').length;
    if (zh) return count
      ? count + ' 项已评分，引文与原答匹配。评分校准尚未验证。'
      : review.items.length + ' 项均未评估或证据不足，无评分。评分校准尚未验证。';
    return count
      ? count + ' scored items with matching quotes. Calibration untested.'
      : 'No scores · ' + review.items.length + ' items unassessed or lacking evidence. Calibration untested.';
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
