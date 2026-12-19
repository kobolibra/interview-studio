import { preparation } from './preparation';
import type { Opportunity, Interview, Story } from './domain';
import { roleMap } from './roleMap';
import { journey } from './journey';
import { EvidenceLink } from './evidence';
import { ArrowRight } from 'lucide-react';

export function RoleAnalysis({
  op,
  sessions,
  addStory,
  stories,
  save,
  zh,
  open,
  practice,
}: {
  op: Opportunity;
  sessions: Interview[];
  addStory?: () => void;
  stories: Story[];
  zh: boolean;
  save: (o: Opportunity) => Promise<void>;
  open?: (i: Interview) => void;
  practice: (id: string) => void;
}) {
  const t = (en: string, cn: string) => (zh ? cn : en);
  const groups = roleMap(op, zh);
  const {topics, done, linked} = preparation(op, sessions, zh, stories, groups);
  const activity = new Map(topics.map(x=>[x.group.primary.id,x]));
  const { plan: source, latest } = journey(op, sessions);
  const plan = source?.prepared;
  const sections = [
    ['work', t('Responsibilities', '核心职责')],
    ['criteria', t('Experience and qualifications', '任职条件')],
    ['preferred', t('Preferred experience', '优先条件')],
  ] as const;
  return (
    <section className="roleAnalysis">
      <h2>{t('What this role requires', '岗位看重什么')}</h2>
      {topics.length > 0 && <div className="roleCounts">
        <span><b>{topics.length}</b>{t(topics.length === 1 ? 'Topic' : 'Topics','主题')}</span>
        <span><b>{done}</b>{t('Practised individually','已专项作答')}</span>
        <span><b>{linked}</b>{t('With evidence','已关联材料')}</span>
      </div>}
      {plan && source && (
        <section className="planLinks briefResult">
          <h3>
            {plan.design.jobFunction} · {plan.design.industry}
          </h3>
          <p>{plan.design.mission}</p>
          <h3>{t('Interview focus', '面试重点')}</h3>
          <p>
            {source.id === latest?.id
              ? t('Session plan', '本场方案')
              : t('Earlier plan', '往期方案')}{' '}
            · {new Date(source.created).toLocaleString(zh ? 'zh-CN' : 'en-GB')} ·{' '}
            {t('Fit hypotheses only', '匹配判断有待验证')}
          </p>
          {plan.design.stages.map((s, n) => (
            <details key={n}>
              <summary>
                {s.competency}
                <small>
                  {s.match === 'direct'
                    ? t('Direct evidence', '直接相关')
                    : s.match === 'transferable'
                      ? t('Transferable', '可迁移')
                      : t('Unverified', '尚无充分证据')}
                </small>
              </summary>
              <p>{s.hypothesis}</p>
              <blockquote>JD · {s.jdQuote}</blockquote>
              {s.cvQuote && (
                <blockquote>
                  {t('Résumé', '简历')} · {s.cvQuote}
                </blockquote>
              )}
            </details>
          ))}
        </section>
      )}
      <p className="mapNote">
        {t(
          'Local grouping of JD excerpts. Expand a topic to see the wording or practise it.',
          '根据 JD 在本机归类。展开主题可查看原文或针对该项练习。',
        )}
      </p>
      <div className="themeGrid">
        {sections.map(([kind, name]) => {
          const rows = groups.filter((g) => g.section === kind);
          if (!rows.length) return null;
          return (
            <section className="themeSection" key={kind}>
              <h3>{name}</h3>
              {rows.map((g) => {
                const last = activity.get(g.primary.id)?.last;
                return (
                <details className="topic" key={g.primary.id}>
                  <summary>
                    <span>
                      {g.title}
                      {(activity.get(g.primary.id)?.last || activity.get(g.primary.id)?.linked) &&
                        <small className="activityFlag">{[
                          activity.get(g.primary.id)?.last && t('Practised','已专项作答'),
                          activity.get(g.primary.id)?.linked && t('Evidence linked','已关联材料'),
                        ].filter(Boolean).join(' · ')}</small>}
                      {g.preference && <small>{g.preference}</small>}
                    </span>
                  </summary>
                  <div className="topicSource">
                    {[g.primary, ...g.lines.filter((r) => r !== g.primary)].map(
                      (r) => (
                        <blockquote key={r.id}>{r.quote}</blockquote>
                      ),
                    )}
                    <button
                      type="button"
                      className="textbutton"
                      onClick={() => practice(g.primary.id)}
                    >
                      {t('Practise this topic', '练习此项')}
                      <ArrowRight size={14} />
                    </button>
                    {last && open && <button className="textbutton" onClick={() => open(last)}>
                      {t('Review this topic', '回看本项作答')} <ArrowRight size={14}/>
                    </button>}
                    {g.lines.map((r) => (
                      <div key={r.id}>
                        {(r === g.primary || r.confirmed) && (
                          <details className="topicTools">
                            <summary>
                              {t('Link an experience', '关联个人经历')}
                              {r.storyId || r.cvLine
                                ? t(' · Linked', ' · 已关联')
                                : ''}
                            </summary>
                            <EvidenceLink
                              op={op}
                              id={r.id}
                              stories={stories}
                              save={save}
                              zh={zh}
                            />
                            {addStory && <button className="textbutton" onClick={addStory}>
                              {t('Add a story','添加经历')}
                            </button>}
                            {r.confirmed && (
                              <button
                                className="textbutton"
                                onClick={() =>
                                  save({
                                    ...op,
                                    requirements: op.requirements.map((x) =>
                                      x.id === r.id
                                        ? {
                                            ...x,
                                            confirmed: false,
                                            cvLine: undefined,
                                            storyId: undefined,
                                          }
                                        : x,
                                    ),
                                  })
                                }
                              >
                                {t(
                                  'Remove from basic practice',
                                  '从基础练习中移除',
                                )}
                              </button>
                            )}
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
                );
              })}
            </section>
          );
        })}
      </div>
      {groups.some((g) => g.section === 'other') && (
        <details className="sourceOnly">
          <summary>{t('Other JD excerpts · reference only', '其他 JD 原文 · 仅供参考')}</summary>
          <p>{t('These lines may be titles, notes or unclear requirements. They are excluded from topic practice.', '这些内容可能是标题、备注或含义不明确的要求，不作为练习主题。')}</p>
          {groups.filter((g) => g.section === 'other').flatMap((g) =>
            g.lines.map((r) => <blockquote key={r.id}>{r.quote}</blockquote>))}
        </details>
      )}
      {!groups.some((g) => g.section !== 'other') && (
        <p>
          {t(
            'See the JD in Materials.',
            '请在原始材料中查看完整 JD。',
          )}
        </p>
      )}
    </section>
  );
}
