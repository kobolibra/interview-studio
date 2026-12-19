import { it, expect } from 'vitest';
import { fixture } from '../src/diagnostics';
import { preparation } from '../src/preparation';
import { extractRequirements } from '../src/domain';

function answered() {
  const i=fixture();
  i.focusId='r1';
  i.status='ended';
  i.turns.push({id:'q',speaker:'interviewer',text:'What happened?',at:1},
    {id:'a',speaker:'candidate',text:'I reviewed it.',at:2});
  return i;
}
it('counts a topic once and uses the latest completed snapshot',()=>{
  const i=answered(), o=i.snapshot.opportunity;
  const plan=preparation(o,[i,{...i,id:'later',created:i.created+1}],false,[]);
  expect(plan.done).toBe(1);
  expect(plan.topics[0].last?.id).toBe('later');
  expect(plan.next).toBeUndefined();
});
it('excludes pending, empty, generic, retry, other roles and old materials',()=>{
  const i=answered(), o=i.snapshot.opportunity;
  const history=[{...i,status:'active' as const},{...i,turns:[]},{...i,focusId:undefined},
    {...i,retryOf:{sessionId:'other',turnId:'q'}},{...i,opportunityId:'x'}];
  expect(preparation(o,history,false,[]).done).toBe(0);
  for (const change of [{resume:'different'},{jd:o.jd+' More.'},{role:'Other'}])
    expect(preparation({...o,...change},[i],true,[]).done).toBe(0);
});
it('prefers duties and never recommends an ambiguous line',()=>{
  const o=fixture().snapshot.opportunity;
  const jd='TEST DATA ONLY.\nDegree required.\nManage projects.\nGeneral notes.';
  const p=preparation({...o,jd,requirements:extractRequirements(jd)},[],false,[]);
  expect(p.topics).toHaveLength(2);
  expect(p.next?.group.primary.quote).toBe('Manage projects.');
});
it('does not count a dangling story link or unverified resume text',()=>{
  const o=fixture().snapshot.opportunity;
  Object.assign(o.requirements[0],{storyId:'removed',cvLine:'missing'});
  expect(preparation(o,[],false,[]).linked).toBe(0);
  expect(preparation({...o,resume:'missing'},[],false,[]).linked).toBe(1);
});
