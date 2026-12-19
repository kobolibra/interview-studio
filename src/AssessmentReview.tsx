import type { Assessment } from './assessment';
import type { Interview, Turn } from './domain';
import { planRequirements } from './blueprint';

type Item = Assessment['items'][number];
type Citation = Item['evidence'][number];

export function groupAssessment(items: Item[]) {
  const groups = new Map<string, {
    title: string;
    requirementId: string | null;
    evidence: Citation[];
    rows: { item: Item; refs: number[] }[];
  }>();
  for (const item of items) {
    // Identical titles from different JD lines/stages are not interchangeable.
    const key = JSON.stringify([item.requirementId, item.competency]);
    if (!groups.has(key)) groups.set(key, {
      title: item.competency, requirementId: item.requirementId, evidence: [], rows: [],
    });
    const group = groups.get(key)!;
    const refs = item.evidence.map(e => {
      const index = group.evidence.findIndex(x => x.turnId === e.turnId && x.quote === e.quote);
      return index < 0 ? group.evidence.push(e) : index + 1;
    });
    group.rows.push({ item, refs: [...new Set(refs)] });
  }
  return [...groups.values()];
}

export function questionFor(turns: Turn[], id: string) {
  const index = turns.findIndex(turn => turn.id === id && turn.speaker === 'candidate');
  if (index < 1) return;
  return turns.slice(0, index).reverse().find(turn => turn.speaker === 'interviewer');
}

export function AssessmentReview({ assessment, session, zh, rehearse }: {
  assessment: Assessment; session: Interview; zh: boolean; rehearse: (q: Turn) => void;
}) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const requirements = session.prepared ? planRequirements(session.prepared) : session.snapshot.opportunity.requirements;
  const labels = {
    content: t('Content', '回答内容'),
    'professional-judgment': t('Professional judgment', '专业判断'),
    communication: t('Communication', '表达与结构'),
    'challenge-handling': t('Handling challenges', '应对追问'),
  };
  const scored = assessment.items.filter(item => item.status === 'assessed').length;
  return <section className="assessment">
    <h2>{t('Evidence assessment', '证据评估')}</h2>
    <p>{scored} / {assessment.items.length} {t('items scored · Other items have no score.', '项已评分 · 其余项目无分数。')}</p>
    <p>{assessment.summary}</p>
    {groupAssessment(assessment.items).map((group, n) => {
      const source = requirements.find(r => r.id === group.requirementId);
      return <article className="story reviewGroup" key={n}>
        <h3>{group.title}</h3>
        {source && <blockquote>JD · {source.quote}</blockquote>}
        {group.rows.map(({ item, refs }, k) => <div className="reviewRow" key={k}>
          <div className="sectionhead">
            <h4>{labels[item.dimension]}</h4>
            <span className="tag">{item.status === 'assessed' ? item.score + ' / 5'
              : item.status === 'not-assessed' ? t('Not assessed', '未评估') : t('Insufficient evidence', '证据不足')}</span>
          </div>
          <p>{item.rationale}</p>
          <p><strong>{t('Next practice', '下次练习')}</strong> · {item.nextPractice}</p>
          {refs.map(ref => <a className="refLink" key={ref} href={`#citation-${n}-${ref}`}>{t('Evidence', '引文')} {ref}</a>)}
        </div>)}
        {group.evidence.map((e, k) => {
          const question = questionFor(session.turns, e.turnId);
          const turn = session.turns.find(x => x.id === e.turnId)!;
          return <div key={k} className="reviewQuote" tabIndex={-1} id={`citation-${n}-${k+1}`}>
            <a className="sourcequote" href={'#' + encodeURIComponent(e.turnId)}>
              {k+1} · {new Date(turn.at).toLocaleTimeString(zh ? 'zh-CN' : 'en-GB')} · {t('Original answer', '查看原答')}<br />“{e.quote}”
            </a>
            {question && session.status === 'ended' &&
              <button type="button" className="textbutton" onClick={() => rehearse(question)}>
                {t('Retry this question', '重练对应问题')}
              </button>}
          </div>;
        })}
      </article>;
    })}
  </section>;
}
