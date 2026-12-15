import { expect, it } from 'vitest';
import { fixture } from '../src/diagnostics';
import { extractRequirements } from '../src/domain';
import { focusOptions, roleMap } from '../src/roleMap';
import { providerInput } from '../src/privacy';
import { sourceIndex } from '../worker/design';
import { bilingual } from './bilingual';
function role(jd = bilingual) {
  const o = fixture().snapshot.opportunity;
  return { ...o, jd, requirements: extractRequirements(jd) };
}
it.each([true, false])(
  'groups bilingual JD themes preserving every non-heading source, zh=%s',
  (zh) => {
    const o = role();
    const rows = roleMap(o, zh);
    expect(rows.map((r) => [r.section, r.title, r.lines.length])).toHaveLength(
      14,
    );
    expect(rows.filter((x) => x.section === 'work')).toHaveLength(6);
    expect(rows.filter((x) => x.section === 'criteria')).toHaveLength(7);
    expect(rows.filter((x) => x.section === 'preferred')).toHaveLength(1);
    expect(rows.every((r) => r.lines.length === 2)).toBe(true);
    expect(rows.find((r) => r.title.includes('10+'))?.preference).toContain(
      'ETF',
    );
    expect(focusOptions(o, zh)).toHaveLength(14);
    expect(o.requirements.every((r) => !r.confirmed)).toBe(true);
    expect(o.jd).toBe(bilingual);
    expect([...sourceIndex(o.jd, 'J').values()].join(' ')).not.toContain(
      'Required Qualifications',
    );
  },
);
it('keeps local analysis out of the basic voice payload', () => {
  const i = fixture();
  i.snapshot.opportunity = role();
  roleMap(i.snapshot.opportunity, true);
  expect(providerInput(i, 'live').snapshot.opportunity.jd).toBe('');
});
it('keeps distinct same-language tasks, drops headers and never invents a résumé claim', () => {
  const o = role(
    'Key responsibilities\nManage projects for schools.\nManage projects for museums.\nPreferred qualifications\nFrench fluency\nBenefits\nFree parking',
  );
  expect(focusOptions(o, false).map((r) => r.text)).toEqual([
    'Manage projects for schools.',
    'Manage projects for museums.',
    'French fluency',
  ]);
  expect(roleMap(o, false).at(-1)?.section).toBe('preferred');
});
import { interviewSources } from '../worker/design';
import { context, planPrompt } from '../src/blueprint';
import { opening, nextQuestion } from '../src/director';
it('scopes the citation lookup without removing the rest of the approved documents', () => {
  const i = fixture(),
    o = role(),
    focus = o.requirements[2].quote;
  i.mode = 'Focused Drill';
  const input = context(i, {
    jd: o.jd,
    focus,
    resume: 'I reconciled accounts.\nI did not run vendor oversight.',
    letter: '',
  });
  const { jd, cv } = interviewSources(input);
  expect([...jd.values()]).toEqual([focus]);
  expect(cv.size).toBe(2);
  expect(planPrompt(input)).toContain(JSON.stringify(o.jd));
  expect(planPrompt(input)).toContain('Restrict every stage');
  expect(
    interviewSources({ ...input, mode: 'Full Simulation' }).jd.size,
  ).toBeGreaterThan(10);
  expect(() =>
    interviewSources({
      ...input,
      documents: { ...input.documents, jd: 'Other' },
    }),
  ).toThrow();
});
it.each([
  [0, 'custodian', 'cash position'],
  [2, 'monthly SLA', 'reopened cases'],
  [3, 'go-live', 'exit criteria'],
] as const)(
  'changes the drill and follow-up with responsibility %s, same job title',
  (idx, first, follow) => {
    const i = fixture(),
      o = role(),
      line = o.requirements[idx];
    i.snapshot.opportunity = o;
    i.round = 'Hiring Manager';
    i.mode = 'Focused Drill';
    i.language = 'English';
    i.focusId = line.id;
    line.confirmed = true;
    i.turns = [];
    expect(opening(i)).toContain(first);
    expect(
      nextQuestion(
        i,
        'I would compare the records with independent evidence before making a decision.',
      ),
    ).toContain(follow);
  },
);
import { guestOpening, guestNext, localSequence } from '../src/localInterview';
it('covers distinct duties in local practice without changing saved sharing scope', () => {
  const i = fixture();
  i.snapshot.opportunity = role();
  i.mode = 'Full Simulation';
  i.round = 'Hiring Manager';
  i.language = 'English';
  i.minutes = 30;
  i.focusId = undefined;
  i.turns = [];
  const seq = localSequence(i);
  expect(seq).toHaveLength(6);
  const append = (text: string) =>
    i.turns.push({
      speaker: 'interviewer',
      text,
      id: String(i.turns.length),
      at: 0,
    });
  append(guestOpening(i));
  expect(i.turns[0].text).toContain('custodian');
  const answer =
    'I would independently reconcile both records before authorizing a change.';
  append(guestNext(i, answer)!);
  expect(i.turns[1].text).toContain('cash position');
  expect(guestNext(i, answer)).toContain('stakeholders');
  expect(i.snapshot.opportunity.requirements.some((r) => r.confirmed)).toBe(
    false,
  );
  expect(providerInput(i, 'live', true).snapshot.opportunity.jd).toBe('');
});
