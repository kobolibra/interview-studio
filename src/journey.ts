import type { Interview, Opportunity } from './domain';

type Words = (en: string, zh: string) => string;

// A session always owns its original snapshot and its independently approved copy.
function sameRole(o: Opportunity, s: Interview) {
  const source = s.snapshot.opportunity;
  return (
    s.opportunityId === o.id &&
    source.id === o.id &&
    (['company', 'role', 'level', 'jd'] as const).every(
      (k) => source[k] === o[k],
    )
  );
}
export function roleMaterials(
  o: Opportunity,
  sessions: Interview[],
): Opportunity {
  if (o.resume.trim()) return o;
  // Older records allowed the first résumé to be pasted only in the approval dialog.
  // Never replace an original with a redaction, or recover across roles or edits.
  const source = sessions.find(
    (s) =>
      sameRole(o, s) &&
      s.prepared?.documents.resume.trim() &&
      !s.snapshot.opportunity.resume.trim() &&
      !s.retryOf,
  );
  if (!source || (o.resumeCleared && source.created <= o.resumeCleared))
    return o;
  const resume = source.prepared?.documents.resume;
  return resume?.trim() ? { ...o, resume } : o;
}
export function journey(o: Opportunity, sessions: Interview[]) {
  const candidates = sessions.filter(
    (s) =>
      sameRole(o, s) &&
      (!o.resumeCleared || s.created > o.resumeCleared) &&
      (s.snapshot.opportunity.resume === o.resume ||
        (!s.snapshot.opportunity.resume.trim() &&
          s.prepared?.documents.resume === o.resume)),
  );
  const pending = candidates.find((s) => s.status !== 'ended');
  const latest = pending ?? candidates[0];
  const plan = latest?.prepared ? latest : candidates.find((s) => s.prepared);
  return { latest, pending, plan };
}
export function sessionLabel(s: Interview, t: Words) {
  if (s.status === 'ended') return t('Completed', '已完成');
  if (s.turns.length || s.elapsedSeconds || s.offlineDraft || s.voiceDraft)
    return t('In progress', '进行中');
  return s.prepared
    ? t('AI plan ready', 'AI 方案已就绪')
    : t('Ready to start', '准备就绪');
}
export function resumeLabel(s: Interview, t: Words) {
  const attached = (
    s.prepared ? s.prepared.documents.resume : s.snapshot.opportunity.resume
  ).trim();
  if (s.prepared)
    return attached
      ? t('Résumé in plan', '方案已使用简历')
      : t('JD-only plan', '仅使用 JD 的方案');
  return attached ? t('Résumé saved', '已保存简历') : t('JD only', '仅 JD');
}

// History is newest first. Edited and deleted roles remain reachable in Performance.
export function currentSession(roles: Opportunity[], sessions: Interview[]) {
  const index = new Map(roles.map((o) => [o.id, o]));
  return sessions.find((s) => {
    const o = index.get(s.opportunityId);
    return o && s.status !== 'ended' && journey(o, [s]).pending;
  });
}

export function levelLabel(level: string, t: Words) {
  const labels: Record<string, string> = {
    'Individual contributor': '独立贡献者',
    Manager: '经理',
    'Senior leader': '高级管理者',
    Executive: '高管',
  };
  return level === 'Unspecified'
    ? t('Seniority from JD', '职级以 JD 为准')
    : t(level, labels[level] ?? level);
}
