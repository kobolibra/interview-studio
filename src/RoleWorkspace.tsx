import { settingLabel } from './settingLabel';
import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Trash2 } from 'lucide-react';
import { uid, type Interview, type Story, type Opportunity } from './domain';
import { RoleAnalysis } from './RoleAnalysis';
import { levelLabel, journey, sessionLabel, resumeLabel } from './journey';
type Words = (a: string, b: string) => string;
export function RoleWorkspace({
  op,
  sessions,
  addStory,
  stories,
  zh,
  edit,
  open,
  start,
  save,
  remove,
}: {
  op: Opportunity;
  sessions: Interview[];
  addStory?: () => void;
  stories: Story[];
  zh: boolean;
  edit: () => void;
  open: (i: Interview) => void;
  start: (id?: string) => void;
  save: (o: Opportunity) => Promise<void>;
  remove: () => Promise<void>;
}) {
  const [view, setView] = useState('analysis');
  const t: Words = (en, cn) => (zh ? cn : en);
  const history = sessions.filter((i) => i.opportunityId === op.id);
  return (
    <div className="roleWorkspace">
      <Dossier
        op={op}
        sessions={history}
        t={t}
        edit={edit}
        open={open}
        start={() => start()}
      />
      <div
        className="workspaceNav"
        role="group"
        aria-label={t('Role views', '岗位视图')}
      >
        {[
          ['analysis', t('Role analysis', '岗位分析')],
          ['materials', t('Materials', '原始材料')],
          ['history', t('Interviews', '面试记录')],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={view === id}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div hidden={view !== 'analysis'}>
        <RoleAnalysis
          op={op}
          sessions={history}
          stories={stories}
          zh={zh}
          addStory={addStory}
          open={open}
          practice={start}
          save={save}
        />
      </div>
      <div hidden={view !== 'materials'} className="workspaceFiles">
        <h2>{t('Saved on this device', '本机保存的材料')}</h2>
        {[
          [t('Original job description', '原始职位描述'), op.jd],
          [t('Resume snapshot', '简历快照'), op.resume],
        ].map(([label, value]) => (
          <details key={label}>
            <summary>
              {label} ·{' '}
              {value.trim()
                ? value.length.toLocaleString(zh ? 'zh-CN' : 'en-GB') + t(' characters', ' 字')
                : t('Empty', '空')}
            </summary>
            <div className="sourcequote">{value}</div>
          </details>
        ))}
        <Research op={op} save={save} t={t} />
        {(op.jobFunction || op.domain !== 'General professional') && (
          <p>
            {t('Legacy practice settings', '历史练习设置')} ·{' '}
            {[op.domain, op.jobFunction].filter(Boolean).join(' · ')}{' '}
            <button
              onClick={() =>
                save({
                  ...op,
                  domain: 'General professional',
                  jobFunction: undefined,
                })
              }
            >
              {t('Use automatic matching', '恢复自动匹配')}
            </button>
          </p>
        )}
        <button
          className="danger textbutton"
          onClick={() => {
            if (
              confirm(
                t(
                  'Delete this role? Historical session snapshots remain.',
                  '删除此岗位？历史训练快照仍会保留。',
                ),
              )
            )
              void remove();
          }}
        >
          <Trash2 size={16} />
          {t('Delete role', '删除岗位')}
        </button>
      </div>
      {view === 'history' && (
        <section className="roleHistory">
          <h2>{t('Interview history', '历次面试')}</h2>
          {!history.length && (
            <p>
              {t(
                'Start an interview above to save your first session here.',
                '从上方设置面试后，记录会保存在这里。',
              )}
            </p>
          )}
          {history.map((i) => (
            <button key={i.id} onClick={() => open(i)}>
              <span>
                <strong>
                  {i.retryOf ? t('Retry', '同题重练') : settingLabel(i.round,t,true)} ·{' '}
                  {sessionLabel(i, t)}
                </strong>
                <small>
                  {new Date(i.created).toLocaleString()} · {resumeLabel(i, t)}
                  {!journey(op, [i]).latest &&
                    t(' · Earlier materials', ' · 历史材料')}
                </small>
              </span>
              {i.status === 'ended' ? t('Review', '复盘') : t('Resume', '继续')}{' '}
              <ArrowRight size={16} />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
function Dossier({
  edit,
  op,
  t,
  sessions,
  open,
  start,
}: {
  edit: () => void;
  op: Opportunity;
  t: Words;
  sessions: Interview[];
  open: (i: Interview) => void;
  start: () => void;
}) {
  const { pending, latest: recent } = journey(op, sessions);
  const p = recent?.prepared;
  return (
    <section className="dossier">
      <div className="dossierTop">
        <div>
          <div className="eyebrow">
            {t('ROLE DETAILS', '岗位详情')} ·{' '}
            {new Date(op.created).toLocaleDateString(t('en-GB', 'zh-CN'))}
          </div>
          <h2>{op.role}</h2>
          <p>
            {op.company} · {levelLabel(op.level, t)}
          </p>
        </div>
        <div className="roleActions">
          <button onClick={edit}>{t('Edit materials', '编辑材料')}</button>
          <button className={recent ? '' : 'primary'} onClick={start}>
            {pending || recent
              ? t('New interview', '另开一场')
              : t('Set up interview', '设置面试')}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
      {recent && (
        <div className="sessionLine">
          <span>
            <strong>{sessionLabel(recent, t)}</strong> · {recent.round} ·{' '}
            {resumeLabel(recent, t)}
          </span>
          <button className="primary" onClick={() => open(recent)}>
            {pending
              ? t('Resume session', '继续训练')
              : t('Review session', '查看复盘')}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
      <div className="facts materialStatus">
        <span>
          {op.resume.trim()
            ? t('Résumé attached', '已附简历')
            : t('JD only', '仅 JD')}
        </span>
        {p && (
          <span>
            {p.design.stages.length} {t('interview stages', '个面试阶段')}
          </span>
        )}
      </div>
    </section>
  );
}
function Research({
  op,
  t,
  save,
}: {
  op: Opportunity;
  t: Words;
  save: (o: Opportunity) => Promise<void>;
}) {
  return (
    <section className="research">
      <h2>{t('Company research', '公司研究')}</h2>
      <p className="muted">
        {t(
          'Manual sources only. No live search or claims of real interview questions.',
          '仅收录手动添加的资料，未进行实时搜索。',
        )}
      </p>
      {op.sources.map((s) => (
        <article key={s.id}>
          <span className="tag">{s.kind}</span>
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          {/^https?:\/\//.test(s.url) && (
            <a href={s.url} target="_blank" rel="noreferrer">
              {t('Source', '资料来源')} <ArrowUpRight size={14} />
            </a>
          )}
        </article>
      ))}
      <details>
        <summary>{t('Add research source', '添加研究资料')}</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const el = e.currentTarget;
            const f = new FormData(el);
            await save({
              ...op,
              sources: [
                ...op.sources,
                {
                  id: uid(),
                  title: String(f.get('title')),
                  url: String(f.get('url')),
                  text: String(f.get('text')),
                  kind: String(f.get('kind')) as 'official',
                },
              ],
            });
            el.reset();
          }}
        >
          <label>
            {t('Title', '标题')}
            <input required name="title" />
          </label>
          <label>
            {t('Source URL', '来源链接')}
            <input name="url" type="url" />
          </label>
          <label>
            {t('Evidence type', '资料类型')}
            <select name="kind">
              <option value="official">
                {t('Official source', '官方来源')}
              </option>
              <option value="experience">
                {t('Public experience', '公开经验')}
              </option>
              <option value="hypothesis">
                {t('Hypothesis · unverified', '推测 · 未验证')}
              </option>
            </select>
          </label>
          <label>
            {t('Source notes', '资料笔记')}
            <textarea required name="text" />
          </label>
          <button>{t('Add source', '保存资料')}</button>
        </form>
      </details>
    </section>
  );
}
