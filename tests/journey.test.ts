import { it, expect } from 'vitest';
import { fixture } from '../src/diagnostics';
import {
  currentSession,
  journey,
  roleMaterials,
  sessionLabel,
  resumeLabel,
} from '../src/journey';
import { opportunitySchema } from '../src/domain';
const en = (a: string) => a;
function sample() {
  const i = fixture(),
    o = i.snapshot.opportunity;
  i.prepared = {
    version: 'design-1',
    documents: {
      resume: 'I reconciled custody statements.',
      jd: o.jd,
      focus: '',
      letter: '',
    },
    design: {
      industry: 'Custody',
      mission: 'Resolve breaks',
      jobFunction: 'Service',
      trajectory: 'Operations',
      stages: [],
    },
  };
  return { i, o };
}
it('recovers a résumé added only to the design copy, even after a second session', () => {
  const { i, o } = sample();
  const recovered = roleMaterials(o, [i]);
  expect(recovered.resume).toBe(i.prepared!.documents.resume);
  expect(o.resume).toBe('');
  const next = structuredClone(i);
  next.id = 'second';
  next.snapshot.opportunity = recovered;
  next.prepared!.documents.resume = 'separately redacted';
  expect(roleMaterials(o, [next, i])).toEqual(recovered);
  expect(journey(recovered, [next, i]).pending).toBe(next);
  expect(journey(recovered, [i]).plan).toBe(i);
});
it('shows the source and the actual approved copy separately', () => {
  const { i, o } = sample();
  o.resume = 'Original CV';
  expect(roleMaterials(o, [i]).resume).toBe('Original CV');
  i.prepared!.documents.resume = '';
  expect(resumeLabel(i, en)).toBe('JD-only plan');
  expect(journey(o, [i]).plan).toBe(i);
});
it('blocks cross-application or stale recovery even with identical titles', () => {
  const { i, o } = sample();
  for (const other of [
    { ...o, id: 'different' },
    { ...o, company: 'Changed' },
    { ...o, jd: 'Changed' },
    { ...o, level: 'Executive' },
  ]) {
    expect(roleMaterials(other, [i]).resume).toBe('');
    expect(journey(other, [i]).latest).toBeUndefined();
    expect(currentSession([other], [i])).toBeUndefined();
  }
});
it('clearing a résumé survives backup and refresh and does not delete old plans', () => {
  const { i, o } = sample();
  const cleared = opportunitySchema.parse({
    ...o,
    resumeCleared: i.created + 1,
  });
  expect(roleMaterials(cleared, [i]).resume).toBe('');
  expect(currentSession([cleared], [i])).toBeUndefined();
  expect(i.prepared!.documents.resume).toContain('custody');
  const fresh = { ...i, created: i.created + 2 };
  expect(roleMaterials(cleared, [fresh, i]).resume).toContain('custody');
});
it('uses the same ready, active and completed state for all entry points', () => {
  const { i, o } = sample();
  const role = roleMaterials(o, [i]);
  expect(sessionLabel(i, en)).toBe('AI plan ready');
  expect(journey(role, [i]).pending).toBe(currentSession([role], [i]));
  i.offlineDraft = 'unfinished';
  expect(sessionLabel(i, en)).toBe('In progress');
  i.status = 'ended';
  expect(sessionLabel(i, en)).toBe('Completed');
  expect(currentSession([role], [i])).toBeUndefined();
  expect(journey(role, [i]).latest).toBe(i);
});
