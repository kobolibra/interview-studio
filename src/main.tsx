import { DesignPanel, DesignReport, sharing } from './DesignPanel';
import { planRequirements } from './blueprint';
import { PracticeDesk, ResponseNotes } from './PracticeDesk';
import { profiles, profile, general, evidenceTopic } from './profiles';
import { VoiceReport } from './VoiceReport';
import { ReviewGuide, Preparation } from './ReviewGuide';
import { adaptiveTarget, nextQuestion, reviewSignals } from './director';
import { EvidenceLink, Comparisons } from './evidence';
import { GatewayStatus, useGateway } from './Gateway';
import { providerInput, consentText } from './privacy';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard,
  BriefcaseBusiness,
  AudioLines,
  ChartNoAxesCombined,
  Library,
  Settings,
  Plus,
  ArrowUpRight,
  Check,
  Mic,
  MicOff,
  Pause,
  Square,
  Play,
  Download,
  Trash2,
  ShieldCheck,
  FileText,
  X,
  ChevronRight,
  BookOpen,
  Search,
} from 'lucide-react';
import {
  BackupConflict,
  guest,
  db,
  exportData,
  importData,
  deleteData,
} from './db';
import {
  uid,
  domains,
  extractRequirements,
  starterQuestion,
  appendTurn,
  anchors,
  type Opportunity,
  type Story,
  type Interview,
  type Turn,
} from './domain';
import { LiveInterview, type LiveState } from './live';
import { extractDocument } from './import-document';
import { verifyAssessment, type Assessment } from './assessment';
import './style.css';
const nav = [
  ['Overview', LayoutDashboard],
  ['Opportunities', BriefcaseBusiness],
  ['Studio', AudioLines],
  ['Performance', ChartNoAxesCombined],
  ['Knowledge', Library],
] as const;
function App() {
  const [page, setPage] = useState('Overview'),
    [ops, setOps] = useState<Opportunity[]>([]),
    [stories, setStories] = useState<Story[]>([]),
    [sessions, setSessions] = useState<Interview[]>([]),
    [selected, setSelected] = useState<string>(''),
    [modal, setModal] = useState<'opportunity' | 'story' | null>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [locale, setLocale] = useState(
      localStorage.getItem('ui-language') || 'English',
    ),
    [filter, setFilter] = useState(''),
    [active, setActive] = useState<Interview | null>(null),
    [report, setReport] = useState<Interview | null>(null);
  const zh = locale === '中文';
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
  }, [zh]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, active?.id, report?.id]);
  const t = (en: string, cn: string) => (zh ? cn : en);
  const refresh = async () => {
    setOps(await db.opportunities.orderBy('created').reverse().toArray());
    setStories(await db.stories.orderBy('updated').reverse().toArray());
    setSessions(await db.sessions.orderBy('created').reverse().toArray());
  };
  useEffect(() => {
    refresh().catch(() =>
      setError('Local storage unavailable. Check browser privacy settings.'),
    );
  }, []);
  const op = ops.find((o) => o.id === selected) || ops[0];
  async function saveOp(o: Opportunity) {
    setOps((prev) =>
      prev.some((x) => x.id === o.id)
        ? prev.map((x) => (x.id === o.id ? o : x))
        : [o, ...prev],
    );
    setSelected(o.id);
    try {
      await db.opportunities.put(o);
    } catch {
      setError(
        'Could not save your changes. Please export a backup and check storage.',
      );
      await refresh();
    }
  }
  async function start(config: {
    focusId?: string;
    mode: string;
    round: string;
    pressure: string;
    language: string;
    feedbackLanguage: string;
    minutes: number;
  }) {
    if (!op) return;
    const i: Interview = {
      id: uid(),
      opportunityId: op.id,
      created: Date.now(),
      ...config,
      turns: [],
      status: 'active',
      snapshot: {
        opportunity: structuredClone({
          ...op,
          jobFunction: profile(op)?.[0] ?? general,
        }),
        stories: structuredClone(
          stories.filter(
            (s) =>
              s.confirmed &&
              op.requirements.some((r) => r.confirmed && r.storyId === s.id),
          ),
        ),
      },
      rubricVersion: 'bars-1.0',
      selfNotes: '',
      elapsedSeconds: 0,
    };
    if (i.mode === 'Adaptive Practice') {
      const target = adaptiveTarget(i, sessions);
      if (target !== undefined && target >= 0) i.adaptiveIndex = target;
    }
    await db.sessions.put(i);
    setActive(i);
    await refresh();
  }
  async function updateInterview(i: Interview) {
    await db.sessions.put(i);
    setSessions((prev) => prev.map((x) => (x.id === i.id ? i : x)));
  }
  const go = (p: string) => {
    if (active && page === 'Studio' && p !== 'Studio') {
      setNotice(
        t(
          'Pause or end your current session before leaving Studio.',
          '请先暂停或结束当前训练。',
        ),
      );
      return;
    }
    setPage(p);
    setReport(null);
    setNotice('');
  };
  return (
    <div className="app">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go('Overview');
          }}
        >
          <span className="brandmark">
            n<span>j</span>
          </span>
          <span>
            NEXT JOURNEY<small>Interview</small>
          </span>
        </a>
        <div className="workspace">
          <span className="avatar">P</span>
          <div>
            {t('Personal workspace', '个人工作区')}
            <small>{t('Private · Local-first', '私人 · 本地优先')}</small>
          </div>
          <ShieldCheck size={16} />
        </div>
        <div className="navlabel">WORKSPACE</div>
        <nav>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              className={page === name ? 'nav active' : 'nav'}
              onClick={() => go(name)}
            >
              <Icon size={19} />
              {t(
                name,
                (
                  {
                    Overview: '总览',
                    Opportunities: '目标岗位',
                    Studio: '训练室',
                    Performance: '表现复盘',
                    Knowledge: '职业知识',
                  } as Record<string, string>
                )[name],
              )}
              {name === 'Opportunities' && ops.length > 0 && (
                <span className="count">{ops.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebarbottom">
          <div className="privacy">
            <ShieldCheck size={17} />
            <span>
              {t('Local by default', '你的经历，由你掌握。')}
              <small>{t('AI sharing by consent', '保存在当前设备')}</small>
            </span>
          </div>
          <button
            className={page === 'Settings' ? 'nav active' : 'nav'}
            onClick={() => go('Settings')}
          >
            <Settings size={19} />
            {t('Settings', '设置')}
          </button>
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="breadcrumb">
            Interview <ChevronRight size={14} />
            <span>{page}</span>
          </div>
          <span className="localbadge">
            <span />
            {t('Local workspace', '本地工作区')}
          </span>
        </header>
        <main>
          {guest && (
            <div className="guestNotice">
              <span>
                {t(
                  'Local practice · Saved separately on this browser. Sign in for private records and AI.',
                  '本地练习 · 数据在此浏览器独立保存。登录后可使用私人资料和 AI。',
                )}
              </span>
              <a href="/auth/google">{t('Sign in', '登录')}</a>
            </div>
          )}
          {error && (
            <div className="alert" role="alert">
              {error}
              <button aria-label="Dismiss" onClick={() => setError('')}>
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button aria-label="Dismiss" onClick={() => setNotice('')}>
                <X size={16} />
              </button>
            </div>
          )}
          {page === 'Overview' && (
            <>
              <div className="eyebrow">{t('INTERVIEW STUDIO', '面试训练')}</div>
              <div className="pagehead">
                <div>
                  <h1>
                    {ops.length
                      ? t('Practice overview', '训练总览')
                      : t('Preparation with purpose.', '让准备，更有方向。')}
                  </h1>
                  <p>
                    {t(
                      'Know your experience. Understand the role. Make your case.',
                      '梳理真实经历，理解岗位要求，清晰表达你的价值。',
                    )}
                  </p>
                </div>
                <button
                  className="primary"
                  onClick={() => setModal('opportunity')}
                >
                  <Plus size={17} />
                  {t('Add opportunity', '添加目标岗位')}
                </button>
              </div>
              {op ? (
                <PracticeDesk
                  op={op}
                  sessions={sessions}
                  zh={zh}
                  open={(s) => {
                    if (s?.status === 'ended') {
                      go('Performance');
                      setReport(s);
                    } else {
                      go('Studio');
                      if (s) {
                        setSelected(s.opportunityId);
                        setActive(s);
                      }
                    }
                  }}
                />
              ) : (
                <section className="hero">
                  <div>
                    <span className="eyebrow">INTERVIEW INTELLIGENCE</span>
                    <h2>
                      {t(
                        'Your next opportunity\ndeserves a deeper conversation.',
                        '下一次机会，\n值得更深入的对话。',
                      )}
                    </h2>
                    <p>
                      {t(
                        'Turn a job description and your own experience into focused, evidence-led practice.',
                        '从职位描述与个人经历出发，进行有依据、有重点的训练。',
                      )}
                    </p>
                    <button
                      className="primary"
                      onClick={() =>
                        ops.length ? go('Studio') : setModal('opportunity')
                      }
                    >
                      {t(
                        ops.length
                          ? 'Enter the studio'
                          : 'Build your first workspace',
                        ops.length ? '进入训练室' : '建立第一个岗位档案',
                      )}
                      <AudioLines size={17} />
                    </button>
                  </div>
                  <div className="heroart" aria-hidden="true">
                    <div className="orbit orbit1" />
                    <div className="orbit orbit2" />
                    <div className="voiceglyph">
                      {[
                        18, 32, 52, 76, 105, 70, 48, 88, 116, 84, 55, 35, 19,
                      ].map((h, i) => (
                        <i key={i} style={{ height: h }} />
                      ))}
                    </div>
                    <span>THINK DEEPLY. SPEAK NATURALLY.</span>
                  </div>
                </section>
              )}
              <div className="overviewgrid">
                <section>
                  <div className="sectionhead">
                    <h2>{t('Your opportunities', '目标岗位')}</h2>
                    <button
                      className="textbutton"
                      onClick={() => go('Opportunities')}
                    >
                      {t('View all', '查看全部')}
                      <ChevronRight size={16} />
                    </button>
                  </div>
                  {ops.length ? (
                    ops.slice(0, 3).map((o) => (
                      <button
                        className="oprow"
                        key={o.id}
                        onClick={() => {
                          setSelected(o.id);
                          go('Opportunities');
                        }}
                      >
                        <span className="companyicon">
                          {o.company.slice(0, 1)}
                        </span>
                        <div>
                          <strong>{o.role}</strong>
                          <small>
                            {o.company} · {o.level}
                          </small>
                        </div>
                        <ChevronRight size={18} />
                      </button>
                    ))
                  ) : (
                    <Empty
                      icon={<BriefcaseBusiness />}
                      title={t(
                        'A role worth preparing for',
                        '从一个值得准备的岗位开始',
                      )}
                      text={t(
                        'Add the original job description to create your first preparation file.',
                        '添加原始职位描述，建立专属准备档案。',
                      )}
                      action={() => setModal('opportunity')}
                      label={t('Add an opportunity', '添加岗位')}
                    />
                  )}
                </section>
                <section className="approach">
                  <span className="eyebrow">THE PRACTICE LOOP</span>
                  {[
                    [
                      'Understand the role',
                      'Build a clear picture from source material.',
                    ],
                    [
                      'Practice with intention',
                      'Explore decisions, contribution and trade-offs.',
                    ],
                    [
                      'Return to the evidence',
                      'Review what you said. Rehearse what matters.',
                    ],
                  ].map(([a, b], i) => (
                    <div className="step" key={a}>
                      <span>
                        {i === 0 ? (
                          <FileText size={18} />
                        ) : i === 1 ? (
                          <AudioLines size={18} />
                        ) : (
                          <BookOpen size={18} />
                        )}
                      </span>
                      <div>
                        <h3>
                          {t(
                            a,
                            ['理解岗位', '有意识地训练', '回到真实证据'][i],
                          )}
                        </h3>
                        <p>
                          {t(
                            b,
                            [
                              '依据原始资料，建立清晰的岗位认知。',
                              '追问决策、个人贡献与关键权衡。',
                              '复盘原话，重练真正重要的内容。',
                            ][i],
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </section>
              </div>
              <div className="footnote">
                <ShieldCheck size={15} />
                {t(
                  'No invented scores. No recording stored. Your evidence comes first.',
                  '不编造评分，不保存录音，以你的真实证据为先。',
                )}
              </div>
            </>
          )}
          {page === 'Opportunities' && (
            <>
              <PageHead
                title={t('Opportunities', '目标岗位')}
                description={t(
                  'A dedicated preparation file for every next step.',
                  '每一个下一步，都有独立的准备档案。',
                )}
                action={
                  <button
                    className="primary"
                    onClick={() => setModal('opportunity')}
                  >
                    <Plus size={17} />
                    {t('Add opportunity', '添加岗位')}
                  </button>
                }
              />
              {!ops.length ? (
                <Empty
                  icon={<BriefcaseBusiness />}
                  title={t(
                    'Start with the original brief',
                    '从原始岗位描述开始',
                  )}
                  text={t(
                    'Your JD, resume and research stay separate from shared career knowledge.',
                    'JD、简历与公司研究按岗位独立管理。',
                  )}
                  action={() => setModal('opportunity')}
                  label={t('Create preparation file', '创建准备档案')}
                />
              ) : (
                <>
                  <div className="tabs">
                    {ops.map((o) => (
                      <button
                        className={op?.id === o.id ? 'selected' : ''}
                        onClick={() => setSelected(o.id)}
                        key={o.id}
                      >
                        {o.company} · {o.role}
                      </button>
                    ))}
                  </div>
                  {op && (
                    <div className="detailgrid">
                      <section>
                        <div className="sectionhead">
                          <div>
                            <span className="eyebrow">{op.company}</span>
                            <h2>{op.role}</h2>
                            <p>
                              {op.domain} · {op.level}
                            </p>
                          </div>
                          <button
                            className="primary"
                            onClick={() => go('Studio')}
                          >
                            <Play size={16} />
                            {t('Practice', '开始训练')}
                          </button>
                        </div>
                        <details open>
                          <summary>
                            {t('Original job description', '原始职位描述')}
                          </summary>
                          <div className="sourcequote">
                            {op.jd ||
                              t('No description added.', '未添加描述。')}
                          </div>
                        </details>
                        <details>
                          <summary>{t('Resume snapshot', '简历快照')}</summary>
                          <div className="sourcequote">
                            {op.resume || t('No resume added.', '未添加简历。')}
                          </div>
                        </details>
                        <div className="sectionhead">
                          <h2>{t('Requirement evidence', '岗位要求证据')}</h2>
                          <span className="tag">
                            {t(
                              'Source extraction · review required',
                              '原文提取 · 待核对',
                            )}
                          </span>
                        </div>
                        <p className="muted">
                          {t(
                            'Check each excerpt against the original JD. Confirm only genuine requirements.',
                            '请对照原始职位描述核实以下摘录，仅确认真实的岗位要求。',
                          )}
                        </p>
                        {op.requirements.map((r) => (
                          <div className="requirement" key={r.id}>
                            <label>
                              <input
                                type="checkbox"
                                checked={r.confirmed}
                                onChange={() =>
                                  saveOp({
                                    ...op,
                                    requirements: op.requirements.map((x) =>
                                      x.id === r.id
                                        ? { ...x, confirmed: !x.confirmed }
                                        : x,
                                    ),
                                  })
                                }
                              />
                              <span>
                                {r.text}
                                <small>
                                  {t(
                                    'Explicit · JD original',
                                    '显式 · JD 原文',
                                  )}
                                </small>
                              </span>
                            </label>
                            {r.confirmed && (
                              <EvidenceLink
                                op={op}
                                id={r.id}
                                stories={stories}
                                save={saveOp}
                                zh={zh}
                              />
                            )}
                          </div>
                        ))}
                        <Research op={op} save={saveOp} />
                      </section>
                      <aside className="contextpanel">
                        <label>
                          {zh ? '业务领域' : 'Business domain'}
                          <select
                            value={op.domain}
                            onChange={(e) =>
                              void saveOp({ ...op, domain: e.target.value })
                            }
                          >
                            {Object.keys(domains).map((d) => (
                              <option key={d}>{d}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {zh ? '岗位职能' : 'Job function'}
                          <select
                            value={op.jobFunction ?? ''}
                            onChange={(e) =>
                              void saveOp({
                                ...op,
                                jobFunction: e.target.value || undefined,
                              })
                            }
                          >
                            <option value="">
                              Auto ·{' '}
                              {profile({
                                ...op,
                                jobFunction: undefined,
                              })?.[0] ?? general}
                            </option>
                            {profiles.map((p) => (
                              <option key={p[0]}>{p[0]}</option>
                            ))}
                            <option>{general}</option>
                          </select>
                        </label>
                        <Preparation op={op} stories={stories} zh={zh} />
                        <h3>{t('Preparation lens', '准备视角')}</h3>
                        <p>
                          {t('Domain pack', '领域包')} v
                          {domains[op.domain]?.version}
                        </p>
                        {domains[op.domain]?.competencies.map((c) => (
                          <div className="competency" key={c}>
                            {c}
                            <span>{t('Not assessed', '未评估')}</span>
                          </div>
                        ))}
                        <p className="muted">
                          {t(
                            'Suggested domain competencies are not inferred employer requirements.',
                            '领域能力是训练建议，不代表雇主要求。',
                          )}
                        </p>
                        <button
                          className="danger textbutton"
                          onClick={async () => {
                            if (
                              confirm(
                                t(
                                  'Delete this opportunity? Historical session snapshots remain.',
                                  '删除此岗位？历史训练快照仍会保留。',
                                ),
                              )
                            ) {
                              await db.opportunities.delete(op.id);
                              await refresh();
                            }
                          }}
                        >
                          <Trash2 size={16} />
                          {t('Delete opportunity', '删除岗位')}
                        </button>
                      </aside>
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {page === 'Studio' && (
            <>
              <PageHead
                title={t('The studio', '训练室')}
                description={t(
                  'Space to think clearly. Room to speak naturally.',
                  '清晰思考，自然表达。',
                )}
              />
              {active ? (
                <SessionPanel
                  key={active.id}
                  zh={zh}
                  interview={active}
                  update={updateInterview}
                  close={() => {
                    setActive(null);
                    refresh();
                  }}
                  review={(i) => {
                    setActive(null);
                    setReport(i);
                    setPage('Performance');
                  }}
                />
              ) : !ops.length ? (
                <Empty
                  icon={<AudioLines />}
                  title={t(
                    'Give your practice a direction',
                    '给训练一个明确方向',
                  )}
                  text={t(
                    'Create an opportunity first so every session has a grounded context.',
                    '先添加岗位，让每次训练都基于真实资料。',
                  )}
                  action={() => setModal('opportunity')}
                  label={t('Add opportunity', '添加岗位')}
                />
              ) : (
                <>
                  <Setup
                    ops={ops}
                    selected={op?.id || ''}
                    select={setSelected}
                    start={start}
                  />
                  {sessions
                    .filter((s) => s.status !== 'ended')
                    .map((s) => (
                      <div className="resume" key={s.id}>
                        <div>
                          <strong>
                            {t('Saved session', '已保存训练')} ·{' '}
                            {s.snapshot.opportunity.role}
                          </strong>
                          <small>
                            {new Date(s.created).toLocaleString()} ·{' '}
                            {s.turns.length} turns
                          </small>
                        </div>
                        <button onClick={() => setActive(s)}>
                          {t('Resume', '恢复')}
                        </button>
                      </div>
                    ))}
                </>
              )}
            </>
          )}
          {page === 'Performance' && (
            <>
              <PageHead
                title={t('Performance', '表现复盘')}
                description={t(
                  'Progress begins with evidence, not a headline score.',
                  '进步来自证据，而不是一个总分。',
                )}
              />
              {report ? (
                <Report
                  interview={report}
                  back={() => {
                    setReport(null);
                    void refresh();
                  }}
                  rehearse={async (q) => {
                    const retry: Interview = {
                      ...report,
                      prepared: report.prepared,
                      offlineDraft: undefined,
                      voiceDraft: undefined,
                      timings: undefined,
                      id: uid(),
                      created: Date.now(),
                      ended: undefined,
                      status: 'active',
                      assessment: undefined,
                      selfNotes: '',
                      elapsedSeconds: 0,
                      mode: q ? 'Focused Drill' : report.mode,
                      turns: q ? [{ ...q, id: uid(), at: Date.now() }] : [],
                    };
                    await db.sessions.put(retry);
                    setSelected(report.opportunityId);
                    setReport(null);
                    setPage('Studio');
                    setActive(retry);
                    await refresh();
                  }}
                />
              ) : sessions.length ? (
                <div>
                  <Comparisons sessions={sessions} zh={zh} />
                  {sessions.map((s) => (
                    <button
                      className="oprow"
                      key={s.id}
                      onClick={() => setReport(s)}
                    >
                      <span className="companyicon">
                        <AudioLines size={20} />
                      </span>
                      <div>
                        <strong>{s.snapshot.opportunity.role}</strong>
                        <small>
                          {new Date(s.created).toLocaleString()} · {s.mode} ·{' '}
                          {s.status}
                        </small>
                      </div>
                      <span className="tag">
                        {
                          s.turns.filter((t) => t.speaker === 'candidate')
                            .length
                        }{' '}
                        responses
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
              ) : (
                <Empty
                  icon={<ChartNoAxesCombined />}
                  title={t(
                    'Your first conversation is the starting point',
                    '从第一次对话开始',
                  )}
                  text={t(
                    'Completed sessions will appear here with their original transcript. No scores are generated without an assessment.',
                    '训练原文会保存在这里。未经评估，不生成评分。',
                  )}
                  action={() => go('Studio')}
                  label={t('Open studio', '进入训练室')}
                />
              )}
            </>
          )}
          {page === 'Knowledge' && (
            <>
              <PageHead
                title={t('Candidate knowledge', '职业知识')}
                description={t(
                  'A living record of what you have actually done.',
                  '积累真实做过的事，让每次表达都有据可依。',
                )}
                action={
                  <button className="primary" onClick={() => setModal('story')}>
                    <Plus size={17} />
                    {t('Add a story', '添加经历')}
                  </button>
                }
              />
              <div className="knowledgebar">
                <div className="search">
                  <Search size={17} />
                  <input
                    aria-label="Search stories"
                    placeholder={t('Search your story bank', '搜索经历库')}
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                </div>
                <span className="tag">STAR(R) · {stories.length} stories</span>
              </div>
              {stories.length ? (
                stories
                  .filter((s) =>
                    [
                      s.title,
                      s.action,
                      s.task,
                      s.result,
                      s.situation,
                      s.reflection,
                      s.source,
                    ]
                      .join(' ')
                      .toLowerCase()
                      .includes(filter.toLowerCase()),
                  )
                  .map((s) => (
                    <article className="story" key={s.id}>
                      <div className="sectionhead">
                        <h2>{s.title}</h2>
                        <span className="tag">
                          {s.confirmed ? 'Confirmed' : 'Needs confirmation'} · v
                          {s.version}
                        </span>
                      </div>
                      {(
                        [
                          'situation',
                          'task',
                          'action',
                          'result',
                          'reflection',
                        ] as const
                      ).map((k) => (
                        <div className="storypart" key={k}>
                          <span>{k}</span>
                          <p>{s[k] || 'Not provided'}</p>
                        </div>
                      ))}
                      <div className="sectionhead">
                        <small>Source: {s.source}</small>
                        <div className="actions">
                          {!s.confirmed && (
                            <button
                              onClick={async () => {
                                await db.stories.put({
                                  ...s,
                                  confirmed: true,
                                  version: s.version + 1,
                                  updated: Date.now(),
                                });
                                refresh();
                              }}
                            >
                              <Check size={15} />
                              Confirm my experience
                            </button>
                          )}
                          <button
                            className="iconbutton"
                            aria-label="Delete story"
                            onClick={async () => {
                              if (
                                confirm(
                                  'Delete this story? Session snapshots remain.',
                                )
                              ) {
                                await db.stories.delete(s.id);
                                refresh();
                              }
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
              ) : (
                <Empty
                  icon={<Library />}
                  title={t(
                    'Your experience is the source of truth',
                    '你的真实经历，是唯一事实来源',
                  )}
                  text={t(
                    'Capture situations, personal actions, results and reflection. Add provenance and confirm each story before linking it to a role. Stories stay local.',
                    '记录情境、行动、结果与反思，注明来源，确认后可关联岗位，经历库只保留在本地。',
                  )}
                  action={() => setModal('story')}
                  label={t('Capture your first story', '记录第一段经历')}
                />
              )}
            </>
          )}
          {page === 'Settings' && (
            <>
              {import.meta.env.PROD && !guest && (
                <form method="post" action="/auth/logout" className="actions">
                  <button type="submit">
                    {t('Sign out of Google session', '退出登录')}
                  </button>
                </form>
              )}
              <PageHead
                title={t('Settings', '设置')}
                description={t(
                  'Private by design. Explicit about what leaves your device.',
                  '隐私优先，清楚了解哪些资料会离开设备。',
                )}
              />
              <section className="settings">
                <h2>{t('Language', '语言')}</h2>
                <label>
                  {t('Interface language', '界面语言')}
                  <select
                    value={locale}
                    onChange={(e) => {
                      setLocale(e.target.value);
                      localStorage.setItem('ui-language', e.target.value);
                    }}
                  >
                    <option>English</option>
                    <option>中文</option>
                  </select>
                </label>
                <p>
                  {t(
                    'Interview and feedback languages are selected independently in Studio.',
                    '面试语言和反馈语言在训练室独立设置。',
                  )}
                </p>
                <h2>{t('Voice & strict free', '语音与严格免费')}</h2>
                <GatewayStatus zh={zh} />
                <p>
                  {t(
                    'AI remains locked until private access, the server secret and a billing-disabled free project are verified. No paid fallback. A quota error stops the session.',
                    '私有访问、服务端密钥及未开启计费的免费项目验证前，AI 保持关闭。不切换付费模型，额度错误即停止。',
                  )}
                </p>
                <div className="notice">
                  {t(
                    'Free Gemini services may use submitted content to improve Google products. Remove client names, account numbers, transactions and internal bank information before using AI. Audio is streamed to Google only when you start live voice; recordings are never stored by this app.',
                    '免费 Gemini 服务可能使用提交内容改进产品。使用 AI 前请移除客户姓名、账号、交易及银行内部资料。仅开启实时语音时向 Google 传输音频，本应用不保存录音。',
                  )}
                </div>
                <h2>{t('Your data', '你的数据')}</h2>
                <p>
                  {t(
                    'Stored in this browser’s IndexedDB. Export a backup before clearing browser data. Full backups include unsent drafts and sensitive data. They are unencrypted. Imports cannot overwrite changed records.',
                    '资料保存在当前浏览器 IndexedDB。清除浏览器资料前请导出备份。完整备份含未发送的草稿和个人资料，未加密。导入不会覆盖已更改的记录。',
                  )}
                </p>
                <div className="actions">
                  <button
                    onClick={async () =>
                      download('interview-backup.json', await exportData())
                    }
                  >
                    <Download size={16} />
                    {t('Export backup', '导出备份')}
                  </button>
                  <label className="filebutton">
                    {t('Import backup', '导入备份')}
                    <input
                      type="file"
                      accept="application/json"
                      onChange={async (e) => {
                        try {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          if (f.size > 10000000)
                            throw Error('Backup exceeds 10 MB.');
                          const { added, unchanged } = await importData(
                            JSON.parse(await f.text()),
                          );
                          await refresh();
                          setNotice(
                            t(
                              'Imported ' + added + ' · unchanged ' + unchanged,
                              '新增 ' +
                                added +
                                ' 条 · 已有 ' +
                                unchanged +
                                ' 条',
                            ),
                          );
                        } catch (err) {
                          setError(
                            err instanceof BackupConflict
                              ? t(
                                  'Conflicting or duplicate records. Nothing was imported. Your current records are intact.',
                                  '存在冲突或重复记录，未导入任何内容，现有资料已保留。',
                                )
                              : t(
                                  'Invalid backup or storage unavailable. No changes made.',
                                  '备份无效或存储不可用，未改动现有资料。',
                                ),
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    className="danger"
                    onClick={async () => {
                      if (
                        confirm(
                          t(
                            'Permanently delete all local opportunities, stories and transcripts?',
                            '永久删除本地所有岗位、经历和训练记录？',
                          ),
                        )
                      ) {
                        await deleteData();
                        await refresh();
                        setNotice('Local data deleted.');
                      }
                    }}
                  >
                    <Trash2 size={16} />
                    {t('Delete all data', '删除全部资料')}
                  </button>
                </div>
              </section>
            </>
          )}
        </main>
        <footer>
          Next Journey{' '}
          <span>
            Interview · {t('Built around your evidence', '围绕你的真实证据')}
          </span>
        </footer>
      </div>
      {modal && (
        <Modal
          title={
            modal === 'opportunity'
              ? t('New opportunity', '新目标岗位')
              : t('Capture an experience', '记录真实经历')
          }
          close={() => setModal(null)}
        >
          {modal === 'opportunity' ? (
            <OpportunityForm
              prior={ops}
              save={async (o) => {
                await saveOp(o);
                setModal(null);
                setPage('Opportunities');
              }}
            />
          ) : (
            <StoryForm
              save={async (s) => {
                await db.stories.put(s);
                await refresh();
                setModal(null);
              }}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
function PageHead({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
function Empty({
  icon,
  title,
  text,
  action,
  label,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  action: () => void;
  label: string;
}) {
  return (
    <div className="empty">
      <span className="emptyicon">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      <button onClick={action}>
        {label}
        <Plus size={15} />
      </button>
    </div>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="sectionhead">
        <h2>{title}</h2>
        <button
          className="iconbutton"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function OpportunityForm({
  save,
  prior,
}: {
  prior: Opportunity[];
  save: (o: Opportunity) => Promise<void>;
}) {
  const [roleTitle, setRoleTitle] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const jd = String(f.get('jd'));
        await save({
          id: uid(),
          company: String(f.get('company')),
          role: String(f.get('role')),
          jd,
          resume: String(f.get('resume')),
          jobFunction: String(f.get('jobFunction') || '') || undefined,
          domain: String(f.get('domain')),
          level: String(f.get('level')),
          created: Date.now(),
          requirements: extractRequirements(jd),
          sources: [],
        });
      }}
    >
      <div className="formgrid">
        <label>
          Company / 公司
          <input
            name="company"
            required
            maxLength={200}
            placeholder="Company name"
            autoFocus
          />
        </label>
        <label>
          Role / 岗位
          <input
            name="role"
            onChange={(e) => setRoleTitle(e.target.value)}
            required
            maxLength={200}
            placeholder="Role title"
          />
        </label>
        <label>
          Business domain / 业务领域
          <select name="domain" defaultValue="General professional">
            {Object.keys(domains).map((x) => (
              <option key={x} value={x}>
                {x === 'General professional'
                  ? 'General professional · AI infers domain from JD in design'
                  : x}
              </option>
            ))}
          </select>
        </label>
        <label>
          Seniority / 职级
          <select name="level">
            <option>Individual contributor</option>
            <option>Manager</option>
            <option>Senior leader</option>
            <option>Executive</option>
          </select>
        </label>
      </div>
      <label>
        Job function / 岗位职能
        <select name="jobFunction">
          <option value="">
            Auto ·{' '}
            {profiles.find((p) => p[1].test(roleTitle))?.[0] ??
              '按职位及已确认 JD 建议'}
          </option>
          {profiles.map((p) => (
            <option key={p[0]}>{p[0]}</option>
          ))}
          <option>{general}</option>
        </select>
      </label>
      <DocumentImport target="jd" />
      <label>
        Original job description / JD 原文
        <textarea
          name="jd"
          rows={6}
          maxLength={60000}
          required
          placeholder="Paste the original job description. Keep the source wording."
        />
      </label>
      {prior.some((x) => x.resume) && (
        <label>
          Copy a résumé snapshot / 复用投递版本
          <select
            defaultValue=""
            onChange={(e) => {
              const entry = prior.find((x) => x.id === e.target.value);
              const target = e.target.form?.elements.namedItem(
                'resume',
              ) as HTMLTextAreaElement;
              if (
                entry &&
                target &&
                (!target.value ||
                  confirm('Replace this draft with the selected résumé?'))
              )
                target.value = entry.resume;
              e.target.value = '';
            }}
          >
            <option value="">Choose a previous application</option>
            {prior
              .filter((x) => x.resume)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.role} · {x.company} ·{' '}
                  {new Date(x.created).toLocaleString()}
                </option>
              ))}
          </select>
        </label>
      )}
      <DocumentImport target="resume" />
      <label>
        Resume / 简历
        <textarea
          name="resume"
          rows={4}
          maxLength={60000}
          placeholder="Paste a redacted resume. Do not include confidential client or account information."
        />
      </label>
      <p className="muted">
        Saved on this device. Nothing is sent to an AI service when you create a
        file.
      </p>
      <button className="primary" type="submit">
        Create preparation file
      </button>
    </form>
  );
}
function StoryForm({ save }: { save: (s: Story) => Promise<void> }) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        await save({
          id: uid(),
          title: String(f.get('title')),
          situation: String(f.get('situation')),
          task: String(f.get('task')),
          action: String(f.get('action')),
          result: String(f.get('result')),
          reflection: String(f.get('reflection')),
          source: String(f.get('source')),
          confirmed: f.get('confirmed') === 'on',
          version: 1,
          updated: Date.now(),
        });
      }}
    >
      <label>
        Story title
        <input name="title" required autoFocus maxLength={200} />
      </label>
      {['situation', 'task', 'action', 'result', 'reflection'].map((k) => (
        <label key={k}>
          {k.toUpperCase()}
          <textarea
            name={k}
            rows={2}
            maxLength={10000}
            required={k === 'action'}
          />
        </label>
      ))}
      <label>
        Source / provenance
        <input
          name="source"
          required
          placeholder="Personal recollection, project record, review…"
        />
      </label>
      <label className="checklabel">
        <input type="checkbox" name="confirmed" />I confirm this describes my
        actual experience.
      </label>
      <button className="primary">Save story</button>
    </form>
  );
}
function Research({
  op,
  save,
}: {
  op: Opportunity;
  save: (o: Opportunity) => Promise<void>;
}) {
  return (
    <section className="research">
      <h2>Company research</h2>
      <p className="muted">
        Manual sources only. No live search or claims of real interview
        questions.
      </p>
      {op.sources.map((s) => (
        <article key={s.id}>
          <span className="tag">{s.kind}</span>
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          {/^https?:\/\//.test(s.url) && (
            <a href={s.url} target="_blank" rel="noreferrer">
              Source <ArrowUpRight size={14} />
            </a>
          )}
        </article>
      ))}
      <details>
        <summary>Add research source</summary>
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
            Title
            <input required name="title" />
          </label>
          <label>
            Source URL
            <input name="url" type="url" />
          </label>
          <label>
            Evidence type
            <select name="kind">
              <option value="official">Official source</option>
              <option value="experience">Public experience</option>
              <option value="hypothesis">Hypothesis · unverified</option>
            </select>
          </label>
          <label>
            Source notes
            <textarea required name="text" />
          </label>
          <button>Add source</button>
        </form>
      </details>
    </section>
  );
}
function Setup({
  ops,
  selected,
  select,
  start,
}: {
  ops: Opportunity[];
  selected: string;
  select: (id: string) => void;
  start: (config: any) => void;
}) {
  return (
    <div className="setupgrid">
      <form
        className="setup"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start({
            focusId: String(f.get('focusId') || '') || undefined,
            mode: String(f.get('mode')),
            round: String(f.get('round')),
            pressure: String(f.get('pressure')),
            language: String(f.get('language')),
            feedbackLanguage: String(f.get('feedbackLanguage')),
            minutes: Number(f.get('minutes')),
          });
        }}
      >
        <span className="eyebrow">SESSION BRIEF</span>
        <h2>Make this practice count.</h2>
        <label>
          Opportunity
          <select value={selected} onChange={(e) => select(e.target.value)}>
            {ops.map((o) => (
              <option key={o.id} value={o.id}>
                {o.company} · {o.role}
              </option>
            ))}
          </select>
        </label>
        <label>
          Practice focus / 训练重点
          <select key={selected} name="focusId">
            <option value="">Whole role / 岗位全貌</option>
            {ops
              .find((o) => o.id === selected)
              ?.requirements.filter((r) => r.confirmed && r.kind === 'explicit')
              .map((r) => (
                <option value={r.id} key={r.id}>
                  {r.quote}
                </option>
              ))}
          </select>
        </label>
        <div className="formgrid">
          <label>
            Practice mode
            <select name="mode">
              {[
                'Full Simulation',
                'Coaching',
                'Focused Drill',
                'Story Rehearsal',
                'Adaptive Practice',
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Interview round
            <select name="round">
              {[
                'Hiring Manager',
                'Recruiter',
                'Behavioral / Competency',
                'Domain / Technical',
                'Case',
                'Executive',
                'Offer Discussion',
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Pressure
            <select name="pressure">
              <option>Balanced</option>
              <option>Supportive</option>
              <option>Challenging</option>
            </select>
          </label>
          <label>
            Duration
            <select name="minutes">
              {[15, 30, 45, 60].map((x) => (
                <option key={x} value={x}>
                  {x} minutes
                </option>
              ))}
            </select>
          </label>
          <label>
            Interview language
            <select name="language">
              <option>English</option>
              <option>中文</option>
            </select>
          </label>
          <label>
            Feedback language
            <select name="feedbackLanguage">
              <option>中文</option>
              <option>English</option>
            </select>
          </label>
        </div>
        <button className="primary wide">
          <AudioLines size={18} />
          Enter session
        </button>
      </form>
      <aside className="sessionguide">
        <div className="guideglyph">
          <AudioLines size={44} />
        </div>
        <h2>
          A conversation.
          <br />
          Not a performance.
        </h2>
        <p>
          Take a breath. Think before you answer. Use examples you can stand
          behind.
        </p>
        <ul>
          <li>One question at a time</li>
          <li>Follow-ups grounded in your experience</li>
          <li>Feedback after a full simulation</li>
          <li>No recording saved</li>
        </ul>
        <div className="notice">
          Live voice requires verified private access and a free Gemini project.
          Offline text rehearsal is available without an API key.
        </div>
      </aside>
    </div>
  );
}
function SessionPanel({
  zh,
  interview,
  update,
  close,
  review,
}: {
  interview: Interview;
  zh: boolean;
  update: (i: Interview) => Promise<void>;
  close: () => void;
  review: (i: Interview) => void;
}) {
  const gateway = useGateway();
  const transcript = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(interview),
    [liveState, setLiveState] = useState<LiveState>('paused'),
    [message, setMessage] = useState(''),
    [answerState, setAnswerState] = useState<'idle' | 'captured' | 'waiting'>(
      'idle',
    ),
    [voice, setVoice] = useState(false),
    [muted, setMuted] = useState(false),
    [partial, setPartial] = useState(''),
    [captions, setCaptions] = useState(true),
    [answer, setAnswer] = useState(interview.offlineDraft ?? ''),
    [typed, setTyped] = useState(interview.voiceDraft ?? ''),
    [elapsed, setElapsed] = useState(interview.elapsedSeconds || 0);
  const elapsedRef = useRef(interview.elapsedSeconds || 0),
    stateRef = useRef<LiveState>('paused');
  stateRef.current = liveState;
  const live = useRef<LiveInterview | null>(null),
    cur = useRef(interview);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  function draft(field: 'offlineDraft' | 'voiceDraft', value: string) {
    cur.current = { ...cur.current, [field]: value || undefined };
    clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      const { offlineDraft, voiceDraft, id } = cur.current;
      void db.sessions
        .update(id, { offlineDraft, voiceDraft })
        .catch(() => setMessage('Draft not saved. Keep this window open.'));
    }, 250);
  }
  const persist = (i: Interview) => {
    const next = {
      ...i,
      elapsedSeconds: elapsedRef.current,
      timings: live.current?.metrics.slice(-2000) ?? i.timings,
    };
    cur.current = next;
    setCurrent(next);
    void update(next).catch(() => {
      live.current?.pause();
      setLiveState('error');
      setMessage(
        'Local save failed. Keep this tab open and export your session.',
      );
    });
  };
  useEffect(() => {
    const el = transcript.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [current.turns.length, captions]);
  useEffect(() => {
    const suspend = () => {
      if (
        stateRef.current === 'ended' ||
        (stateRef.current === 'paused' && !live.current)
      )
        return;
      live.current?.pause();
      setLiveState('paused');
      persist({ ...cur.current, status: 'paused' });
    };
    window.addEventListener('pagehide', suspend);
    const networkLost = () => {
      const currentLive = live.current;
      if (
        !currentLive ||
        currentLive.stopped ||
        currentLive.state === 'reconnecting'
      )
        return;
      if (!currentLive.session) return suspend();
      currentLive.closed(0, '', !!currentLive.consumedHandle);
    };
    window.addEventListener('offline', networkLost);
    const timer = setInterval(() => {
      if (
        ['listening', 'speaking', 'reconnecting'].includes(stateRef.current)
      ) {
        elapsedRef.current++;
        if (elapsedRef.current % 5 === 0) persist(cur.current);
        setElapsed(elapsedRef.current);
        if (elapsedRef.current >= cur.current.minutes * 60) {
          live.current?.pause();
          setLiveState('paused');
          setMessage(
            'Planned duration reached. End and review, or save your session.',
          );
          persist({ ...cur.current, status: 'paused' });
        }
      }
    }, 1000);
    return () => {
      clearTimeout(draftTimer.current);
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('offline', networkLost);
      clearInterval(timer);
      live.current?.pause();
    };
  }, []);
  const add = (turn: Turn) =>
    persist({ ...cur.current, turns: appendTurn(cur.current.turns, turn) });
  async function startVoice(fresh = false) {
    if (
      !gateway?.enabled ||
      !confirm(
        (cur.current.prepared
          ? sharing
          : (evidenceTopic(
              cur.current.snapshot.opportunity,
              cur.current.focusId,
            )
              ? 'Includes the selected résumé topic only: ' +
                evidenceTopic(
                  cur.current.snapshot.opportunity,
                  cur.current.focusId,
                ) +
                '. '
              : '') + consentText) +
          'live audio, answers you explicitly send, and the last six turns on a fresh connection?',
      )
    )
      return;
    setMuted(false);
    setVoice(true);
    setMessage('');
    live.current?.pause();
    if (!guest && fresh)
      sessionStorage.removeItem('resume-v2:' + cur.current.id);
    live.current = new LiveInterview(
      cur.current,
      (s, m) => {
        setLiveState(s);
        if (s === 'error') persist({ ...cur.current, status: 'paused' });
        if (m) setMessage(m);
      },
      add,
    );
    setAnswerState('idle');
    live.current.onAnswer = setAnswerState;
    live.current.onCaption = (speaker, text) =>
      setPartial(
        text
          ? (speaker === 'candidate' ? 'You · ' : 'Interviewer · ') +
              text.slice(-320)
          : '',
      );
    await live.current.start();
  }
  function offline() {
    setMessage('');
    setVoice(false);
    if (!guest) sessionStorage.removeItem('resume-v2:' + cur.current.id);
    live.current?.pause();
    if (!cur.current.turns.length)
      add({
        id: uid(),
        speaker: 'interviewer',
        text: starterQuestion(cur.current),
        at: Date.now(),
      });
    setLiveState('listening');
  }
  async function finish() {
    stateRef.current = 'ended';
    live.current?.stop();
    if (!guest) sessionStorage.removeItem('resume-v2:' + cur.current.id);
    clearTimeout(draftTimer.current);
    const ended = {
      ...cur.current,
      timings: live.current?.metrics.slice(-2000) ?? cur.current.timings,
      elapsedSeconds: elapsedRef.current,
      status: 'ended' as const,
      ended: Date.now(),
    };
    try {
      await update(ended);
      review(ended);
    } catch {
      setMessage('Could not save. Export this session before leaving.');
    }
  }
  return (
    <div className={voice ? 'studio live' : 'studio'}>
      <div className="studiobar">
        <span>
          {current.snapshot.opportunity.company} / {current.round}
        </span>
        <span className="clock">
          {Math.floor(elapsed / 60)
            .toString()
            .padStart(2, '0')}
          :{(elapsed % 60).toString().padStart(2, '0')}
        </span>
      </div>
      {liveState === 'paused' && (
        <DesignPanel
          zh={zh}
          i={current}
          enabled={!!gateway?.text}
          save={(prepared) => {
            sessionStorage.removeItem('resume-v2:' + cur.current.id);
            live.current?.stop();
            live.current = null;
            persist({ ...cur.current, prepared });
          }}
        />
      )}
      <div className="voicearea">
        <span className="tag">
          {voice
            ? 'LIVE VOICE'
            : liveState === 'paused'
              ? 'SESSION READY'
              : 'OFFLINE TEXT REHEARSAL'}
        </span>
        <div
          className={`voiceorb ${liveState === 'speaking' ? 'speaking' : ''}`}
        >
          <AudioLines size={56} />
        </div>
        <h2>
          {
            {
              paused: 'Ready when you are.',
              connecting: 'Connecting securely…',
              opening: 'Waiting for the first question…',
              listening: voice
                ? answerState === 'waiting'
                  ? zh
                    ? '等待面试官回应，麦克风发送已暂停'
                    : 'Answer sent. Waiting for audio…'
                  : 'Listening. Take your time.'
                : 'Think it through. Make it yours.',
              speaking: 'Interviewer speaking',
              reconnecting: 'Restoring your conversation…',
              error: 'Session interrupted.',
              ended: 'Session complete.',
            }[liveState]
          }
        </h2>
        <p>
          {voice && captions && partial
            ? partial
            : voice
              ? captions &&
                liveState === 'listening' &&
                current.turns.at(-1)?.speaker === 'interviewer'
                ? current.turns.at(-1)?.text
                : muted
                  ? 'Microphone muted. Unmute to speak.'
                  : 'Audio streams directly to Gemini. Mute to type a redacted answer.'
              : liveState === 'paused'
                ? gateway?.enabled
                  ? current.prepared
                    ? 'Voice adapts to your answers. Offline text uses the saved plan.'
                    : 'Without a plan, voice uses confirmed JD excerpts and excludes résumé text.'
                  : 'Voice requires owner sign-in and an enabled gateway. Local practice is available.'
                : 'Local structured prompts · No AI assessment during practice.'}
        </p>
        {message && (
          <div className="alert" role="alert">
            {message}
          </div>
        )}
        <div className="actions center">
          {liveState === 'paused' ||
          liveState === 'error' ||
          liveState === 'ended' ? (
            <>
              <button
                className="primary"
                disabled={!gateway?.enabled || elapsed >= current.minutes * 60}
                onClick={() => startVoice()}
              >
                <Mic size={17} />
                {!guest && sessionStorage.getItem('resume-v2:' + current.id)
                  ? 'Resume live voice'
                  : current.turns.at(-1)?.speaker === 'interviewer'
                    ? 'Continue from last question'
                    : 'Start live voice'}
              </button>
              {!guest && sessionStorage.getItem('resume-v2:' + current.id) && (
                <button
                  disabled={
                    !gateway?.enabled || elapsed >= current.minutes * 60
                  }
                  onClick={() => startVoice(true)}
                >
                  Reconnect from transcript
                </button>
              )}
              <button
                className={!gateway?.enabled ? 'primary' : ''}
                disabled={elapsed >= current.minutes * 60}
                onClick={offline}
              >
                Use offline text
              </button>
            </>
          ) : (
            <>
              {voice &&
                liveState === 'listening' &&
                !muted &&
                answerState === 'captured' && (
                  <button
                    className="primary"
                    onClick={() => live.current?.finishAnswer()}
                  >
                    {zh ? '回答完毕，请继续' : 'Finish answer'}
                  </button>
                )}
              {voice && (
                <button
                  disabled={
                    answerState === 'waiting' ||
                    liveState === 'opening' ||
                    liveState === 'connecting' ||
                    liveState === 'reconnecting'
                  }
                  onClick={() => {
                    const value = !muted;
                    setMuted(value);
                    live.current?.mute(value);
                  }}
                >
                  {muted ? <MicOff size={18} /> : <Mic size={18} />}{' '}
                  {muted ? 'Unmute' : 'Mute'}
                </button>
              )}
              <button
                onClick={() => {
                  live.current?.pause();
                  setLiveState('paused');
                  persist({ ...cur.current, status: 'paused' });
                }}
              >
                <Pause size={17} />
                Pause
              </button>
              {voice && liveState === 'speaking' && (
                <button onClick={() => live.current?.interrupt()}>
                  Stop playback
                </button>
              )}
            </>
          )}
          <button className="danger" onClick={finish}>
            <Square size={15} />
            End & review
          </button>
        </div>
        <div className="actions center">
          <label className="checklabel">
            <input
              type="checkbox"
              checked={captions}
              onChange={(e) => setCaptions(e.target.checked)}
            />
            Show transcript
          </label>
          {(liveState === 'paused' || liveState === 'error') && (
            <button className="textbutton" onClick={close}>
              Save & leave
            </button>
          )}
        </div>
      </div>
      {(liveState === 'paused' || liveState === 'error') &&
        (typed || answer) && (
          <p className="coachHint" role="status">
            Unsent draft retained locally.{' '}
            {answer
              ? 'Choose offline text to continue.'
              : 'Mute after reconnecting to edit it.'}
          </p>
        )}
      {voice && muted && liveState === 'listening' && (
        <form
          className="answerbox"
          onSubmit={(e) => {
            e.preventDefault();
            if (live.current?.sendTyped(typed)) {
              draft('voiceDraft', '');
              persist(cur.current);
              setTyped('');
              setMessage('');
            } else
              setMessage(
                'Wait for the current turn to end. Your draft is retained.',
              );
          }}
        >
          <label>
            Type a redacted answer · sent to Gemini
            <textarea
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                draft('voiceDraft', e.target.value);
              }}
              maxLength={2000}
              rows={3}
              required
            />
          </label>
          <button className="primary" disabled={!typed.trim()}>
            Send answer
          </button>
        </form>
      )}
      {captions && (
        <div ref={transcript} className="transcript" aria-live="polite">
          {current.turns.map((t) => (
            <div className={`turn ${t.speaker}`} key={t.id}>
              <span>
                {t.speaker === 'candidate' ? 'YOU' : 'INTERVIEWER'}
                <small>{new Date(t.at).toLocaleTimeString()}</small>
              </span>
              <p>{t.text}</p>
            </div>
          ))}
        </div>
      )}
      {!voice && liveState === 'listening' && current.mode === 'Coaching' && (
        <details className="coachHint">
          <summary>
            {current.language === '中文' ? '查看教练提示' : 'Show coaching cue'}
          </summary>
          {
            reviewSignals(current.turns, current.language === '中文').find(
              (c) => !c.turn,
            )?.question
          }
        </details>
      )}
      {!voice && liveState === 'listening' && (
        <form
          className="answerbox"
          onSubmit={(e) => {
            e.preventDefault();
            if (!answer.trim()) return;
            const at = Date.now();
            draft('offlineDraft', '');
            const question = nextQuestion(cur.current, answer);
            const turns: Turn[] = [
              ...cur.current.turns,
              { id: uid(), speaker: 'candidate', text: answer.trim(), at },
            ];
            if (question)
              turns.push({
                id: uid(),
                speaker: 'interviewer',
                text: question,
                at: at + 1,
              });
            if (!question) {
              cur.current = { ...cur.current, turns };
              void finish();
            } else persist({ ...cur.current, turns });
            setAnswer('');
          }}
        >
          <label>
            Your response
            <textarea
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                draft('offlineDraft', e.target.value);
              }}
              rows={3}
              maxLength={15000}
              required
            />
          </label>
          <button className="primary">Save response & continue</button>
        </form>
      )}
    </div>
  );
}
function Report({
  interview: i,
  back,
  rehearse,
}: {
  interview: Interview;
  back: () => void;
  rehearse: (question?: Turn) => void;
}) {
  const gateway = useGateway();
  const [notes, setNotes] = useState(i.selfNotes),
    [saved, setSaved] = useState(false),
    [assessment, setAssessment] = useState<Assessment | null>(() => {
      try {
        return i.assessment ? verifyAssessment(i.assessment, i) : null;
      } catch {
        return null;
      }
    }),
    [assessmentError, setAssessmentError] = useState(''),
    [busy, setBusy] = useState(false);
  async function assess() {
    if (
      !gateway?.text ||
      !confirm(
        (i.prepared ? sharing : consentText) +
          'the full transcript for review?',
      )
    )
      return;
    setBusy(true);
    setAssessmentError('');
    try {
      const r = await fetch('/api/assess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(providerInput(i, 'review')),
        signal: AbortSignal.timeout(50000),
      });
      let d;
      try {
        d = await r.json();
      } catch {
        throw Error('Private analysis gateway is not connected.');
      }
      if (!r.ok) throw Error(d.error);
      const verified = verifyAssessment(d, i);
      await db.sessions.update(i.id, { assessment: verified });
      i.assessment = verified;
      setAssessment(verified);
    } catch (e) {
      setAssessmentError(
        e instanceof Error ? e.message : 'Assessment unavailable',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="sectionhead">
        <button onClick={back}>All sessions</button>
        <div className="actions">
          <button
            onClick={() =>
              download('session-report.json', {
                ...i,
                offlineDraft: undefined,
                voiceDraft: undefined,
              })
            }
          >
            <Download size={16} />
            Export session
          </button>
          <button className="primary" onClick={() => rehearse()}>
            Practice again
          </button>
        </div>
      </div>
      <div className="reporthead">
        <span className="eyebrow">SESSION REVIEW</span>
        <h2>{i.snapshot.opportunity.role}</h2>
        <p>
          {i.snapshot.opportunity.company} · {i.mode} · {i.language} ·{' '}
          {i.rubricVersion}
        </p>
        <span className="tag">
          {assessment
            ? 'Evidence-validated AI assessment · review required'
            : 'AI assessment not run'}
        </span>
        {!assessment &&
          i.status === 'ended' &&
          i.turns.some((t) => t.speaker === 'candidate') && (
            <button
              style={{ marginLeft: 12 }}
              disabled={
                busy ||
                !gateway?.text ||
                (!i.prepared &&
                  !i.snapshot.opportunity.requirements.some((r) => r.confirmed))
              }
              onClick={assess}
            >
              {busy
                ? 'Analyzing…'
                : !gateway?.text
                  ? 'Review locked · Settings'
                  : !i.prepared &&
                      !i.snapshot.opportunity.requirements.some(
                        (r) => r.confirmed,
                      )
                    ? 'No confirmed requirement'
                    : 'Request evidence assessment'}
            </button>
          )}
        {assessmentError && (
          <div className="alert" role="alert">
            {assessmentError}
          </div>
        )}
      </div>
      {i.prepared && (
        <DesignReport
          p={i.prepared}
          practice={(text) =>
            rehearse({
              id: uid(),
              speaker: 'interviewer',
              at: Date.now(),
              text,
            })
          }
        />
      )}
      {assessment && (
        <section className="assessment">
          <h2>Evidence assessment</h2>
          <p>{assessment.summary}</p>
          {assessment.items.map((a, index) => (
            <article className="story" key={index}>
              <div className="sectionhead">
                <h3>{a.competency}</h3>
                <span className="tag">
                  {a.score ? `${a.score} / 5` : a.status}
                </span>
              </div>
              <small>
                {a.dimension} ·{' '}
                {
                  (i.prepared
                    ? planRequirements(i.prepared)
                    : i.snapshot.opportunity.requirements
                  ).find((r) => r.id === a.requirementId)?.quote
                }
              </small>
              <p>{a.rationale}</p>
              {a.evidence.map((e, n) => (
                <a
                  className="sourcequote"
                  style={{ display: 'block' }}
                  href={`#${e.turnId}`}
                  key={n}
                >
                  “{e.quote}” ·{' '}
                  {new Date(
                    i.turns.find((t) => t.id === e.turnId)!.at,
                  ).toLocaleTimeString()}
                </a>
              ))}
              <p>Next practice: {a.nextPractice}</p>
            </article>
          ))}
        </section>
      )}
      <div className="detailgrid">
        <section>
          {i.status === 'ended' && !i.prepared && (
            <ResponseNotes i={i} retry={rehearse} />
          )}
          {i.status === 'ended' && <ReviewGuide i={i} />}
          <VoiceReport session={i} />
          {(i.voiceDraft || i.offlineDraft) && (
            <details className="reviewGuide">
              <summary>Unsent drafts · excluded from assessment</summary>
              {[i.offlineDraft, i.voiceDraft].map(
                (text, n) => text && <p key={n}>{text}</p>,
              )}
            </details>
          )}
          <h2>Evidence timeline</h2>
          {i.turns.length ? (
            i.turns.map((t) => (
              <div className={`turn ${t.speaker}`} id={t.id} key={t.id}>
                <span>
                  {t.speaker}
                  <small>{new Date(t.at).toLocaleTimeString()}</small>
                </span>
                <div>
                  <p>{t.text}</p>
                  {i.status === 'ended' && t.speaker === 'interviewer' && (
                    <button className="textbutton" onClick={() => rehearse(t)}>
                      Rehearse this question
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="muted">
              No transcript captured. Nothing can be assessed.
            </p>
          )}
          <label>
            Reflection & next practice
            <textarea
              rows={5}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setSaved(false);
              }}
            />
          </label>
          <button
            onClick={async () => {
              await db.sessions.update(i.id, { selfNotes: notes });
              i.selfNotes = notes;
              setSaved(true);
            }}
          >
            {saved ? 'Saved' : 'Save reflection'}
          </button>
        </section>
        <aside className="contextpanel">
          <h3>Assessment standard</h3>
          <p>Behavior anchors · bars-1.0</p>
          {anchors.map(([n, text]) => (
            <div className="anchor" key={n}>
              <strong>{n}</strong>
              <p>{text}</p>
            </div>
          ))}
          <div className="notice">
            Not assessed ≠ insufficient evidence. A score requires a specific
            competency, original quote, timestamp and role requirement. No
            hiring probability is calculated.
          </div>
          <h3>Comparison rules</h3>
          <p>
            Compare only matching competency, difficulty and rubric versions. No
            trend is shown until comparable assessments exist.
          </p>
        </aside>
      </div>
    </>
  );
}
function download(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
createRoot(document.getElementById('root')!).render(<App />);

function DocumentImport({ target }: { target: string }) {
  const [message, setMessage] = useState('');
  return (
    <div className="documentimport">
      <label className="filebutton">
        Import {target === 'jd' ? 'JD' : 'resume'} file
        <input
          type="file"
          accept=".pdf,.docx,.txt"
          onChange={async (e) => {
            const input = e.currentTarget;
            const form = input.closest('form');
            const file = input.files?.[0];
            if (!file) return;
            setMessage('Extracting locally…');
            try {
              const text = await extractDocument(file);
              const field = form?.elements.namedItem(
                target,
              ) as HTMLTextAreaElement | null;
              if (field) field.value = text;
              setMessage('Imported locally. Review and redact before saving.');
            } catch (error) {
              setMessage(
                error instanceof Error ? error.message : 'Import failed.',
              );
            }
            input.value = '';
          }}
        />
      </label>
      <small role="status">{message}</small>
    </div>
  );
}
