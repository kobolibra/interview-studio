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
                  ? { ...r, storyId: e.target.value || undefined }
                  : r,
              ),
            })
          }
        >
          <option value="">
            {zh ? '证据缺口 · 尚未关联' : 'Gap · no evidence linked'}
          </option>
          {valid.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} · v{s.version}
            </option>
          ))}
        </select>
      </label>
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
  sessions,
  zh,
}: {
  sessions: Interview[];
  zh: boolean;
}) {
  const groups = new Map<
    string,
    { label: string; points: { date: number; score: number }[] }
  >();
  for (const i of sessions) {
    if (i.status !== 'ended' || !i.assessment) continue;
    try {
      const a = verifyAssessment(i.assessment, i);
      for (const item of a.items) {
        if (!item.score) continue;
        const key = JSON.stringify([
          i.opportunityId,
          i.mode,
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
              i.snapshot.opportunity.role,
              item.competency,
              item.dimension,
              i.round,
              i.pressure,
              i.rubricVersion,
            ].join(' · '),
            points: [],
          });
        const points = groups.get(key)!.points;
        if (!points.some((p) => p.date === i.created))
          points.push({ date: i.created, score: item.score });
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
    <section className="comparisons">
      <h2>{zh ? '可比较的训练' : 'Comparable practice'}</h2>
      {comparable.map((g, n) => (
        <div key={n}>
          <p>{g.label}</p>
          {g.points
            .sort((a, b) => a.date - b.date)
            .slice(-5)
            .map((p) => (
              <span key={p.date} className="tag">
                {new Date(p.date).toLocaleDateString()} · {p.score}/5
              </span>
            ))}
        </div>
      ))}
    </section>
  );
}
