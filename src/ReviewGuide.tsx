import { reviewSignals } from './director';
import type { Interview, Opportunity, Story } from './domain';
export function ReviewGuide({ i }: { i: Interview }) {
  const zh = i.feedbackLanguage === '中文';
  if (!i.turns.some((t) => t.speaker === 'candidate')) return null;
  const cues = reviewSignals(i.turns, zh);
  const next = cues.find((c) => !c.turn);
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
      {next && <p className="nextProbe">{next.question}</p>}
      <p className="muted">
        {zh
          ? '按关键词定位原句，不能判断回答质量。未匹配也可能是表达方式不同。'
          : 'Keyword matches link to your words. Wording can vary. These are prompts for reflection, not scores.'}
      </p>
      {cues.map((c) => (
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
export function Preparation({
  op,
  stories,
  zh,
}: {
  op: Opportunity;
  stories: Story[];
  zh: boolean;
}) {
  const rows = op.requirements.filter(
    (r) => r.confirmed && r.kind === 'explicit' && op.jd.includes(r.quote),
  );
  const linked = stories.filter(
    (s) => s.confirmed && s.action.trim() && s.result.trim(),
  );
  const missing = rows.filter((r) => !linked.some((s) => s.id === r.storyId));
  if (!rows.length) return null;
  return (
    <section className="prepBrief">
      <div className="eyebrow">
        {zh ? '岗位准备' : 'ROLE BRIEF'} · {op.level}
      </div>
      <h3>{zh ? '证据核对' : 'Evidence check'}</h3>
      <p>
        {zh
          ? '已确认要求 ' +
            rows.length +
            ' 条，尚需核对 ' +
            missing.length +
            ' 条。'
          : rows.length + ' confirmed · ' + missing.length + ' to review'}
      </p>
      {missing.length > 0 && (
        <>
          <blockquote>{missing[0].quote}</blockquote>
          <p>
            {zh
              ? '为这条要求关联有个人行动和结果的已确认经历。'
              : 'Link a confirmed story with your own action and its result.'}
          </p>
        </>
      )}
      <small>
        {zh
          ? '仅检查关联与字段完整性，不判断岗位匹配度。'
          : 'Checks links and field completeness only. Relevance needs your review.'}
      </small>
    </section>
  );
}
