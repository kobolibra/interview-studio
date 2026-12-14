import { it, expect } from 'vitest';
import {
  context,
  validatePlan,
  planPrompt,
  plannedNext,
} from '../src/blueprint';
import { fixture } from '../src/diagnostics';
import { providerInput } from '../src/privacy';
import { directorPrompt, sessionSchema } from '../src/domain';
import { assessmentPrompt, verifyAssessment } from '../src/assessment';
const documents = {
  jd: 'Rebuild a tidal marsh. Monitor oysters.',
  resume: 'Conducted surveys.\n' + 'a'.repeat(33000) + '\nMapped an estuary.',
  letter: 'My application',
  focus: '',
};
const design = {
  industry: 'Tidal ecology',
  jobFunction: 'Habitat restoration',
  mission: 'Rebuild',
  trajectory: 'Surveyor',
  stages: ['Survey', 'Permits'].map((x, n) => ({
    competency: x,
    jdQuote: 'tidal marsh',
    match: n ? 'unverified' : 'transferable',
    cvQuote: n ? '' : 'Mapped an estuary.',
    hypothesis: 'Confirm',
    question: 'Example of ' + x + '?',
    clarify: 'Whose ' + x + '?',
    challenge: 'Alternative to ' + x + '?',
    standard: 'Specific action',
  })),
};
const plan = { version: 'design-1', documents, design };
it('retains both ends of authorized materials through browser and worker, excludes originals', () => {
  const i = fixture();
  i.prepared = validatePlan(plan);
  const o = i.snapshot.opportunity;
  o.resume = 'deleted-cv';
  o.jd = 'deleted-jd';
  i.selfNotes = 'deleted-notes';
  const packet = (p: 'live' | 'review') =>
    providerInput(sessionSchema.parse(providerInput(i, p)), p);
  for (const prompt of [
    planPrompt(context(i, documents)),
    directorPrompt(packet('live')),
    assessmentPrompt(packet('review')),
  ]) {
    expect(prompt).toContain(JSON.stringify(documents.resume));
    expect(prompt).toContain(documents.jd);
    expect(prompt).toContain(documents.letter);
    expect(prompt).not.toMatch(/deleted-|wallet estimate/);
  }
  expect(packet('live').snapshot.opportunity.requirements[0].id).toBe(
    'stage-1',
  );
  expect(
    verifyAssessment(
      {
        version: 'bars-1.0',
        summary: 'ok',
        items: [
          {
            competency: 'Survey',
            dimension: 'content',
            status: 'not-assessed',
            score: null,
            rationale: 'Not asked',
            evidence: [],
            requirementId: 'stage-1',
            nextPractice: 'Example',
          },
        ],
      },
      i,
    ).items,
  ).toHaveLength(1);
});
it.each([
  { cvQuote: 'Fabrication' },
  { jdQuote: 'Wrong JD' },
  { match: 'direct', cvQuote: '' },
  { question: 'Whose Survey?' },
])('rejects invalid source or question %j', (bad) => {
  expect(() =>
    validatePlan({
      ...plan,
      design: {
        ...design,
        stages: [{ ...design.stages[0], ...bad }, design.stages[1]],
      },
    }),
  ).toThrow();
});
it('same JD with changed CV invalidates stale evidence, including redacted focus', () => {
  expect(() =>
    validatePlan({
      ...plan,
      documents: { ...documents, resume: 'Led field team' },
    }),
  ).toThrow();
  expect(() =>
    validatePlan({ ...plan, documents: { ...documents, focus: 'removed' } }),
  ).toThrow();
});
it('does not branch by title for a prepared session', () => {
  const i = fixture();
  i.prepared = validatePlan(plan);
  i.turns = [
    { id: 'q', at: 1, speaker: 'interviewer', text: design.stages[0].question },
  ];
  expect(plannedNext(i, 'we worked')).toBe('Whose Survey?');
  expect(plannedNext(i, 'I decided because ' + 'a'.repeat(120))).toBe(
    'Alternative to Survey?',
  );
});
import { sourceIndex } from '../worker/design';
it('indexes exact bilingual source spans without splitting surrogate pairs', () => {
  const text =
    'Assisted. No approval rights.\n参与迁移。未作审批。' + '🌐'.repeat(490);
  const index = sourceIndex(text, 'C');
  expect(index.get('C2')).toBe('No approval rights.');
  expect(index.get('C4')).toBe('未作审批。');
  expect(index.size).toBe(6);
  for (const source of index.values()) {
    expect(source.length).toBeLessThanOrEqual(800);
    expect(text.includes(source)).toBe(true);
    expect(source).not.toContain('�');
  }
});
import { groundStage } from '../worker/design';
it.each([
  [
    'Design an oyster monitoring programme',
    'I mapped oyster beds and designed a tidal gate pilot.',
    'designed a tidal gate pilot',
    'transferable',
  ],
  [
    'Manage SLA breaches',
    'I have never managed service incidents.',
    '',
    'unverified',
  ],
  [
    'Coordinate local credit limits',
    'I did not approve credit or own sales targets.',
    '',
    'unverified',
  ],
  [
    '设计牡蛎监测方案',
    '绘制牡蛎分布图并设计潮汐闸门试点。',
    '设计牡蛎监测方案',
    'transferable',
  ],
])('prevents invented responsibility for %s', (jd, cv, sharedAction, match) => {
  const guarded = groundStage(
    {
      match: 'direct',
      question: 'How did you do it?',
      hypothesis: 'unsupported',
    },
    jd,
    cv,
    sharedAction,
    'How would you begin?',
    false,
  );
  expect(guarded.match).toBe(match);
  expect(guarded.question).toBe('How would you begin?');
  expect(guarded.hypothesis).not.toBe('unsupported');
});
it('preserves a supported specific career probe', () => {
  const stage = {
    match: 'direct' as const,
    question: 'Which inputs did you reconcile?',
    hypothesis: 'Check',
  };
  expect(
    groundStage(
      stage,
      'Reconcile fund balances monthly',
      'I reconcile fund balances daily.',
      'reconcile fund balances',
      'How would you begin?',
      false,
    ),
  ).toEqual(stage);
});
