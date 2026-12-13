import type { Interview } from './domain';
export function distribution(values: number[]) {
  const sorted = values
    .filter((v) => Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);
  if (!sorted.length) return;
  const p = (fraction: number) =>
    Math.round(sorted[Math.ceil(sorted.length * fraction) - 1]);
  return {
    n: sorted.length,
    median: p(0.5),
    p95: sorted.length >= 20 ? p(0.95) : undefined,
  };
}
export function VoiceReport({ session }: { session: Interview }) {
  const zh = session.feedbackLanguage === '中文';
  const rows = [
    [
      'input-caption-to-queue',
      'Last input caption → scheduled audio',
      '末段输入字幕至音频排程',
    ],
    ['typed-to-queue', 'Typed send → scheduled audio', '文字发送至音频排程'],
    [
      'manual-interruption-to-clear',
      'Stop button → queue cleared',
      '手动停止至清空队列',
    ],
    [
      'server-interruption-to-clear',
      'Interruption event → queue cleared',
      '收到打断事件至清空队列',
    ],
  ]
    .map(([event, en, cn]) => ({
      label: zh ? cn : en,
      d: distribution(
        (session.timings ?? [])
          .filter((m) => m.event === event)
          .map((m) => m.ms),
      ),
    }))
    .filter((r) => r.d);
  if (!rows.length) return null;
  return (
    <details className="reviewGuide">
      <summary>{zh ? '本次语音诊断' : 'Voice diagnostics'}</summary>
      <p className="muted">
        {zh
          ? '浏览器内部计时，无法测量真实停声、扬声器首音或网络往返。每组至少 20 个样本才显示 P95。'
          : 'Browser timings exclude physical speech boundaries and speaker output. P95 requires 20 samples per measure.'}
      </p>
      {rows.map(
        ({ label, d }) =>
          d && (
            <div className="signalRow" key={label}>
              <strong>{label}</strong>
              <span>
                n = {d.n} · P50 {d.median} ms{' '}
                {d.p95 !== undefined ? '· P95 ' + d.p95 + ' ms' : ''}
              </span>
            </div>
          ),
      )}
    </details>
  );
}
