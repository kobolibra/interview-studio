import { nextQuestion } from '../src/director';
import { fixture } from '../src/diagnostics';
import { describe, it, expect } from 'vitest';
import {
  extractRequirements,
  validateEvidence,
  appendTurn,
  backupSchema,
} from '../src/domain';
import { freeGate, authorized } from '../worker/index';
describe('evidence integrity', () => {
  it('preserves source wording and requires confirmation', () => {
    const jd =
      'Lead payment operations and settlement.\nManage stakeholder relationships.';
    const rows = extractRequirements(jd);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => jd.includes(r.quote) && !r.confirmed)).toBe(true);
  });
  it('rejects invented evidence and interviewer quotes', () => {
    const turns = [
      {
        id: '1',
        speaker: 'candidate' as const,
        text: 'I reduced reconciliation time by 20%.',
        at: 1,
      },
    ];
    expect(validateEvidence('20%', '1', turns)).toBe(true);
    expect(validateEvidence('50%', '1', turns)).toBe(false);
    expect(validateEvidence('20%', '2', turns)).toBe(false);
    expect(validateEvidence('', '1', turns)).toBe(false);
  });
  it('deduplicates stable turn ids without dropping repeated speech in different turns', () => {
    const a = { id: '1', speaker: 'candidate' as const, text: 'Yes', at: 1 };
    expect(appendTurn([a], a)).toHaveLength(1);
    expect(appendTurn([a], { ...a, id: '2' })).toHaveLength(2);
  });
  it('rejects malformed backups before mutation', () => {
    expect(
      backupSchema.safeParse({
        version: 2,
        opportunities: [],
        stories: [],
        sessions: [],
      }).success,
    ).toBe(false);
  });
  it('asks for evidence on short responses in both languages', () => {
    expect(nextQuestion(fixture(), 'yes')).toContain('specific example');
    expect(nextQuestion({ ...fixture(), language: '中文' }, '是')).toContain(
      '具体例子',
    );
  });
});
describe('fail closed', () => {
  const assets = { fetch: async () => new Response() };
  it('never allows unverified free billing', () => {
    expect(
      freeGate({ ASSETS: assets, GEMINI_API_KEY: 'test', AI_ENABLED: 'true' }),
    ).toBe(false);
    expect(
      freeGate({
        ASSETS: assets,
        GEMINI_API_KEY: 'test',
        AI_ENABLED: 'true',
        BILLING_VERIFIED_FREE: 'true',
      }),
    ).toBe(true);
  });
  it('rejects spoofed identity header without a session cookie', async () => {
    expect(
      await authorized(
        new Request('https://example.com', {
          headers: {
            'Cf-Access-Authenticated-User-Email': 'owner@example.com',
          },
        }),
        { OWNER_EMAIL: 'owner@example.com' },
      ),
    ).toBe(false);
  });
});
import { verifyAssessment } from '../src/assessment';
describe('assessment citation enforcement', () => {
  const interview = {
    turns: [
      {
        id: 'answer',
        speaker: 'candidate',
        text: 'I mapped the reconciliation workflow.',
        at: 1,
      },
    ],
    snapshot: {
      opportunity: {
        jd: 'Ownership',
        requirements: [
          {
            id: 'r1',
            confirmed: true,
            text: 'Ownership',
            quote: 'Ownership',
            kind: 'explicit',
          },
        ],
      },
    },
  } as any;
  const item = {
    competency: 'Ownership',
    dimension: 'content',
    status: 'assessed',
    score: 3,
    rationale: 'Specific action',
    evidence: [
      { turnId: 'answer', quote: 'I mapped the reconciliation workflow.' },
    ],
    requirementId: 'r1',
    nextPractice: 'Explain results',
  };
  it('accepts exact original evidence', () =>
    expect(
      verifyAssessment(
        { version: 'bars-1.0', summary: 'Review', items: [item] },
        interview,
      ).items[0].score,
    ).toBe(3));
  it('rejects hallucinated quoted results', () =>
    expect(() =>
      verifyAssessment(
        {
          version: 'bars-1.0',
          summary: 'Review',
          items: [
            {
              ...item,
              evidence: [{ turnId: 'answer', quote: 'I saved $1 million.' }],
            },
          ],
        },
        interview,
      ),
    ).toThrow());
  it('does not score missing evidence', () =>
    expect(() =>
      verifyAssessment(
        {
          version: 'bars-1.0',
          summary: 'Review',
          items: [{ ...item, status: 'not-assessed' }],
        },
        interview,
      ),
    ).toThrow());
});
