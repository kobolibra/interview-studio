import { ArrowUpRight, RotateCcw, MessageSquareText } from 'lucide-react';
import type { Interview } from './domain';
import { sessionLabel, resumeLabel } from './journey';
import { settingLabel } from './settingLabel';
import { Comparisons } from './evidence';

export function History({sessions, zh, open, role, setRole, filter, setFilter, returnId}: {
  role: string; setRole: (id: string) => void;
  filter: string; setFilter: (type: string) => void;
  returnId: string;
  sessions: Interview[]; zh: boolean; open: (s: Interview) => void;
}) {
  const t = (en:string,cn:string) => zh ? cn : en;
  const roles = new Map<string,string>();
  for (const s of sessions) {
    const o = s.snapshot.opportunity;
    if (!roles.has(s.opportunityId)) roles.set(s.opportunityId, o.company+' · '+o.role);
  }
  const scope = sessions.filter(s => !role || s.opportunityId === role);
  const rows = scope.filter(s => filter === 'all' || (filter === 'retry' ? s.retryOf :
    filter === 'open' ? s.status !== 'ended' : s.status === 'ended'));
  return <section className="historyIndex">
    <div className="historyFilters">
      <label>{t('Filter by role','按岗位筛选')}
        <select value={role} onChange={e=>setRole(e.target.value)}>
          <option value="">{t('All roles','全部岗位')}</option>
          {Array.from(roles, ([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>
      <label>{t('Session type','训练记录')}
        <select value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="all">{t('All sessions','全部训练')}</option>
          <option value="open">{t('In progress','未完成')}</option>
          <option value="ended">{t('Completed','已完成')}</option>
          <option value="retry">{t('Question retries','同题重练')}</option>
        </select>
      </label>
    </div>
    <div className="historySummary" role="status">
      <strong>{zh ? rows.length+' 条记录' : rows.length+(rows.length===1?' session':' sessions')}</strong>
      <span>{zh ? '有作答的已完成训练' : 'Completed with answers'} · {rows.filter(s =>
        s.status === 'ended' && s.turns.some(x=>x.speaker==='candidate' && x.text.trim())).length}</span>
    </div>
    {rows.length === 0 && <button onClick={()=>setFilter('all')}>{t('Show all session types','查看全部类型')}</button>}
    <Comparisons sessions={rows} zh={zh} open={open}/>
    {rows.map(s => {
      const o=s.snapshot.opportunity;
      const focus=o.requirements.find(r=>r.id===s.focusId);
      const answers = s.turns.filter(x => x.speaker === 'candidate' && x.text.trim()).length;
      const question=s.retryOf ? s.turns.find(x=>x.speaker==='interviewer')?.text : focus?.quote;
      return <button className="oprow pastSession" key={s.id} autoFocus={s.id === returnId} onClick={()=>open(s)}>
        <span className="companyicon">{s.retryOf ? <RotateCcw size={18}/> : <MessageSquareText size={18}/>}</span>
        <div><strong>{o.company} · {o.role}</strong>
          {question && <span className="historyQuestion">{question}</span>}
          <small>{new Date(s.created).toLocaleString(zh?'zh-CN':'en-GB',{dateStyle:'medium',timeStyle:'short'})} · {s.retryOf ?
            t('Question retry','单题重练') : settingLabel(s.mode,t)} · {resumeLabel(s,t)}</small>
          <small>{sessionLabel(s,t)} · {answers}{zh ? ' 次作答' : answers === 1 ? ' answer' : ' answers'}</small>
        </div>
        <span className="historyAction">{s.status==='ended'?t('Review','复盘'):t('Resume','继续')} <ArrowUpRight size={16}/></span>
      </button>;
    })}
  </section>;
}
