import { reviewSignals } from './director';
import { uid, type Interview, type Turn } from './domain';
export function ReviewGuide({
  i,
  retry,
}: {
  i: Interview;
  retry: (q: Turn) => void;
}) {
  const zh = i.feedbackLanguage === '中文';
  if (!i.turns.some((t) => t.speaker === 'candidate')) return null;
  const cues = reviewSignals(i.turns, zh);
  const questions = reviewSignals(i.turns, i.language === '中文');
  const index = cues.findIndex(
    (c, n) =>
      !c.turn &&
      !i.turns.some(
        (t) => t.speaker === 'interviewer' && t.text === questions[n].question,
      ),
  );
  const next = cues[index];
  return (
    <section className="reviewGuide">
      <div className="eyebrow">
        {zh ? '本地复盘 · 未评分' : 'LOCAL REVIEW · UNSCORED'}
      </div>
      <h2>
        {next
          ? zh
            ? '下一次追问'
            : 'Next question'
          : zh
            ? '回看你的回答'
            : 'Review your answers'}
      </h2>
      {next && (
        <>
          <p className="nextProbe">{next.question}</p>
          <button
            onClick={() =>
              retry({
                id: uid(),
                at: Date.now(),
                speaker: 'interviewer',
                text: questions[index].question,
              })
            }
          >
            {zh ? '练习这道追问' : 'Practise this follow-up'}
          </button>
        </>
      )}
      <p className="muted">
        {zh
          ? '按关键词定位原句，不能判断回答质量。未匹配也可能是表达方式不同。'
          : 'Keyword matches link to your words. Wording can vary. These are prompts for reflection, not scores.'}
      </p>
      {cues
        .filter((c) => c !== next)
        .map((c) => (
          <div className="signalRow" key={c.label}>
            <strong>{c.label}</strong>
            {c.turn ? (
              <a href={'#' + c.turn.id}>“{c.quote}”</a>
            ) : (
              <span>
                {zh ? '未匹配 · ' : 'No match · '}
                {c.question}
              </span>
            )}
          </div>
        ))}
    </section>
  );
}
