import { ArrowRight, History } from 'lucide-react';
import type { Interview, Opportunity } from './domain';
import { sessionLabel, resumeLabel, journey } from './journey';

export function StudioEntry({
  selected,
  add,
  pending: latest,
  roles,
  sessions,
  t,
  open,
  setup,
}: {
  selected: Opportunity;
  add: () => void;
  pending?: Interview;
  roles: Opportunity[];
  sessions: Interview[];
  t: (en: string, zh: string) => string;
  open: (s: Interview) => void;
  setup: (o: Opportunity) => void;
}) {
  const completed = sessions.find((s) =>
    s.opportunityId === selected.id && s.status === 'ended');
  return (
    <div className="studioEntry">
      {latest && (
        <button
          type="button"
          className="continueRow"
          onClick={() => open(latest)}
        >
          <History size={18} />
          <span>
            <strong>
              {latest.snapshot.opportunity.company} ·{' '}
              {latest.snapshot.opportunity.role}
            </strong>
            <small>
              {sessionLabel(latest, t)} · {resumeLabel(latest, t)} ·{' '}
              {latest.round}
            </small>
          </span>
          <b>
            {t('Resume session', '继续训练')} <ArrowRight size={15} />
          </b>
        </button>
      )}
      <label>
        {t('Use a saved role', '使用已有岗位')}
        <select
          value={selected.id}
          onChange={(e) => {
            const role = roles.find((o) => o.id === e.target.value);
            if (!role) return;
            setup(role);
          }}
        >
          {roles.map((o) => {
            const { pending } = journey(o, sessions);
            return (
              <option key={o.id} value={o.id}>
                {o.company} · {o.role} —{' '}
                {pending
                  ? sessionLabel(pending, t)
                  : t('Set up interview', '设置面试')}
              </option>
            );
          })}
        </select>
      </label>
      <div className="actions">
        <button type="button" onClick={add}>{t('New role', '新建岗位')}</button>
        {completed && (
          <button type="button" onClick={() => open(completed)}>
            {t('Review last session', '复盘上一次训练')}
          </button>
        )}
      </div>
      <p className="mapNote">{t('Setup below starts a separate session. Saved sessions stay unchanged.', '下方设置用于新开一场，不会覆盖已保存的训练。')}</p>
    </div>
  );
}
