import { profile, profiles, evidenceTopic, general } from './profiles';
import type { Interview } from './domain';

import { planRequirements, validatePlan } from './blueprint';
// Only a separately approved session copy may carry full text. Never forward
// original workspace documents, private notes, research or the story bank.
export function providerInput(
  i: Interview,
  purpose: 'live' | 'review',
  resuming = false,
): Interview {
  const o = i.snapshot.opportunity;
  const prepared = i.prepared ? validatePlan(i.prepared) : undefined;
  const requirements = prepared
    ? planRequirements(prepared)
    : o.requirements
        .filter(
          (r) =>
            r.confirmed &&
            r.kind === 'explicit' &&
            r.quote === r.text &&
            !!r.quote.trim() &&
            o.jd.includes(r.quote),
        )
        .map(({ id, text }) => ({
          id,
          text,
          quote: text,
          confirmed: true,
          kind: 'explicit' as const,
        }));
  const turns =
    purpose === 'review' ? i.turns : resuming ? [] : i.turns.slice(-6);
  return {
    prepared,
    id: i.id,
    opportunityId: i.opportunityId,
    created: i.created,
    adaptiveIndex: i.mode === 'Adaptive Practice' ? i.adaptiveIndex : undefined,
    focusId: requirements.find((r) => r.id === i.focusId)?.id,
    practiceTopic:
      !prepared && purpose === 'live'
        ? profiles.find(
            (p) => p[0] === (evidenceTopic(o, i.focusId) ?? i.practiceTopic),
          )?.[0]
        : undefined,
    mode: i.mode,
    round: i.round,
    pressure: i.pressure,
    language: i.language,
    feedbackLanguage: i.feedbackLanguage,
    minutes: i.minutes,
    elapsedSeconds: i.elapsedSeconds,
    status: i.status,
    rubricVersion: i.rubricVersion,
    selfNotes: '',
    turns,
    snapshot: {
      stories: [],
      opportunity: {
        id: o.id,
        company: 'Private employer',
        role: o.role,
        jobFunction: prepared ? general : (profile(o)?.[0] ?? general),
        domain: prepared ? 'General professional' : o.domain,
        level: o.level,
        created: o.created,
        requirements,
        jd: requirements.map((r) => r.quote).join('\n'),
        resume: '',
        sources: [],
      },
    },
  };
}
export const consentText =
  'Free Gemini may use submissions to improve products. Only continue with redacted content. Remove names, accounts, client transactions and internal information. Share role, level, domain, confirmed JD lines and ';
