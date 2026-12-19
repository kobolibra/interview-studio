import type { Interview, Opportunity, Turn } from './domain';
import { mandate, probe } from './mandate';
export function PracticeDesk({
  op,
  sessions,
  zh,
  open,
}: {
  op: Opportunity;
  sessions: Interview[];
  zh: boolean;
  open: (s?: Interview) => void;
}) {
  const latest = sessions.find(s => s.opportunityId === op.id && s.status === 'ended');
  if (!latest) return null;
  const target = latest.snapshot.opportunity;
  const n = zh ? 1 : 0;
  const answer = latest.turns.filter(t => t.speaker === 'candidate').at(-1);
  const count = latest.turns.filter(t => t.speaker === 'candidate' && t.text.trim()).length;
  const q = answer && !latest.prepared ? probe(latest, answer.text, zh)?.question : undefined;
  return (
    <section className="desk">
      <div>
        <span className="eyebrow">
          {zh ? '最近复盘' : 'LAST SESSION'}
        </span>
        <h2>{target.role}</h2>
        <p>
          {target.company} ·{' '}
          {latest?.prepared?.design.jobFunction ??
            mandate(target)?.label[n] ??
            (zh && target.domain === 'General professional' ? '通用岗位' : target.domain)}
        </p>
        <button className="primary" onClick={() => open(latest)}>
          {zh ? '查看复盘' : 'Review session'}
        </button>
      </div>
      <div>
        <span className="eyebrow">
          {q ? (zh ? '建议追问' : 'PRACTICE NEXT') : (zh ? '最近作答' : 'LAST ANSWER')}
        </span>
        <p>{q ?? answer?.text ?? (zh ? '这场训练没有作答。' : 'No answer recorded.')}</p>
        <small>
          {new Date(latest.created).toLocaleDateString(zh ? 'zh-CN' : 'en-GB')} · {count}
          {zh ? ' 次作答' : count === 1 ? ' answer' : ' answers'}
        </small>
      </div>
    </section>
  );
}
export function ResponseNotes({
  i,
  retry,
}: {
  i: Interview;
  retry: (t: Turn) => void;
}) {
  const zh = i.feedbackLanguage === '中文';
  if (!mandate(i.snapshot.opportunity)) return null;
  const seen = new Set<string>();
  const items = i.turns
    .filter((t) => t.speaker === 'candidate')
    .flatMap((t) => {
      const follow = probe(i, t.text, zh);
      const question = probe(i, t.text, i.language === '中文')?.question;
      if (!follow || !question || seen.has(question)) return [];
      seen.add(question);
      return [{ t, follow: { ...follow, question } }];
    })
    .slice(0, 3);
  if (!items.length) return null;
  return (
    <section className="reviewGuide">
      <div className="eyebrow">
        {zh ? '岗位专项 · 本地规则建议' : 'ROLE REVIEW · RULE-BASED'}
      </div>
      <h2>{mandate(i.snapshot.opportunity)?.label[zh ? 1 : 0]}</h2>
      {items.map(({ t, follow }) => (
        <article className="probe" key={t.id}>
          <strong>{follow.reason}</strong>
          <a href={'#' + t.id}>
            “{t.text.slice(0, 180)}
            {t.text.length > 180 ? '…' : ''}”
          </a>
          <p>{follow.question}</p>
          <button
            onClick={() =>
              retry({ ...t, speaker: 'interviewer', text: follow.question })
            }
          >
            {zh ? '练习这道追问' : 'Practice this probe'}
          </button>
        </article>
      ))}
    </section>
  );
}
