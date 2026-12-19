import type { Interview, Opportunity, Story } from './domain';
import { journey } from './journey';
import { roleMap } from './roleMap';

// Count an answered, completed, explicitly targeted session once per JD topic.
// Neither a selected topic nor a generic simulation is proof of mastery.
export function preparation(op: Opportunity, sessions: Interview[], zh: boolean, stories: Story[], groups = roleMap(op, zh)) {
  const confirmed = new Set(stories.filter(s => s.confirmed).map(s => s.id));
  const byQuote = new Map<string, Interview>();
  for (const session of sessions) {
    if (!session.focusId || session.status !== 'ended' || session.retryOf ||
        !journey(op, [session]).latest ||
        !session.turns.some(turn => turn.speaker === 'candidate' && turn.text.trim())) continue;
    const line = session.snapshot.opportunity.requirements.find(r =>
      r.id === session.focusId && r.confirmed && r.kind === 'explicit');
    if (!line || (session.prepared && !session.prepared.documents.jd.includes(line.quote))) continue;
    const previous = byQuote.get(line.quote);
    if (!previous || previous.created < session.created) byQuote.set(line.quote, session);
  }
  const topics = groups.filter(g => g.section !== 'other').map(group => {
    const last = group.lines.map(l => byQuote.get(l.quote))
      .sort((a,b) => (b?.created ?? 0) - (a?.created ?? 0))[0];
    const linked = group.lines.some(l => l.confirmed &&
      ((l.storyId && confirmed.has(l.storyId)) || (l.cvLine && op.resume.includes(l.cvLine))));
    return { group, last, linked };
  });
  const next = (['work','criteria','preferred'] as const)
    .map(section => topics.find(x => x.group.section === section && !x.last))
    .find(Boolean);
  return { topics, next, done: topics.filter(x => x.last).length,
    linked: topics.filter(x => x.linked).length };
}
