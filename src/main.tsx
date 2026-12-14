import { DesignPanel, DesignReport, sharing } from './DesignPanel';
import { planRequirements } from './blueprint';
import { Launch, Dossier, MaterialBrief, Steps } from './Launch';
import { ResponseNotes } from './PracticeDesk';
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
import './launch.css';
const nav = [
  ['Overview', LayoutDashboard],
  ['Opportunities', BriefcaseBusiness],
  ['Studio', AudioLines],
  ['Performance', ChartNoAxesCombined],
  ['Knowledge', Library],
] as const;
function App() {
  const [editor, setEditor] = useState<Opportunity | 'new' | null>(null),
    dirty = useRef(false),
    [planning, setPlanning] = useState<Interview | null>(null),
    [page, setPage] = useState('Overview'),
    [ops, setOps] = useState<Opportunity[]>([]),
    [stories, setStories] = useState<Story[]>([]),
    [sessions, setSessions] = useState<Interview[]>([]),
    [selected, setSelected] = useState<string>(''),
    [modal, setModal] = useState<'story' | null>(null),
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
  }, [page, editor, ops.length, active?.id, report?.id]);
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
  const visibleStories = stories.filter((s) =>
    [s.title, s.action, s.task, s.result, s.situation, s.reflection, s.source]
      .join(' ')
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  const op = ops.find((o) => o.id === selected) || ops[0];
  function applyRole(o: Opportunity) {
    setOps((prev) =>
      prev.some((x) => x.id === o.id)
        ? prev.map((x) => (x.id === o.id ? o : x))
        : [o, ...prev],
    );
    setSelected(o.id);
  }
  async function saveOp(o: Opportunity, editorSubmit = false) {
    // Controlled evidence fields must reflect each input event synchronously.
    if (!editorSubmit) applyRole(o);
    try {
      await db.opportunities.put(o);
    } catch {
      setError(
        t(
          'Could not save your changes. Check browser storage.',
          '保存失败，请检查浏览器存储空间。',
        ),
      );
      if (!editorSubmit) await refresh();
      window.scrollTo(0, 0);
      return false;
    }
    if (editorSubmit) applyRole(o);
    return true;
  }
  async function start(
    config: {
      focusId?: string;
      mode: string;
      round: string;
      pressure: string;
      language: string;
      feedbackLanguage: string;
      minutes: number;
    },
    design = false,
  ) {
    if (!op) return;
    // A focus confirmed in Setup belongs to this snapshot only.
    const source = {
      ...op,
      requirements: op.requirements.map((r) =>
        r.id === config.focusId &&
        r.kind === 'explicit' &&
        r.quote === r.text &&
        op.jd.includes(r.quote)
          ? { ...r, confirmed: true }
          : r,
      ),
    };
    const i: Interview = {
      id: uid(),
      opportunityId: op.id,
      created: Date.now(),
      ...config,
      turns: [],
      status: 'active',
      snapshot: {
        opportunity: structuredClone({
          ...source,
          jobFunction: profile(source)?.[0] ?? general,
        }),
        stories: structuredClone(
          stories.filter(
            (s) =>
              s.confirmed &&
              source.requirements.some(
                (r) => r.confirmed && r.storyId === s.id,
              ),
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
    if (design) {
      setPlanning(i);
      return;
    }
    await enter(i);
  }
  async function enter(i: Interview) {
    try {
      await db.sessions.put(i);
    } catch {
      setError(
        t(
          'Session could not be saved. Check browser storage.',
          '无法保存训练，请检查浏览器存储。',
        ),
      );
      return;
    }
    setActive(i);
    await refresh();
  }
  async function updateInterview(i: Interview) {
    await db.sessions.put(i);
    setSessions((prev) => prev.map((x) => (x.id === i.id ? i : x)));
  }
  const editing = !active && (!!editor || !op);
  const discard = () =>
    !dirty.current ||
    confirm(t('Discard unsaved changes?', '放弃尚未保存的修改？'));
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  const origin = useRef('Overview');
  const beginRole = (role?: Opportunity) => {
    origin.current = page;
    setPage('Studio');
    setEditor(role ?? 'new');
    setNotice('');
  };
  const go = (p: string) => {
    if (page === 'Studio' && editing && p === 'Studio') return;
    if (!discard()) return;
    dirty.current = false;
    setEditor(null);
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
  const openSession = (s?: Interview) => {
    if (s) setSelected(s.opportunityId);
    if (s?.status === 'ended') {
      go('Performance');
      setReport(s);
    } else {
      go('Studio');
      if (s) setActive(s);
    }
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
            {guest
              ? t('Guest workspace', '访客工作区')
              : t('Personal workspace', '个人工作区')}
            <small>
              {guest
                ? t('Local practice', '本地练习')
                : t('Private · Local-first', '私人 · 本地优先')}
            </small>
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
            <span>
              {zh
                ? (
                    {
                      Overview: '总览',
                      Opportunities: '目标岗位',
                      Studio: '训练室',
                      Performance: '表现复盘',
                      Knowledge: '职业知识',
                      Settings: '设置',
                    } as Record<string, string>
                  )[page]
                : page}
            </span>
          </div>
          <div className="headTools">
            <button
              className="langSwap"
              onClick={() => {
                const next = zh ? 'English' : '中文';
                localStorage.setItem('ui-language', next);
                setLocale(next);
              }}
            >
              {zh ? 'EN' : '中文'}
            </button>
            <span className="localbadge">
              <span />
              {guest
                ? t('Guest', '访客')
                : t('Private workspace', '个人工作区')}
            </span>
          </div>
        </header>
        <main>
          {guest && !active && page !== 'Overview' && (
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
            <Launch
              ops={ops}
              op={op}
              sessions={sessions}
              zh={zh}
              t={t}
              select={(id, details) => {
                setSelected(id);
                if (details) go('Opportunities');
              }}
              open={openSession}
              add={() => beginRole()}
              start={() => go('Studio')}
            />
          )}
          {page === 'Opportunities' && (
            <>
              <PageHead
                title={t('Opportunities', '目标岗位')}
                description={t(
                  'Keep the job description, submitted résumé and interview history together.',
                  '按岗位管理职位原文、投递简历和面试记录。',
                )}
                action={
                  ops.length > 0 && (
                    <button className="primary" onClick={() => beginRole()}>
                      <Plus size={17} />
                      {t('New role', '新建岗位')}
                    </button>
                  )
                }
              />
              {!ops.length ? (
                <Empty
                  icon={<BriefcaseBusiness />}
                  title={t('No saved roles yet', '还没有保存的岗位')}
                  text={t(
                    'Add a job description once, then reuse it for different interview rounds.',
                    '填写一次职位描述，就可以用同一份材料练习不同轮次。',
                  )}
                  action={() => beginRole()}
                  label={t('New role', '新建岗位')}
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
                    <Dossier
                      edit={() => beginRole(op)}
                      op={op}
                      t={t}
                      sessions={sessions}
                      open={openSession}
                      start={() => go('Studio')}
                    />
                  )}
                  {op && (
                    <div className="detailgrid">
                      <section>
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
                                save={async (o) => {
                                  await saveOp(o);
                                }}
                                zh={zh}
                              />
                            )}
                          </div>
                        ))}
                        <Research
                          op={op}
                          save={async (o) => {
                            await saveOp(o);
                          }}
                        />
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
                                  'Delete this role? Historical session snapshots remain.',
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
                          {t('Delete role', '删除岗位')}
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
                title={
                  active
                    ? t('The studio', '训练室')
                    : editing
                      ? editor && editor !== 'new'
                        ? t('Edit materials', '编辑材料')
                        : t('Prepare your interview', '准备面试')
                      : t('Interview setup', '面试设置')
                }
                description={
                  active
                    ? t(
                        'Your session is saved on this device.',
                        '本场训练保存在当前设备。',
                      )
                    : editing
                      ? t(
                          'Start with the job description. You can also import PDF, DOCX or TXT files.',
                          '先填写职位描述。支持导入 PDF、DOCX 或 TXT 文件。',
                        )
                      : guest
                        ? t(
                            'Choose how to practise in text on this device.',
                            '设置本机文字练习。',
                          )
                        : t(
                            'Choose a format, then review what you share.',
                            '选择面试形式，核对发送材料。',
                          )
                }
              />
              <Steps step={active ? 2 : editing ? 0 : 1} t={t} />
              {planning && (
                <DesignPanel
                  key={planning.id}
                  i={planning}
                  enabled
                  zh={zh}
                  standalone
                  dismiss={() => setPlanning(null)}
                  save={(p) => {
                    if (p) {
                      setPlanning(null);
                      void enter({ ...planning, prepared: p });
                    }
                  }}
                />
              )}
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
              ) : (
                <>
                  {editing && (
                    <RoleEditor
                      zh={zh}
                      initial={
                        editor === 'new' ? undefined : (editor ?? undefined)
                      }
                      prior={ops}
                      changed={() => {
                        dirty.current = true;
                      }}
                      cancel={() => {
                        if (discard()) {
                          dirty.current = false;
                          setEditor(null);
                          setPage(editor ? origin.current : 'Overview');
                        }
                      }}
                      save={async (o) => {
                        if (await saveOp(o, true)) {
                          dirty.current = false;
                          setEditor(null);
                        }
                      }}
                    />
                  )}
                  {op && (
                    <div hidden={editing}>
                      <Setup
                        key={op.id}
                        edit={() => beginRole(op)}
                        add={() => beginRole()}
                        t={t}
                        ops={ops}
                        selected={op?.id || ''}
                        select={setSelected}
                        start={start}
                      />
                      {sessions
                        .filter(
                          (s) =>
                            s.status !== 'ended' && s.opportunityId === op?.id,
                        )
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
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {page === 'Performance' && (
            <>
              <PageHead
                title={t('Performance', '表现复盘')}
                description={t(
                  'Review your exact words, check the evidence and rehearse a difficult question.',
                  '回看作答原文，核对评价依据，重练难题。',
                )}
              />
              {report ? (
                <Report
                  key={report.id}
                  zh={zh}
                  sessions={sessions}
                  interview={report}
                  back={() => {
                    setReport(null);
                    void refresh();
                  }}
                  rehearse={async (q) => {
                    const retry: Interview = {
                      ...report,
                      retryOf: q
                        ? { sessionId: report.id, turnId: q.id }
                        : undefined,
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
                    try {
                      await db.sessions.put(retry);
                    } catch {
                      setError(
                        t(
                          'Could not save the new practice session.',
                          '无法保存新练习。',
                        ),
                      );
                      return;
                    }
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
                      onClick={() => openSession(s)}
                    >
                      <span className="companyicon">
                        <AudioLines size={20} />
                      </span>
                      <div>
                        <strong>
                          {s.snapshot.opportunity.company} ·{' '}
                          {s.snapshot.opportunity.role}
                        </strong>
                        <small>
                          {new Date(s.created).toLocaleString()} · {s.mode} ·{' '}
                          {s.status === 'ended'
                            ? t('Completed', '已完成')
                            : t('Resume session', '继续训练')}
                        </small>
                      </div>
                      <span className="tag">
                        {
                          s.turns.filter((t) => t.speaker === 'candidate')
                            .length
                        }{' '}
                        {t('answers', '次作答')}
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
                  'Keep examples of decisions, outcomes and lessons learned for future interviews.',
                  '积累真实做过的事，让每次表达都有据可依。',
                )}
                action={
                  stories.length > 0 && (
                    <button
                      className="primary"
                      onClick={() => setModal('story')}
                    >
                      <Plus size={17} />
                      {t('Add a story', '添加经历')}
                    </button>
                  )
                }
              />
              {stories.length > 0 && (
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
                  <span className="tag">
                    STAR(R) · {stories.length} stories
                  </span>
                </div>
              )}
              {stories.length ? (
                !visibleStories.length ? (
                  <div className="notice" role="status">
                    {t('No matching stories.', '没有匹配的经历。')}{' '}
                    <button onClick={() => setFilter('')}>
                      {t('Clear search', '清空搜索')}
                    </button>
                  </div>
                ) : (
                  visibleStories.map((s) => (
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
                )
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
                  label={t('Add a story', '添加经历')}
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
          Next Journey <span>Interview Studio · 2026.12.14</span>
        </footer>
      </div>
      {modal && (
        <Modal
          title={t('Capture an experience', '记录真实经历')}
          close={() => setModal(null)}
        >
          <StoryForm
            save={async (s) => {
              await db.stories.put(s);
              await refresh();
              setModal(null);
            }}
          />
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
      <button className="primary" onClick={action}>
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
function RoleEditor({
  initial,
  zh,
  save,
  prior,
  cancel,
  changed,
}: {
  initial?: Opportunity;
  prior: Opportunity[];
  zh: boolean;
  save: (o: Opportunity) => Promise<void>;
  cancel: () => void;
  changed: () => void;
}) {
  const [roleTitle, setRoleTitle] = useState(initial?.role ?? ''),
    [busy, setBusy] = useState(false),
    [reading, setReading] = useState(0);
  const t = (a: string, b: string) => (zh ? b : a);
  const others = prior.filter((o) => o.resume && o.id !== initial?.id);
  const importProps = {
    zh,
    changed,
    loading: (delta: number) => setReading((n) => n + delta),
  };
  return (
    <form
      className="roleEditor"
      onChange={changed}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || reading) return;
        const f = new FormData(e.currentTarget);
        const value = (name: string) => String(f.get(name) ?? '');
        for (const name of ['company', 'role', 'jd', 'resume']) {
          const field = e.currentTarget.elements.namedItem(name) as
            HTMLInputElement | HTMLTextAreaElement;
          if (
            (field.required && !field.value.trim()) ||
            field.value.length > field.maxLength
          ) {
            field.setCustomValidity(
              t(
                'Check the content and length of this field.',
                '请核对内容和长度。',
              ),
            );
            field.reportValidity();
            field.oninput = () => field.setCustomValidity('');
            return;
          }
        }
        const jd = value('jd'),
          resume = value('resume');
        const old = new Map(initial?.requirements.map((r) => [r.quote, r]));
        const requirements = (
          jd === initial?.jd
            ? initial.requirements
            : extractRequirements(jd).map((r) => {
                const prev = old.get(r.quote);
                return prev?.kind === 'explicit' ? prev : r;
              })
        ).map((r) =>
          'cvLine' in r && r.cvLine && resume !== initial?.resume
            ? { ...r, cvLine: undefined }
            : r,
        );
        setBusy(true);
        try {
          await save({
            id: initial?.id ?? uid(),
            company: value('company').trim(),
            role: value('role').trim(),
            jd,
            resume,
            jobFunction: value('jobFunction') || undefined,
            domain: value('domain'),
            level: value('level'),
            created: initial?.created ?? Date.now(),
            requirements,
            sources: initial?.sources ?? [],
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="roleMeta">
        <label>
          {t('Company', '公司')}
          <input
            name="company"
            defaultValue={initial?.company}
            required
            maxLength={200}
            placeholder={t('Company name', '公司名称')}
            autoFocus
          />
        </label>
        <label>
          {t('Role', '岗位')}
          <input
            name="role"
            defaultValue={initial?.role}
            onChange={(e) => setRoleTitle(e.target.value)}
            required
            maxLength={200}
            placeholder={t('Job title', '职位名称')}
          />
        </label>
        <label>
          {t('Seniority', '职级')}
          <select name="level" defaultValue={initial?.level}>
            <option value="Individual contributor">
              {zh ? '独立贡献者' : 'Individual contributor'}
            </option>
            <option value="Manager">{zh ? '经理' : 'Manager'}</option>
            <option value="Senior leader">
              {zh ? '高级管理者' : 'Senior leader'}
            </option>
            <option value="Executive">{zh ? '高管' : 'Executive'}</option>
          </select>
        </label>
      </div>
      <div className="roleDocs">
        <div>
          <DocumentImport target="jd" {...importProps} />
          <label>
            {t('Original job description', 'JD 原文')}
            <textarea
              name="jd"
              defaultValue={initial?.jd}
              rows={6}
              maxLength={60000}
              required
              placeholder={
                zh
                  ? '粘贴职位描述原文。'
                  : 'Paste the original job description. Keep the source wording.'
              }
            />
          </label>
        </div>
        <div>
          <DocumentImport target="resume" {...importProps} />
          <label>
            {t('Resume', '简历')} · {t('Optional', '选填')}
            <textarea
              name="resume"
              defaultValue={initial?.resume}
              rows={6}
              maxLength={60000}
              placeholder={t(
                'Paste your résumé without confidential details.',
                '粘贴简历，请移除敏感信息。',
              )}
            />
          </label>
          {others.length > 0 && (
            <label>
              {t('Copy a résumé snapshot', '复用投递版本')}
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
                      confirm(
                        t(
                          'Replace this draft with the selected résumé?',
                          '用选择的简历替换当前内容？',
                        ),
                      ))
                  ) {
                    target.value = entry.resume;
                    target.setCustomValidity('');
                    changed();
                  }
                  e.target.value = '';
                }}
              >
                <option value="">
                  {t('Choose a saved role', '选择已保存的岗位')}
                </option>
                {others.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.role} · {x.company} ·{' '}
                    {new Date(x.created).toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
      <details>
        <summary>
          {t('Domain and job function · Optional', '业务领域与岗位职能 · 选填')}
        </summary>
        <div className="formgrid">
          <label>
            {t('Business domain', '业务领域')}
            <select
              name="domain"
              defaultValue={initial?.domain ?? 'General professional'}
            >
              {Object.keys(domains).map((x) => (
                <option key={x} value={x}>
                  {x === 'General professional'
                    ? t('General professional', '通用')
                    : x}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Job function', '岗位职能')}
            <select name="jobFunction" defaultValue={initial?.jobFunction}>
              <option value="">
                Auto ·{' '}
                {profiles.find((p) => p[1].test(roleTitle))?.[0] ??
                  t(
                    'From job title and confirmed requirements',
                    '按职位及已确认 JD 建议',
                  )}
              </option>
              {profiles.map((p) => (
                <option key={p[0]}>{p[0]}</option>
              ))}
              <option>{general}</option>
            </select>
          </label>
        </div>
      </details>
      {initial && (
        <p className="muted">
          {t(
            'Past interviews keep their original materials. Changed JD lines need confirmation again. Replacing your résumé clears its evidence links.',
            '历史面试保留原始材料。改动的 JD 条目需重新确认，更换简历会清除简历证据关联。',
          )}
        </p>
      )}
      <div className="roleFooter">
        <small>
          {t(
            'Saved in this browser only. Nothing is sent to AI here.',
            '仅保存在当前浏览器，此步骤不会发送给 AI。',
          )}
        </small>
        <button type="button" disabled={busy} onClick={cancel}>
          {t('Cancel', '取消')}
        </button>
        <button className="primary" disabled={busy || !!reading}>
          {busy
            ? t('Saving…', '保存中…')
            : t('Continue to setup', '继续设置面试')}
        </button>
      </div>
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
  edit,
  add,
  t,
  ops,
  selected,
  select,
  start,
}: {
  edit: () => void;
  add: () => void;
  ops: Opportunity[];
  selected: string;
  select: (id: string) => void;
  t: (a: string, b: string) => string;
  start: (config: any, design: boolean) => void;
}) {
  const gateway = useGateway();
  const application = ops.find((o) => o.id === selected) ?? ops[0];
  const [focus, setFocus] = useState('');
  const choices = application.requirements
    .filter(
      (r) =>
        r.kind === 'explicit' &&
        r.quote === r.text &&
        r.quote.trim() &&
        r.quote.length <= 2000 &&
        application.jd.includes(r.quote),
    )
    .sort((a, b) => Number(b.confirmed) - Number(a.confirmed));
  const selectedLine = choices.find((r) => r.id === focus);
  useEffect(() => {
    if (!selectedLine) setFocus('');
  }, [application.jd]);
  return (
    <div className="setupgrid">
      <form
        className="setup"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start(
            {
              focusId: String(f.get('focusId') || '') || undefined,
              mode: String(f.get('mode')),
              round: String(f.get('round')),
              pressure: String(f.get('pressure')),
              language: String(f.get('language')),
              feedbackLanguage: String(f.get('feedbackLanguage')),
              minutes: Number(f.get('minutes')),
            },
            ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)
              ?.value === 'design',
          );
        }}
      >
        <label>
          {t('Role', '目标岗位')}
          <select value={selected} onChange={(e) => select(e.target.value)}>
            {ops.map((o) => (
              <option key={o.id} value={o.id}>
                {o.company} · {o.role}
              </option>
            ))}
          </select>
        </label>
        <div className="editLinks">
          <button type="button" onClick={edit}>
            {t('Edit materials', '编辑材料')}
          </button>
          <button type="button" onClick={add}>
            + {t('New role', '新建岗位')}
          </button>
        </div>
        <label>
          {t('Practice focus', '训练重点')}
          <select
            name="focusId"
            value={selectedLine?.id ?? ''}
            onChange={(e) => setFocus(e.target.value)}
          >
            <option value="">{t('Whole role', '岗位全貌')}</option>
            {choices.map((r) => (
              <option key={r.id} value={r.id}>
                {r.quote}
              </option>
            ))}
          </select>
        </label>
        {selectedLine && (
          <div className="focusCheck" key={focus}>
            <p>{selectedLine.quote}</p>
            {!selectedLine.confirmed && (
              <label className="checklabel">
                <input type="checkbox" required />
                {t(
                  'Confirm this JD requirement for this interview only',
                  '仅为本场面试确认这条岗位要求',
                )}
              </label>
            )}
          </div>
        )}
        <div className="formgrid">
          <label>
            {t('Practice mode', '训练模式')}
            <select name="mode">
              {[
                'Full Simulation',
                'Coaching',
                'Focused Drill',
                'Story Rehearsal',
                'Adaptive Practice',
              ].map((x, n) => (
                <option key={x} value={x}>
                  {t(
                    x,
                    [
                      '正式模拟',
                      '教练辅导',
                      '专项练习',
                      '经历演练',
                      '自适应训练',
                    ][n],
                  )}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Interview round', '面试轮次')}
            <select name="round">
              {[
                'Hiring Manager',
                'Recruiter',
                'Behavioral / Competency',
                'Domain / Technical',
                'Case',
                'Executive',
                'Offer Discussion',
              ].map((x, n) => (
                <option key={x} value={x}>
                  {t(
                    x,
                    [
                      '用人经理',
                      '招聘初筛',
                      '行为与胜任力',
                      '专业与技术',
                      '案例分析',
                      '高管面试',
                      '录用谈判',
                    ][n],
                  )}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Pressure', '压力等级')}
            <select name="pressure">
              <option value="Balanced">{t('Balanced', '适中')}</option>
              <option value="Supportive">{t('Supportive', '支持型')}</option>
              <option value="Challenging">{t('Challenging', '高压')}</option>
            </select>
          </label>
          <label>
            {t('Duration', '面试时长')}
            <select name="minutes">
              {[15, 30, 45, 60].map((x) => (
                <option key={x} value={x}>
                  {x} {t('minutes', '分钟')}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Interview language', '面试语言')}
            <select name="language">
              <option>English</option>
              <option>中文</option>
            </select>
          </label>
          <label>
            {t('Feedback language', '反馈语言')}
            <select name="feedbackLanguage">
              <option>中文</option>
              <option>English</option>
            </select>
          </label>
        </div>
        {!guest && (
          <button
            type="submit"
            className="primary wide"
            disabled={!gateway?.text}
            value="design"
          >
            <FileText size={17} />
            {t('Review materials & design interview', '核对材料并定制面试')}
          </button>
        )}
        <p className="choiceNote">
          {guest
            ? t(
                'Text practice runs locally. Select a JD excerpt above to focus your questions.',
                '本地文字练习不调用 AI。可在上方选择一条 JD 原文作为训练重点。',
              )
            : gateway?.text
              ? t(
                  'Use the full JD and résumé. Nothing is shared until you approve the copy.',
                  '使用完整 JD 和简历，确认授权后才会发送。',
                )
              : gateway === undefined
                ? t('Checking AI access…', '正在检查 AI 权限…')
                : t(
                    'AI design unavailable. See Settings for access details.',
                    'AI 设计暂不可用，请在设置中检查权限。',
                  )}
        </p>
        <button
          className={guest ? 'primary wide' : 'wide'}
          type="submit"
          value="basic"
        >
          <AudioLines size={17} />
          {guest
            ? t('Start text practice', '开始文字练习')
            : t('Practise without an AI plan', '直接练习，不生成 AI 方案')}{' '}
        </button>
      </form>
      <MaterialBrief t={t} op={application} />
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
  useEffect(() => {
    if (guest && elapsedRef.current < interview.minutes * 60) offline();
  }, []);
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
    if (stateRef.current === 'ended') return;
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
      stateRef.current = 'paused';
      setLiveState('paused');
      setCurrent(cur.current);
      setMessage(
        zh
          ? '保存失败，请保持页面打开并重试。'
          : 'Save failed. Keep this tab open and retry End & review.',
      );
    }
  }
  const responses = current.turns.filter(
    (t) => t.speaker === 'candidate',
  ).length;
  const writing = !voice && liveState === 'listening';
  const last = current.turns.at(-1);
  const pending = last?.speaker === 'interviewer' ? last : undefined;
  const excerpt = pending?.text.match(
    /^((?:Role brief|岗位原文) · “.+?”)\n([\s\S]+)$/u,
  );
  const prior = pending ? current.turns.slice(0, -1) : current.turns;
  return (
    <div
      className={
        writing
          ? 'studio writing'
          : voice
            ? 'studio live'
            : liveState === 'paused' && current.prepared
              ? 'studio hasPlan'
              : 'studio'
      }
    >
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
      {liveState === 'paused' && !guest && (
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
        {!writing && (
          <>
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
                  paused: zh ? '准备开始' : 'Ready when you are.',
                  connecting: zh ? '正在连接…' : 'Connecting securely…',
                  opening: zh
                    ? '正在等待首问…'
                    : 'Waiting for the first question…',
                  listening: voice
                    ? answerState === 'waiting'
                      ? zh
                        ? '等待面试官回应，麦克风发送已暂停'
                        : 'Answer sent. Waiting for audio…'
                      : zh
                        ? '正在聆听，请慢慢说。'
                        : 'Listening. Take your time.'
                    : zh
                      ? '请用自己的话回答。'
                      : 'Think it through. Make it yours.',
                  speaking: zh ? '面试官正在说话' : 'Interviewer speaking',
                  reconnecting: zh
                    ? '正在恢复对话…'
                    : 'Restoring your conversation…',
                  error: zh ? '训练中断' : 'Session interrupted.',
                  ended: zh ? '训练结束' : 'Session complete.',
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
                      ? zh
                        ? '麦克风已静音。取消静音即可继续。'
                        : 'Microphone muted. Unmute to speak.'
                      : zh
                        ? '音频直接发送至 Gemini。静音后可输入文字。'
                        : 'Audio streams directly to Gemini. Mute to type a redacted answer.'
                  : liveState === 'paused'
                    ? gateway?.enabled
                      ? current.prepared
                        ? zh
                          ? '语音面试会根据你的回答追问，离线文字模式使用已生成的方案。'
                          : 'Voice adapts to your answers. Offline text uses the saved plan.'
                        : zh
                          ? '当前未生成方案。语音面试使用已确认的 JD 条目，不会发送简历原文。'
                          : 'Without a plan, voice uses confirmed JD excerpts and excludes résumé text.'
                      : zh
                        ? '本地文字练习可用，语音需要登录并启用 AI。'
                        : 'Voice requires owner sign-in and an enabled gateway. Local practice is available.'
                    : 'Local structured prompts · No AI assessment during practice.'}
            </p>
          </>
        )}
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
              {!guest && (
                <button
                  className="primary"
                  disabled={
                    !gateway?.enabled || elapsed >= current.minutes * 60
                  }
                  onClick={() => startVoice()}
                >
                  <Mic size={17} />
                  {!guest && sessionStorage.getItem('resume-v2:' + current.id)
                    ? zh
                      ? '恢复语音面试'
                      : 'Resume live voice'
                    : current.turns.at(-1)?.speaker === 'interviewer'
                      ? zh
                        ? '从上一问继续'
                        : 'Continue from last question'
                      : zh
                        ? '开始语音面试'
                        : 'Start live voice'}
                </button>
              )}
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
                {guest
                  ? zh
                    ? '继续文字练习'
                    : 'Continue text practice'
                  : zh
                    ? '使用离线文字练习'
                    : 'Use offline text'}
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
                  {muted ? (zh ? '取消静音' : 'Unmute') : zh ? '静音' : 'Mute'}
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
                {zh ? '暂停' : 'Pause'}
              </button>
              {voice && liveState === 'speaking' && (
                <button onClick={() => live.current?.interrupt()}>
                  {zh ? '停止播放' : 'Stop playback'}
                </button>
              )}
            </>
          )}
          <button className="danger" onClick={finish}>
            <Square size={15} />
            {zh ? '结束并复盘' : 'End & review'}
          </button>
        </div>
        <div className="actions center">
          {!writing && (
            <label className="checklabel">
              <input
                type="checkbox"
                checked={captions}
                onChange={(e) => setCaptions(e.target.checked)}
              />
              {zh ? '显示文字记录' : 'Show transcript'}
            </label>
          )}
          {(liveState === 'paused' || liveState === 'error') && (
            <button className="textbutton" onClick={close}>
              {zh ? '保存并离开' : 'Save & leave'}
            </button>
          )}
        </div>
      </div>
      {(liveState === 'paused' || liveState === 'error') &&
        (typed || answer) && (
          <p className="coachHint" role="status">
            {zh ? '未提交的草稿已保留。' : 'Unsent draft retained locally. '}
            {answer
              ? zh
                ? '选择文字练习继续。'
                : 'Choose offline text to continue.'
              : zh
                ? '重连后静音即可编辑。'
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
      {writing && (
        <section className="transcript currentPrompt" aria-live="polite">
          <div className="eyebrow">
            {zh ? '文字练习' : 'TEXT PRACTICE'} ·{' '}
            {current.retryOf
              ? zh
                ? '单题重练 · 提交后复盘'
                : 'Single question · Review after submission'
              : zh
                ? '已提交 ' + responses + ' 次作答'
                : responses === 1
                  ? '1 answer submitted'
                  : responses + ' answers submitted'}
          </div>
          <h2>
            {excerpt && <small>{excerpt[1]}</small>}
            {excerpt?.[2] ??
              pending?.text ??
              (zh ? '继续补充刚才的回答。' : 'Continue your previous answer.')}
          </h2>
          {prior.length > 0 && (
            <details key={pending?.id}>
              <summary>{zh ? '查看前文' : 'Previous turns'}</summary>
              {prior.map((t) => (
                <p key={t.id}>
                  <strong>
                    {t.speaker === 'candidate'
                      ? zh
                        ? '你'
                        : 'You'
                      : zh
                        ? '面试官'
                        : 'Interviewer'}
                  </strong>{' '}
                  · {t.text}
                </p>
              ))}
            </details>
          )}
        </section>
      )}
      {!writing && captions && (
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
            {zh ? '你的回答' : 'Your response'}
            <textarea
              onKeyDown={(e) => {
                if (
                  !e.nativeEvent.isComposing &&
                  (e.ctrlKey || e.metaKey) &&
                  e.key === 'Enter'
                ) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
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
          <div className="answerFoot">
            <small>
              {zh
                ? '草稿仅在本机保存 · ⌘ / Ctrl + Enter 提交'
                : 'Local draft · ⌘ / Ctrl + Enter to submit'}
            </small>
            <button disabled={!answer.trim()} className="primary">
              {current.retryOf
                ? zh
                  ? '提交并复盘'
                  : 'Submit & review'
                : zh
                  ? '提交回答并继续'
                  : 'Save response & continue'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
function Report({
  zh,
  sessions,
  interview: i,
  back,
  rehearse,
}: {
  zh: boolean;
  sessions: Interview[];
  interview: Interview;
  back: () => void;
  rehearse: (question?: Turn) => void;
}) {
  const gateway = useGateway();
  const t = (en: string, cn: string) => (zh ? cn : en);
  const ref = i.retryOf;
  const original =
    ref &&
    sessions.find(
      (x) =>
        x.id === ref.sessionId &&
        x.opportunityId === i.opportunityId &&
        x.status === 'ended',
    );
  const index =
    original?.turns.findIndex(
      (q) =>
        q.id === ref?.turnId &&
        q.speaker === 'interviewer' &&
        q.text === i.turns[0]?.text,
    ) ?? -1;
  const previous = index >= 0 ? original?.turns[index + 1] : undefined;
  const latest = i.turns[1];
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
        <button onClick={back}>{t('All sessions', '全部训练')}</button>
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
            {t('Export session', '导出本场')}
          </button>
          <button className="primary" onClick={() => rehearse()}>
            {t('Practice again', '再练一场')}
          </button>
        </div>
      </div>
      <Steps
        t={(a, b) => (document.documentElement.lang.startsWith('zh') ? b : a)}
        step={3}
      />
      <div className="reporthead">
        <span className="eyebrow">{t('SESSION REVIEW', '面试复盘')}</span>
        <h2>{i.snapshot.opportunity.role}</h2>
        <p>
          {i.snapshot.opportunity.company} · {i.mode} · {i.language} ·{' '}
          {i.rubricVersion}
        </p>
        <span className="tag">
          {assessment
            ? 'Evidence-validated AI assessment · review required'
            : guest
              ? t('Local review · No AI scoring', '本地复盘 · 不含 AI 评分')
              : t('AI assessment not run', '尚未进行 AI 评估')}
        </span>
        {!guest &&
          !assessment &&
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
      {previous?.speaker === 'candidate' && latest?.speaker === 'candidate' && (
        <section className="retryCompare">
          <div className="eyebrow">{t('SAME QUESTION', '同题重练')}</div>
          <h3>{i.turns[0].text}</h3>
          <div>
            {[previous, latest].map((a, n) => (
              <article key={n}>
                <strong>
                  {n
                    ? t('This attempt', '本次回答')
                    : t('Previous answer', '上次回答')}
                </strong>
                <p>{a.text}</p>
              </article>
            ))}
          </div>
        </section>
      )}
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
          <h2>{t('Evidence assessment', '证据评估')}</h2>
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
              <summary>
                {t(
                  'Unsent drafts · excluded from assessment',
                  '未提交的草稿 · 不计入评价',
                )}
              </summary>
              {[i.offlineDraft, i.voiceDraft].map(
                (text, n) => text && <p key={n}>{text}</p>,
              )}
            </details>
          )}
          <h2>{t('Evidence timeline', '问答时间线')}</h2>
          {i.turns.length ? (
            i.turns.map((t) => (
              <div className={`turn ${t.speaker}`} id={t.id} key={t.id}>
                <span>
                  {zh
                    ? t.speaker === 'candidate'
                      ? '你'
                      : '面试官'
                    : t.speaker}
                  <small>{new Date(t.at).toLocaleTimeString()}</small>
                </span>
                <div>
                  <p>{t.text}</p>
                  {i.status === 'ended' && t.speaker === 'interviewer' && (
                    <button className="textbutton" onClick={() => rehearse(t)}>
                      {zh ? '重练这一题' : 'Rehearse this question'}
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="muted">
              {t(
                'No transcript captured. Nothing can be assessed.',
                '没有问答记录，无法评估。',
              )}
            </p>
          )}
          <label>
            {t('Reflection & next practice', '复盘笔记与下次练习')}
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
            {saved ? t('Saved', '已保存') : t('Save reflection', '保存笔记')}
          </button>
        </section>
        <aside className="contextpanel">
          <h3>{t('Assessment standard', '评估标准')}</h3>
          <p>{t('Behavior anchors', '行为锚定量表')} · bars-1.0</p>
          {anchors.map(([n, text]) => (
            <div className="anchor" key={n}>
              <strong>{n}</strong>
              <p>
                {zh
                  ? [
                      '只有结论，缺少个人行动和依据。',
                      '有部分细节，个人责任或结果仍不清楚。',
                      '个人行动具体，理由清楚，结果有依据。',
                      '能说明取舍，有可信证据和反思。',
                      '能处理复杂判断、验证备选方案，并用证据说明可迁移的经验。',
                    ][Number(n) - 1]
                  : text}
              </p>
            </div>
          ))}
          <div className="notice">
            {t(
              'Not assessed means the topic was not tested. Insufficient evidence means the answer did not support a score. Scores require a quote, timestamp and role requirement.',
              '未评估表示没有考察该项。证据不足表示已有回答无法支持评分。评分必须关联原话、时间与岗位要求。',
            )}
          </div>
          <h3>{t('Comparison rules', '比较规则')}</h3>
          <p>
            {t(
              'Compare matching competencies, requirements, difficulty and rubric versions only.',
              '仅比较相同能力、职责、难度和量表版本的记录。',
            )}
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

function DocumentImport({
  target,
  zh,
  changed,
  loading,
}: {
  target: string;
  zh: boolean;
  changed: () => void;
  loading: (n: number) => void;
}) {
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState(false);
  return (
    <div className="documentimport">
      <label className="filebutton">
        {zh
          ? target === 'jd'
            ? '导入 JD'
            : '导入简历'
          : target === 'jd'
            ? 'Import JD'
            : 'Import résumé'}
        <input
          type="file"
          disabled={reading}
          accept=".pdf,.docx,.txt"
          onChange={async (e) => {
            const input = e.currentTarget;
            const form = input.closest('form');
            const file = input.files?.[0];
            if (!file) return;
            setReading(true);
            loading(1);
            setMessage(zh ? '正在本地读取…' : 'Extracting locally…');
            try {
              const text = await extractDocument(file);
              const field = form?.elements.namedItem(
                target,
              ) as HTMLTextAreaElement | null;
              if (!field || !text.trim() || text.length > field.maxLength)
                throw new Error(
                  zh
                    ? '请检查文本是否为空或超过 60,000 字符。'
                    : 'Check for empty text or more than 60,000 characters.',
                );
              if (
                field.value &&
                !confirm(zh ? '替换当前内容？' : 'Replace current text?')
              ) {
                setMessage('');
                return;
              }
              field.value = text;
              field.setCustomValidity('');
              changed();
              setMessage(
                zh
                  ? '已在本地导入，请核对并脱敏。'
                  : 'Imported locally. Review before saving.',
              );
            } catch (error) {
              setMessage(
                error instanceof Error ? error.message : 'Import failed.',
              );
            } finally {
              setReading(false);
              loading(-1);
              input.value = '';
            }
          }}
        />
      </label>
      <small role="status">{message}</small>
    </div>
  );
}
