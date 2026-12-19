import { ArrowUpRight, Check, Focus, Paperclip } from 'lucide-react';
import type { Interview, Opportunity, Story } from './domain';
import { preparation } from './preparation';

type Props = {
  op: Opportunity; sessions: Interview[]; stories: Story[]; zh: boolean;
  practice: (id: string) => void;
  details?: () => void;
  pending?: Interview;
};
export function Route({op, sessions, stories, zh, practice, details, pending}: Props) {
  const t = (en:string, cn:string) => zh ? cn : en;
  const {topics, next, done, linked} = preparation(op, sessions, zh, stories);
  const focus = pending?.snapshot.opportunity.requirements.find(r => r.id === pending.focusId);
  if (!topics.length) return <div className="routePanel">
    <p>{t('No clear practice topics yet. Check the original JD or start a whole-role interview.',
      '暂未识别出明确的练习主题。可以检查 JD 原文，或直接进行整场面试。')}</p>
    {details && <button onClick={details}>{t('View role','查看岗位')}</button>}
  </div>;
  return <section className="routePanel">
    <div className="routeStats">
      <div className="routeTitle">
        <strong>{t('Topic practice','专项练习')}</strong>
        <b>{done} <span>/ {topics.length}</span></b>
      </div>
      <div className="routeTrack" aria-hidden="true">
        <div style={{width: (done / topics.length * 100) + '%'}} />
      </div>
      <small>{t('Each completed topic with an answer counts once. This is a practice count, not a score.',
        '按已结束且有作答的专项主题去重统计，不代表能力分数。')}</small>
      <div className="routeLinks"><Paperclip size={15} />
        {zh ? linked+' 个主题已关联经历或简历' : linked+(linked === 1 ? ' topic linked to evidence' : ' topics linked to evidence')}
      </div>
    </div>
    <div className="routeNext">
      <div className="routeLabel">{pending || next ? <Focus size={16}/> : <Check size={16}/>}
        {pending ? t('In progress','进行中') : next ? t('Next topic','下一项练习') : t('All topics practised','已逐项练习')}
      </div>
      <h2>{pending?.retryOf ? t('Question retry','同题重练') : pending ? (focus?.quote || t('Whole-role interview','整场面试')) :
        next?.group.title ?? t('Revisit an answer','回看一次作答')}</h2>
      <p>{pending ? t('Resume the saved session to keep your place.', '继续已保存的训练，接着上次的进度练习。') :
        next ? t('Next in JD order, starting with responsibilities.',
          '按 JD 顺序推荐尚未专项练习的主题，优先核心职责。') :
        t('Compare your examples with the JD and refine one decision.', '对照岗位原文，挑一个决策细节再练一次。')}</p>
      <div className="routeActions">
        {!pending && next && <button className="primary" onClick={() => practice(next.group.primary.id)}>
          {t('Set up a drill','设置专项练习')} <ArrowUpRight size={16}/></button>}
        {details && <button onClick={details}>{t('View role','查看岗位')}</button>}
      </div>
    </div>
  </section>;
}
