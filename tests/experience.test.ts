import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi, afterEach } from 'vitest';
import { fixture, benchmark } from '../src/diagnostics';
import { extractRequirements } from '../src/domain';
import { roleMap, focusOptions } from '../src/roleMap';
import { localSequence } from '../src/localInterview';
import { AssessmentReview, groupAssessment, questionFor } from '../src/AssessmentReview';
import { verifyAssessment, type Assessment } from '../src/assessment';
import { StudioEntry } from '../src/StudioEntry';
import { RoleAnalysis } from '../src/RoleAnalysis';

afterEach(() => vi.unstubAllGlobals());
it.each([true, false])('separates source notes from usable topics, Chinese=%s', zh => {
  const i = fixture(), o = i.snapshot.opportunity;
  o.role = zh ? '管理培训生' : 'Lead Analyst';
  o.jd = ['TEST DATA ONLY.', o.role, 'Sample context', '仅供测试。',
    'Manage daily reconciliations.', '负责核对每日流水。', 'Requirements', 'Degree required.'].join('\n');
  o.requirements = extractRequirements(o.jd);
  const original = structuredClone(o);
  const rows = roleMap(o, zh);
  expect(rows.filter(x => x.section === 'other')).toHaveLength(4);
  expect(focusOptions(o, zh).map(r => r.quote)).toEqual(o.jd.split('\n').filter((_, n) => [4,5,7].includes(n)));
  expect(localSequence(i)).toHaveLength(2);
  expect(JSON.stringify(localSequence(i))).not.toContain('TEST DATA');
  const html = renderToStaticMarkup(createElement(RoleAnalysis, {
    op:o, sessions:[], stories:[], zh, practice:vi.fn(), save:vi.fn(),
  }));
  const source = html.split('class="sourceOnly"')[1].split('</details>')[0];
  expect(source).toContain('TEST DATA ONLY.');
  expect(source).toContain(o.role);
  expect(source).not.toContain('<button');
  expect(o).toEqual(original);
});
it('separates new setup, resume and review without selecting a different role', () => {
  const i = fixture(), selected = i.snapshot.opportunity;
  const ended = { ...i, status:'ended' as const, id:'old' };
  const html = renderToStaticMarkup(createElement(StudioEntry, {
    selected, roles:[{...selected, id:'other', role:'Other'},selected], sessions:[i,ended],
    pending:i, add:vi.fn(), setup:vi.fn(), open:vi.fn(), t:(en:string)=>en,
  }));
  expect(html).toMatch(/value="benchmark" selected=""/);
  for (const action of ['New role','Resume session','Review last session']) expect(html).toContain(action);
});
const item: Assessment['items'][number] = {
  competency:'Controls', dimension:'content', requirementId:'r1',
  status:'assessed', score:3, rationale:'Synthetic', nextPractice:'Explain the control.',
  evidence:[{turnId:'a1',quote:'I mapped exceptions.'}],
};
it('keeps source IDs and distinct turns even when words match', () => {
  const rows = groupAssessment([item, {...item,requirementId:'r2'},
    {...item,evidence:[{turnId:'a2',quote:'I mapped exceptions.'}]}]);
  expect(rows).toHaveLength(2);
  expect(rows[0].evidence).toHaveLength(2);
});
it.each([true,false])('renders one shared quote, distinct dimensions and a null score, Chinese=%s', zh => {
  const session = fixture();
  session.status = 'ended';
  session.turns = [
    { id:'q1', speaker:'interviewer', text:'What changed?', at:1 },
    { id:'a1', speaker:'candidate', text:'I mapped exceptions.', at:2 },
    { id:'q2', speaker:'interviewer', text:'How?', at:3 },
  ];
  expect(questionFor(session.turns,'a1')?.id).toBe('q1');
  expect(questionFor(session.turns,'missing')).toBeUndefined();
  const assessment = verifyAssessment({version:'bars-1.0',summary:'Test',items:[
    item, {...item,dimension:'communication'},
    {...item,dimension:'challenge-handling',status:'not-assessed',score:null,evidence:[]},
  ]},session);
  const html = renderToStaticMarkup(createElement(AssessmentReview, { session, assessment, zh, rehearse:vi.fn() }));
  expect(html.match(/I mapped exceptions/g)).toHaveLength(1);
  expect(html.match(/<h4>/g)).toHaveLength(3);
  expect(html).toContain('href="#a1"');
  expect(html).toContain(zh ? '未评估' : 'Not assessed');
  expect(html).not.toContain('0 / 5');
});
it('diagnostic distinguishes HTTP failure from a valid report without a score, no auto retry',async()=>{
  const call = vi.fn().mockResolvedValueOnce(new Response('',{status:502}))
    .mockResolvedValueOnce(Response.json({version:'bars-1.0',summary:'Test',items:[
      {...item,requirementId:null,status:'not-assessed',score:null,evidence:[]},
    ]}));
  vi.stubGlobal('fetch',call);
  expect(await benchmark(false,vi.fn())).toContain('HTTP 502');
  expect(call).toHaveBeenCalledTimes(1);
  expect(await benchmark(false,vi.fn())).toContain('No scores');
  expect(call).toHaveBeenCalledTimes(2);
});

import { interviewSources } from '../worker/design';
import { context } from '../src/blueprint';
it('preserves approved text while removing the title and labels from AI citation choices', () => {
  const i = fixture();
  const jd = 'TEST DATA ONLY.\n' + i.snapshot.opportunity.role + '\nReview daily controls.';
  const input = context(i, { jd, resume:'', letter:'', focus:'' });
  expect([...interviewSources(input).jd.values()]).toEqual(['Review daily controls.']);
  expect(input.documents.jd).toBe(jd);
});

it('does not infer redesign or end-to-end scope from a control review', () => {
  const o = fixture().snapshot.opportunity;
  const jd = '审核业务控制流程。';
  expect(roleMap({ ...o, jd, requirements: extractRequirements(jd) }, true)[0].title).toBe(jd);
});
