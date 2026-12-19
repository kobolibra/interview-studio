import { settingLabel } from './settingLabel';
import { profile, profiles } from './profiles';
import { resumeClues } from './director';
import { planRequirements } from './blueprint';
import { verifyAssessment } from './assessment';
import type { Interview, Opportunity, Story } from './domain';

export function EvidenceLink({
  op,
  stories,
  id,
  save,
  zh,
}: {
  op: Opportunity;
  stories: Story[];
  id: string;
  save: (op: Opportunity) => Promise<void>;
  zh: boolean;
}) {
  const req = op.requirements.find((r) => r.id === id)!;
  const clues = resumeClues(req.quote, op.resume);
  const valid = stories.filter((s) => s.confirmed);
  const selected = valid.find((s) => s.id === req.storyId);
  return (
    <div className="evidence-link">
      <label>
        {zh ? '关联已确认的经历 · 仅本地' : 'Confirmed experience · local only'}
        <select
          value={selected?.id || ''}
          onChange={(e) =>
            void save({
              ...op,
              requirements: op.requirements.map((r) =>
                r.id === id
                  ? {
                      ...r,
                      confirmed: !!e.target.value || !!r.cvLine,
                      storyId: e.target.value || undefined,
                    }
                  : r,
              ),
            })
          }
        >
          <option value="">{zh ? '未选择经历' : 'No story selected'}</option>
          {valid.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} · v{s.version}
            </option>
          ))}
        </select>
      </label>
      {op.resume.trim() && (
        <label>
          {zh
            ? '选择已核实的简历原句（可选）'
            : 'Verified résumé line (optional)'}
          <select
            value={req.cvLine ?? ''}
            onChange={(e) =>
              void save({
                ...op,
                requirements: op.requirements.map((r) =>
                  r.id === id
                    ? {
                        ...r,
                        confirmed: !!e.target.value || !!r.storyId,
                        cvLine: e.target.value || undefined,
                      }
                    : r,
                ),
              })
            }
          >
            <option value="">{zh ? '不使用简历' : 'No résumé context'}</option>
            {[
              ...new Set(
                op.resume
                  .split(/\r?\n/)
                  .map((s) => s.trim())
                  .filter((s) => s && s.length <= 1000),
              ),
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {req.cvLine && (
            <small>
              {zh ? '训练主题' : 'Practice topic'} ·{' '}
              {profiles.find((p) => p[1].test(req.cvLine!))?.[0] ??
                (zh
                  ? '未匹配，使用岗位问题'
                  : 'No match, using role questions')}
            </small>
          )}
          <small>
            {zh
              ? '普通练习只用主题。定制面试另行核对并授权分享简历副本。'
              : 'Basic practice uses the topic only. AI design asks separately for a résumé copy.'}
          </small>
        </label>
      )}
      {!selected && clues.length > 0 && (
        <details>
          <summary>
            {zh
              ? '简历关键词线索 · 请核实'
              : 'Possible résumé links · verify first'}
          </summary>
          {clues.map((c, n) => (
            <blockquote key={n}>{c}</blockquote>
          ))}
          <small>
            {zh
              ? '只做本地主题匹配，不自动认定经历。'
              : 'Local topic overlap only. Confirm your own experience in Knowledge.'}
          </small>
        </details>
      )}
      {selected && (
        <blockquote>
          {selected.action}
          <small>{selected.source}</small>
        </blockquote>
      )}
    </div>
  );
}

export function Comparisons({
  open,
  sessions,
  zh,
}: {
  open: (session: Interview) => void;
  sessions: Interview[];
  zh: boolean;
}) {
  const t = (en:string,cn:string) => zh ? cn : en;
  const dimensions = {
    content: t('Content','回答内容'),
    communication: t('Communication','表达与结构'),
    'professional-judgment': t('Professional judgment','专业判断'),
    'challenge-handling': t('Handling challenges','应对追问'),
  };
  const groups = new Map<
    string,
    { label: string; points: { session: Interview; score: number }[] }
  >();
  const materials = new Map<string, number>();
  for (const i of sessions) {
    if (i.status !== 'ended' || !i.assessment) continue;
    try {
      const a = verifyAssessment(i.assessment, i);
      const source = JSON.stringify([
        i.snapshot.opportunity.jd, i.snapshot.opportunity.resume,
        i.prepared?.documents, i.prepared?.design.stages.map(s => s.standard),
      ]);
      if (!materials.has(source)) materials.set(source, materials.size);
      for (const item of a.items) {
        if (!item.score) continue;
        const key = JSON.stringify([
          i.opportunityId,
          materials.get(source),
          i.retryOf?.sessionId,
          i.retryOf?.turnId,
          i.mode,
          i.focusId,
          i.snapshot.opportunity.level,
          i.snapshot.opportunity.domain,
          profile(i.snapshot.opportunity)?.[0],
          i.minutes,
          i.snapshot.opportunity.company,
          i.snapshot.opportunity.role,
          (i.prepared
            ? planRequirements(i.prepared)
            : i.snapshot.opportunity.requirements
          ).find((r) => r.id === item.requirementId)?.quote,
          i.round,
          i.language,
          i.pressure,
          i.rubricVersion,
          item.competency,
          item.dimension,
          item.requirementId,
        ]);
        if (!groups.has(key))
          groups.set(key, {
            label: [
              i.snapshot.opportunity.company,
              i.snapshot.opportunity.role,
              item.competency,
              dimensions[item.dimension],
              settingLabel(i.round,t,true),
              settingLabel(i.pressure,t),
              i.rubricVersion,
            ].join(' · '),
            points: [],
          });
        const points = groups.get(key)!.points;
        if (!points.some((p) => p.session.id === i.id))
          points.push({ session: i, score: item.score });
      }
    } catch {
      continue;
    }
  }
  const comparable = Array.from(groups.values()).filter(
    (g) => g.points.length >= 2,
  );
  if (!comparable.length) return null;
  return (
    <details className="comparisons">
      <summary>{t('Compare scored dimensions','对比已评分维度')} · {comparable.length}</summary>
      <p>{t('Up to five matching sessions per dimension. Open a score to check the original answer. A score change alone does not establish improvement.', '每个维度显示最近五次条件匹配的记录。点击分数回看原答，分数变化仍需结合原文判断。')}</p>
      {comparable.map((g, n) => (
        <div key={n}>
          <p>{g.label}</p>
          {g.points
            .sort((a, b) => a.session.created - b.session.created)
            .slice(-5)
            .map((p) => (
              <button key={p.session.id} onClick={()=>open(p.session)}>
                {new Date(p.session.created).toLocaleString(zh?'zh-CN':'en-GB',{dateStyle:'short',timeStyle:'short'})} · {p.score}/5
              </button>
            ))}
        </div>
      ))}
    </details>
  );
}
