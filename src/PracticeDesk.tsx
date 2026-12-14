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
  const pending = sessions.find((s) => s.status !== 'ended');
  const latest = pending ?? sessions.find((s) => s.opportunityId === op.id);
  const target = latest?.snapshot.opportunity ?? op;
  const n = zh ? 1 : 0;
  const lines = target.requirements.filter(
    (r) => r.confirmed && r.kind === 'explicit' && target.jd.includes(r.quote),
  );
  const last = latest?.turns.filter((t) => t.speaker === 'interviewer').at(-1);
  const answer = latest?.turns.filter((t) => t.speaker === 'candidate').at(-1);
  const q = pending
    ? last?.text
    : latest && answer
      ? (latest.prepared?.design.stages.find(
          (s) => !latest.turns.some((t) => t.text === s.challenge),
        )?.challenge ??
        (latest.prepared
          ? undefined
          : probe(latest, answer.text, zh)?.question))
      : undefined;
  return (
    <section className="desk">
      <div>
        <span className="eyebrow">
          {pending
            ? zh
              ? '继续上次面试'
              : 'IN PROGRESS'
            : latest
              ? zh
                ? '最近复盘'
                : 'LAST SESSION'
              : zh
                ? '当前岗位'
                : 'CURRENT ROLE'}
        </span>
        <h2>{target.role}</h2>
        <p>
          {target.company} ·{' '}
          {latest?.prepared?.design.jobFunction ??
            mandate(target)?.label[n] ??
            target.domain}
        </p>
        <button className="primary" onClick={() => open(latest)}>
          {pending
            ? zh
              ? '继续训练'
              : 'Resume session'
            : latest
              ? zh
                ? '查看复盘'
                : 'Review session'
              : zh
                ? '开始训练'
                : 'Enter the studio'}
        </button>
      </div>
      <div>
        <span className="eyebrow">
          {q
            ? pending
              ? zh
                ? '最近一问'
                : 'LAST QUESTION'
              : zh
                ? '建议追问'
                : 'PRACTICE NEXT'
            : zh
              ? '岗位原文'
              : 'ROLE EVIDENCE'}
        </span>
        <p>
          {q ??
            latest?.prepared?.documents.jd.split(/\n/)[0] ??
            lines[0]?.quote ??
            (zh
              ? '先在目标岗位中确认一条关键职责。'
              : 'Confirm a responsibility in Opportunities to ground your next interview.')}
        </p>
        <small>
          {latest?.prepared
            ? latest.prepared.design.stages.length +
              (zh ? ' 个阶段' : ' stages')
            : lines.length +
              (zh ? ' 条已确认职责' : ' confirmed requirements')}{' '}
          · {latest?.turns.filter((t) => t.speaker === 'candidate').length ?? 0}{' '}
          {zh ? '次作答' : 'answers'}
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
