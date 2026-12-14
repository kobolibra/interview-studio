import { ArrowRight, History } from 'lucide-react';
import type { Interview, Opportunity } from './domain';
import { sessionLabel, resumeLabel, journey } from './journey';

export function StudioEntry({
  pending: latest,
  roles,
  sessions,
  t,
  open,
  setup,
}: {
  pending?: Interview;
  roles: Opportunity[];
  sessions: Interview[];
  t: (en: string, zh: string) => string;
  open: (s: Interview) => void;
  setup: (o: Opportunity) => void;
}) {
  if (!roles.length) return null;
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
          value=""
          onChange={(e) => {
            const role = roles.find((o) => o.id === e.target.value);
            if (!role) return;
            const { pending } = journey(role, sessions);
            if (pending) open(pending);
            else setup(role);
          }}
        >
          <option value="">{t('Choose a role…', '选择岗位…')}</option>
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
    </div>
  );
}
