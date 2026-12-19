import { settingLabel } from './settingLabel';
import { AssessmentReview } from './AssessmentReview';
import { guestOpening, guestNext } from './localInterview';
import { RoleWorkspace } from './RoleWorkspace';
import { focusOptions, roleMap } from './roleMap';
import { StudioEntry } from './StudioEntry';
import {
  currentSession,
  journey,
  roleMaterials,
} from './journey';
import { DesignPanel, DesignReport, sharing } from './DesignPanel';
import { Launch, MaterialBrief, Steps } from './Launch';
import { ResponseNotes } from './PracticeDesk';
import { profile, general, evidenceTopic } from './profiles';
import { VoiceReport } from './VoiceReport';
import { ReviewGuide } from './ReviewGuide';
import { adaptiveTarget, nextQuestion, reviewSignals } from './director';
import { History } from './History';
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
  changeStory,
  BackupConflict,
  guest,
  db,
  exportData,
  importData,
  deleteData,
} from './db';
import {
  uid,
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
import { assessmentFailure, verifyAssessment, type Assessment } from './assessment';
import './style.css';
import './launch.css';
import './refine.css';
const nav = [
  ['Overview', LayoutDashboard],
  ['Opportunities', BriefcaseBusiness],
  ['Studio', AudioLines],
  ['Performance', ChartNoAxesCombined],
  ['Knowledge', Library],
] as const;
function App() {
  const leaveReady = useRef(false);
  const [editor, setEditor] = useState<Opportunity | 'new' | null>(null),
    dirty = useRef(false),
    [initialFocus, setInitialFocus] = useState(''),
    [planning, setPlanning] = useState<Interview | null>(null),
    [page, setPage] = useState('Overview'),
    [rawOps, setOps] = useState<Opportunity[]>([]),
    [stories, setStories] = useState<Story[]>([]),
    [sessions, setSessions] = useState<Interview[]>([]),
    [selected, setSelected] = useState<string>(''),
    [modal, setModal] = useState<'story' | Story | null>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [locale, setLocale] = useState(
      localStorage.getItem('ui-language') || 'English',
    ),
    [filter, setFilter] = useState(''),
    [historyRole, setHistoryRole] = useState(''),
    [historyType, setHistoryType] = useState('all'),
    [historyReturn, setHistoryReturn] = useState(''),
    [active, setActive] = useState<Interview | null>(null),
    [report, setReport] = useState<Interview | null>(null);
  const zh = locale === '中文';
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
  }, [zh]);
  useEffect(() => {
    if (page === 'Performance' && !report && document.activeElement?.matches('.pastSession')) {
      document.activeElement.scrollIntoView({block: 'center'});
      return;
    }
    window.scrollTo(0, 0);
  }, [page, editor, rawOps.length, active?.id, report?.id]);
  const t = (en: string, cn: string) => (zh ? cn : en);
  const refresh = async () => {
    const [roles, stories, history] = await db.transaction(
      'r',
      db.opportunities,
      db.stories,
      db.sessions,
      () =>
        Promise.all([
          db.opportunities.orderBy('created').reverse().toArray(),
          db.stories.orderBy('updated').reverse().toArray(),
          db.sessions.orderBy('created').reverse().toArray(),
        ]),
    );
    setOps(roles);
    setStories(stories);
    setSessions(history);
    setHistoryRole(id => history.some(s => s.opportunityId === id) ? id : '');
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
  const ops = React.useMemo(
    () => rawOps.map((o) => roleMaterials(o, sessions)),
    [rawOps, sessions],
  );
  const tabs = useRef<HTMLDivElement>(null);
  const pending = currentSession(ops, sessions);
  const op =
    ops.find((o) => o.id === selected) ??
    ops.find((o) => o.id === pending?.opportunityId) ??
    ops[0];
  React.useLayoutEffect(() => {
    const strip = tabs.current;
    const current = strip?.querySelector<HTMLElement>('.selected');
    if (!strip || !current) return;
    const box = strip.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    if (item.left < box.left || item.right > box.right)
      strip.scrollLeft += item.left - box.left - Math.max(0, (box.width - item.width) / 2);
  }, [page, op?.id, ops.length]);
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
    // Limit a new session to eligible sources without rewriting saved roles or past sessions.
    const eligible = new Set(roleMap(op, zh)
      .filter(group => group.section !== 'other')
      .flatMap(group => group.lines.map(line => line.id)));
    const source = {
      ...op,
      requirements: op.requirements.map((r) => {
        if (!eligible.has(r.id))
          return { ...r, confirmed: false, storyId: undefined, cvLine: undefined };
        return r.id === config.focusId ? { ...r, confirmed: true } : r;
      }),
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
    if (!role) setInitialFocus('');
    setEditor(role ?? 'new');
    setNotice('');
  };
  const go = (p: string) => {
    if (active && !leaveReady.current) {
      setNotice(
        t('Pause your current interview before leaving.', '请先暂停当前面试。'),
      );
      return;
    }
    if (page === 'Studio' && p === 'Studio' && !active) return;
    if (!discard()) return;
    dirty.current = false;
    setActive(null);
    setPlanning(null);
    setInitialFocus('');
    setEditor(p === 'Studio' && !op ? 'new' : null);
    if (p === 'Studio') origin.current = 'Overview';
    if (p !== 'Performance') {
      setHistoryRole('');
      setHistoryType('all');
      setHistoryReturn('');
    }
    setPage(p);
    setReport(null);
    setNotice('');
  };
  const setupRole = (o: Opportunity, focusId = '') => {
    if (!discard()) return;
    dirty.current = false;
    setInitialFocus(focusId);
    setSelected(o.id);
    setPage('Studio');
    setEditor(null);
    setNotice('');
  };
  const openSession = (s?: Interview) => {
    if (!s) {
      go('Studio');
      return;
    }
    if (!discard()) return;
    dirty.current = false;
    setEditor(null);
    setNotice('');
    setSelected(s.opportunityId);
    setPage(s.status === 'ended' ? 'Performance' : 'Studio');
    setReport(s.status === 'ended' ? s : null);
    setActive(s.status === 'ended' ? null : s);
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
              stories={stories}
              practice={(id) => op && setupRole(op,id)}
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
              start={() => (op ? setupRole(op) : go('Studio'))}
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
                  <div className="tabs" ref={tabs}>
                    {ops.map((o) => (
                      <button
                        aria-pressed={op?.id === o.id}
                        className={op?.id === o.id ? 'selected' : ''}
                        onClick={() => setSelected(o.id)}
                        key={o.id}
                      >
                        {o.company} · {o.role}
                      </button>
                    ))}
                  </div>
                  {op && (
                    <RoleWorkspace
                      key={op.id}
                      op={op}
                      sessions={sessions}
                      stories={stories}
                      zh={zh}
                      addStory={() => setModal('story')}
                      edit={() => beginRole(op)}
                      open={openSession}
                      start={(id) => setupRole(op, id)}
                      save={async (o) => {
                        await saveOp(o);
                      }}
                      remove={async () => {
                        await db.opportunities.delete(op.id);
                        await refresh();
                      }}
                    />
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
                        : ops.length
                          ? t('Interview Studio', '训练室')
                          : t('Prepare your interview', '准备面试')
                      : t('Interview setup', '面试设置')
                }
                description={
                  active
                    ? t(
                        'Your session is saved on this device.',
                        '本场训练保存在当前设备。',
                      )
                    : editor === 'new' && ops.length
                      ? t(
                          'Create a separate role. Your saved roles and interviews will stay unchanged.',
                          '新建独立岗位，已保存的岗位和训练保持不变。',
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
              {op && !editing && !active && !planning && (
                <StudioEntry
                  selected={op}
                  add={() => beginRole()}
                  roles={ops}
                  sessions={sessions}
                  pending={journey(op, sessions).pending}
                  t={t}
                  open={openSession}
                  setup={setupRole}
                />
              )}
              <Steps
                fresh={editor === 'new' && !!ops.length}
                step={active ? 2 : editing ? 0 : 1}
                t={t}
              />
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
                  leaveReady={leaveReady}
                  interview={active}
                  update={updateInterview}
                  close={() => {
                    setActive(null);
                    setEditor(null);
                    setInitialFocus('');
                    origin.current = 'Overview';
                    setNotice('');
                    void refresh();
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
                      key={editor === 'new' ? 'new' : editor?.id}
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
                  {op && editor !== 'new' && (
                    <div hidden={editing}>
                      <Setup
                        key={op.id}
                        edit={() => beginRole(op)}
                        t={t}
                        initialFocus={initialFocus}
                        application={op}
                        start={start}
                      />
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
                <History sessions={sessions} zh={zh}
                  role={historyRole} setRole={setHistoryRole}
                  filter={historyType} setFilter={setHistoryType}
                  returnId={historyReturn}
                  open={s => {
                    setHistoryReturn(s.id);
                    openSession(s);
                  }}
                />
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
                      aria-label={t('Search stories','搜索经历')}
                      placeholder={t('Search your story bank', '搜索经历库')}
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    />
                  </div>
                  <span className="tag">
                    {zh ? '已确认' : 'Confirmed'} · {stories.filter(s => s.confirmed).length} / {stories.length}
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
                          {s.confirmed ? t('Confirmed','已确认') : t('Needs confirmation','待确认')} · v
                          {s.version}
                        </span>
                      </div>
                      {s.confirmed && (
                        <div className="linkedRoles">
                          {ops.filter(o => o.requirements.some(r => r.storyId === s.id && r.confirmed))
                            .map(o => <button key={o.id} onClick={() => {
                              setSelected(o.id);
                              go('Opportunities');
                            }}>{o.company} · {o.role} <ChevronRight size={15}/></button>)}
                        </div>
                      )}
                      {(
                        [
                          'situation',
                          'task',
                          'action',
                          'result',
                          'reflection',
                        ] as const
                      ).filter(k => s[k].trim()).map((k) => (
                        <div className="storypart" key={k}>
                          <span>{storyLabel(k,zh)}</span>
                          <p>{s[k]}</p>
                        </div>
                      ))}
                      <div className="sectionhead">
                        <small>{t('Source','来源')} · {s.source}</small>
                        <div className="actions storyActions">
                          <button onClick={() => setModal(s)}>{t('Edit story','编辑经历')}</button>
                          {!s.confirmed && (
                            <button
                              onClick={async () => {
                                try {
                                  await changeStory(s, {
                                    ...s,
                                    confirmed: true,
                                    version: s.version + 1,
                                    updated: Date.now(),
                                  });
                                  await refresh();
                                } catch {
                                  setError(t('Could not confirm the story. Refresh and try again.', '确认失败，请刷新后重试。'));
                                }
                              }}
                            >
                              <Check size={15} />
                              {t('Confirm my experience','确认这段经历')}
                            </button>
                          )}
                          <button
                            className="iconbutton"
                            aria-label={t('Delete story','删除经历')}
                            onClick={async () => {
                              if (
                                confirm(
                                  t('Delete this story and its current role links? Session snapshots remain.', '删除这段经历和当前岗位关联？历史训练快照会保留。'),
                                )
                              ) {
                                try {
                                  await changeStory(s);
                                  await refresh();
                                } catch {
                                  setError(t('Could not delete the story. Refresh and try again.', '删除失败，请刷新后重试。'));
                                }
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
                <p className="storageScope">{guest ? t('Guest workspace','访客工作区') : t('Private workspace','个人工作区')} · {zh ? ops.length+' 个岗位' : ops.length+(ops.length===1?' role':' roles')} ·{' '}
                  {zh ? stories.length+' 段经历' : stories.length+(stories.length===1?' story':' stories')} ·{' '}
                  {zh ? sessions.length+' 场训练' : sessions.length+(sessions.length===1?' session':' sessions')}
                </p>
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
                        setNotice(t('Local data deleted.', '本机数据已删除。'));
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
          Next Journey <span>Interview Studio</span>
        </footer>
      </div>
      {modal && (
        <Modal
          title={modal === 'story' ? t('Capture an experience', '记录真实经历') : t('Edit story','编辑经历')}
          closeLabel={t('Close dialog','关闭对话框')}
          changed={() => { dirty.current = true; }}
          close={() => {
            if (!discard()) return;
            dirty.current = false;
            setModal(null);
          }}
        >
          <StoryForm
            zh={zh}
            initial={modal === 'story' ? undefined : modal}
            save={async (s) => {
              if (modal === 'story') await db.stories.add(s);
              else await changeStory(modal, s);
              await refresh();
              dirty.current = false;
              setFilter('');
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
  changed,
  closeLabel,
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  closeLabel: string;
  changed: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="story-dialog-title" onChange={changed}
      onCancel={e => { e.preventDefault(); close(); }}>
      <div className="sectionhead">
        <h2 id="story-dialog-title">{title}</h2>
        <button
          className="iconbutton"
          aria-label={closeLabel}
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
  const [busy, setBusy] = useState(false),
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
            resumeCleared: resume.trim()
              ? undefined
              : initial?.resume.trim()
                ? Date.now()
                : initial?.resumeCleared,
            jobFunction: initial?.jobFunction,
            domain: initial?.domain ?? 'General professional',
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
            autoFocus={!prior.length}
          />
        </label>
        <label>
          {t('Role', '岗位')}
          <input
            name="role"
            defaultValue={initial?.role}
            required
            maxLength={200}
            placeholder={t('Job title', '职位名称')}
          />
        </label>
        <label>
          {t('Seniority', '职级')}
          <select name="level" defaultValue={initial?.level}>
            <option value="Unspecified">
              {t('Use job description', '以 JD 为准')}
            </option>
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
            <details className="reuseCV">
              <summary>{t('Reuse a saved résumé', '复用已保存的简历')}</summary>
              <label>
                {t('Copy résumé from', '简历来源')}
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
                  <option value="">{t('Choose a résumé…', '选择简历…')}</option>
                  {others.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.role} · {x.company} ·{' '}
                      {new Date(x.created).toLocaleString()}
                    </option>
                  ))}
                </select>
              </label>
            </details>
          )}
        </div>
      </div>
      {initial && (
        <p className="muted">
          {t(
            'Past interviews keep their original materials. Edited JD excerpts are regrouped automatically. Replacing your résumé clears its evidence links.',
            '历史面试保留原始材料。改动的 JD 条目会自动重新归类，更换简历会清除简历证据关联。',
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
function storyLabel(k: string, zh: boolean) {
  const labels: Record<string,string> = {situation:'情境',task:'任务',action:'我的行动',result:'结果',reflection:'反思'};
  return zh ? labels[k] : k.toUpperCase();
}
function StoryForm({ save, zh, initial }: { save: (s: Story) => Promise<void>; zh:boolean; initial?:Story }) {
  const t = (en:string,cn:string) => zh ? cn : en;
  const [failed,setFailed] = useState(false);
  const [busy,setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (busy) return;
        setBusy(true);
        try {
          await save({
          id: initial?.id ?? uid(),
          title: String(f.get('title')),
          situation: String(f.get('situation')),
          task: String(f.get('task')),
          action: String(f.get('action')),
          result: String(f.get('result')),
          reflection: String(f.get('reflection')),
          source: String(f.get('source')),
          confirmed: f.get('confirmed') === 'on',
          version: (initial?.version ?? 0) + 1,
          updated: Date.now(),
          });
        } catch { setFailed(true); setBusy(false); }
      }}
    >
      {initial && <p className="mapNote">{t('Confirm again to keep current role links. Saving as a draft removes them. Past interviews stay unchanged.', '重新确认可保留当前岗位关联。保存为待确认时会解除关联，历史面试不变。')}</p>}
      {failed && <p role="alert">{t('Could not save. Check for changes in another tab or unavailable storage.', '保存失败，请检查其他标签页是否有改动或本机存储是否可用。')}</p>}
      <label>
        {t('Story title','经历标题')}
        <input name="title" defaultValue={initial?.title} required autoFocus maxLength={200} />
      </label>
      {(['situation', 'task', 'action', 'result', 'reflection'] as const).map((k) => (
        <label key={k}>
          {storyLabel(k,zh)}
          <textarea
            name={k} defaultValue={initial?.[k]}
            rows={2}
            maxLength={10000}
            required={k === 'action'}
          />
        </label>
      ))}
      <label>
        {t('Source / provenance','经历来源')}
        <input
          name="source" defaultValue={initial?.source}
          required
          placeholder={t('Personal recollection, project record, review…','个人回忆、项目记录、工作复盘…')}
        />
      </label>
      <label className="checklabel">
        <input type="checkbox" name="confirmed" />{t('I confirm this describes my actual experience.', '我确认这是我的真实经历。')}
      </label>
      <button className="primary" disabled={busy}>{t('Save story','保存经历')}</button>
    </form>
  );
}
function Setup({
  initialFocus,
  edit,
  t,
  application,
  start,
}: {
  edit: () => void;
  initialFocus: string;
  application: Opportunity;
  t: (a: string, b: string) => string;
  start: (config: any, design: boolean) => void;
}) {
  const gateway = useGateway();

  const [focus, setFocus] = useState(initialFocus);
  const [mode, setMode] = useState(initialFocus ? 'Focused Drill' : 'Full Simulation');
  const zh = t('en', 'zh') === 'zh';
  const [pressure, setPressure] = useState('Balanced');
  const [feedback, setFeedback] = useState(zh ? '中文' : 'English');
  const groups = React.useMemo(
    () => roleMap(application, zh),
    [application, zh],
  );
  const choices = focusOptions(application, zh, groups);
  const explicit = application.requirements.find(
    (r) => r.id === focus && groups.some((g) => g.section !== 'other' && g.lines.includes(r)),
  );
  if (explicit && !choices.includes(explicit)) choices.push(explicit);
  const selectedLine = choices.find((r) => r.id === focus);
  useEffect(() => {
    if (!selectedLine) {
      setFocus('');
      if (mode === 'Focused Drill') setMode('Full Simulation');
    }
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
        <div className="setupRole">
          <div>
            <small>{application.company}</small>
            <h2>{application.role}</h2>
          </div>
          <button type="button" onClick={edit}>
            {t('Edit materials', '编辑材料')}
          </button>
        </div>
        <label>
          {t('Practice focus', '训练重点')}
          <select
            name="focusId"
            value={selectedLine?.id ?? ''}
            onChange={(e) => {
              setFocus(e.target.value);
              if (!e.target.value && mode === 'Focused Drill') setMode('Full Simulation');
            }}
          >
            <option value="">{t('Whole role', '岗位全貌')}</option>
            {choices.map((r) => (
              <option key={r.id} value={r.id}>
                {groups.find((g) => g.primary === r)?.title ?? r.quote}
              </option>
            ))}
          </select>
        </label>
        {selectedLine && (
          <div className="focusCheck" key={focus}>
            <p>{selectedLine.quote}</p>
          </div>
        )}
        <div className="formgrid">
          <label>
            {t('Practice mode', '训练模式')}
            <select
              name="mode"
              value={mode} onChange={e=>setMode(e.target.value)}
            >
              {[
                'Full Simulation',
                'Coaching',
                'Focused Drill',
                'Story Rehearsal',
                'Adaptive Practice',
              ].map((x) => (
                <option key={x} value={x} disabled={x === 'Focused Drill' && !selectedLine}>
                  {settingLabel(x, t)}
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
              ].map((x) => (
                <option key={x} value={x}>
                  {settingLabel(x, t, true)}
                </option>
              ))}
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
            <select name="language" defaultValue={zh ? '中文' : 'English'}>
              <option>English</option>
              <option>中文</option>
            </select>
          </label>
        </div>
        <p className="modeHint" role="status">
          {mode === 'Coaching' ? t('Request a cue while you practise. Try answering first.', '练习时可主动查看提示，建议先尝试独立作答。')
            : mode === 'Story Rehearsal' ? t('Prepare one example. Separate your decisions from the team’s work.', '准备一个案例，分清个人决策和团队成果。')
            : mode === 'Adaptive Practice' ? t('Revisit gaps from comparable practice when available.', '有可比训练时，回到之前没有讲清的细节。')
            : mode === 'Focused Drill' ? selectedLine ? t('Stay with the selected topic and its follow-ups.', '围绕选中的主题作答并接受追问。') :
              t('Select a practice focus above to target a specific JD excerpt.', '在上方选择训练重点，可指定具体的岗位原文。')
            : t('Answer without coaching cues. Review your decisions afterwards.', '先独立作答，结束后回看自己的决策依据。')}
        </p>
        <details className="setupMore">
          <summary>
            {t('Pressure & feedback language', '压力等级与反馈语言')} · {zh
              ? ({ Balanced: '适中', Supportive: '支持型', Challenging: '高压' }[pressure])
              : pressure} · {feedback}
          </summary>
          <div className="formgrid">
            <label>
              {t('Pressure', '压力等级')}
              <select name="pressure" value={pressure} onChange={e => setPressure(e.target.value)}>
                <option value="Balanced">{t('Balanced', '适中')}</option>
                <option value="Supportive">{t('Supportive', '支持型')}</option>
                <option value="Challenging">{t('Challenging', '高压')}</option>
              </select>
            </label>
            <label>
              {t('Feedback language', '反馈语言')}
              <select name="feedbackLanguage" value={feedback} onChange={e => setFeedback(e.target.value)}>
                <option>中文</option>
                <option>English</option>
              </select>
            </label>
          </div>
        </details>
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
                'Local text practice uses JD topics and rule-based follow-ups. Your résumé is stored only.',
                '本地文字练习按 JD 主题和规则追问。简历仅保存，不做 AI 分析。',
              )
            : gateway?.text
              ? t(
                  'Review and edit the copy first. Only the approved copy goes to AI for planning.',
                  '先核对并编辑副本，仅将授权副本发给 AI 制定方案。',
                )
              : gateway === undefined
                ? t('Checking AI access…', '正在检查 AI 权限…')
                : t(
                    'AI design unavailable. See Settings for access details.',
                    'AI 设计暂不可用，请在设置中检查权限。',
                  )}
        </p>
        {!guest && (
          <p className="choiceNote">{t(
            'Without a plan, start locally with rule-based text. Voice and assessment require separate approval. Assessment needs a selected or confirmed topic.',
            '无方案时可在本机按规则进行文字练习。语音和评估需分别授权，评估需要选定或已确认的主题。',
          )}</p>
        )}
        <button
          className={guest || !gateway?.text ? 'primary wide' : 'wide'}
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
  leaveReady,
  zh,
  interview,
  update,
  close,
  review,
}: {
  leaveReady: React.MutableRefObject<boolean>;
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
  useEffect(() => {
    leaveReady.current = liveState === 'paused' || liveState === 'error';
    return () => {
      leaveReady.current = false;
    };
  }, [liveState, leaveReady]);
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
        text: guest ? guestOpening(cur.current) : starterQuestion(cur.current),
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
          {current.snapshot.opportunity.company} / {settingLabel(current.round, (en, cn) => zh ? cn : en, true)}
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
                ? (zh ? '实时语音' : 'LIVE VOICE')
                : liveState === 'paused'
                  ? (zh ? '训练已就绪' : 'SESSION READY')
                  : (zh ? '离线文字练习' : 'OFFLINE TEXT REHEARSAL')}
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
                          ? '当前未生成方案。语音面试只使用已选 JD 条目，不会发送简历原文。'
                          : 'Basic voice uses only selected JD excerpts and excludes résumé text.'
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
                {t.speaker === 'candidate' ? (zh ? '你' : 'YOU') : (zh ? '面试官' : 'INTERVIEWER')}
                <small>{new Date(t.at).toLocaleTimeString(zh ? 'zh-CN' : 'en-GB')}</small>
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
            const question = guest
              ? guestNext(cur.current, answer)
              : nextQuestion(cur.current, answer);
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
        zh
          ? '免费 Gemini 可能使用提交内容改进产品。请先确认已脱敏。是否发送完整问答、岗位、职级、训练设置及' +
            (i.prepared ? '本场授权的 JD、简历、可选求职信和方案' : '业务领域及已确认的 JD 片段') + '用于评估？'
          : (i.prepared ? sharing : consentText) +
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
        throw Error('HTTP ' + r.status + ' · ' + t('Invalid assessment response. No score saved.', '评估响应无效，未保存评分。'));
      }
      if (r.status === 429) throw Error(t('Quota reached. No automatic retry.', '额度受限，未自动重试。'));
      if (r.status === 502) throw Error('HTTP 502 · ' + assessmentFailure(d?.stage, zh) +
        t(' Your answers are saved. Retry manually or review the transcript.', '原答已保存。可手动重试或直接查看问答。'));
      if (!r.ok) throw Error('HTTP ' + r.status + ' · ' + t('Assessment unavailable. Your answers are saved. You can retry or review the transcript.', '评估不可用，原答已保存。可手动重试或直接查看问答。'));
      let verified: Assessment;
      try {
        verified = verifyAssessment(d, i);
      } catch {
        throw Error(t('Response or citations could not be verified. No score saved.', '无法验证返回内容或引文，未保存评分。'));
      }
      if (!await db.sessions.update(i.id, { assessment: verified }))
        throw Error(t('Session missing. No score saved.', '训练已不存在，未保存评分。'));
      i.assessment = verified;
      setAssessment(verified);
    } catch (e) {
      setAssessmentError(
        e instanceof TypeError || (e instanceof Error && e.name === 'TimeoutError')
          ? t('Request interrupted. Retry manually or review the transcript.', '请求中断，可手动重试或直接查看问答。')
          : e instanceof Error ? e.message : t('Assessment unavailable', '评估不可用'),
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
          {i.snapshot.opportunity.company} · {settingLabel(i.mode, t)} · {i.language} ·{' '}
          {i.rubricVersion}
        </p>
        <span className="tag">
          {assessment
            ? t('AI assessment · Quotes checked · Manual review required', 'AI 评估 · 引文已核对 · 仍需人工复核')
            : guest
              ? t('Local review · No AI scoring', '本地复盘 · 不含 AI 评分')
              : t('AI assessment not run', '尚未进行 AI 评估')}
        </span>
        {!guest &&
          !assessment &&
          i.status === 'ended' &&
          i.turns.some((t) => t.speaker === 'candidate') && (
            <button
              className="requestReview"
              disabled={
                busy ||
                !gateway?.text ||
                (!i.prepared &&
                  !i.snapshot.opportunity.requirements.some((r) => r.confirmed))
              }
              onClick={assess}
            >
              {busy
                ? t('Analyzing…', '分析中…')
                : !gateway?.text
                  ? t('Review locked · Settings', '评估不可用 · 查看设置')
                  : !i.prepared &&
                      !i.snapshot.opportunity.requirements.some(
                        (r) => r.confirmed,
                      )
                    ? t('Assessment needs an AI plan or a selected topic', '评估需 AI 方案或选定主题')
                    : t('Request evidence assessment', '申请证据评估')}
            </button>
          )}
        {i.turns.length > 0 && (
          <p><a href="#review-timeline">{t('Go to answers & question practice', '查看原答与逐题重练')}</a></p>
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
        <AssessmentReview assessment={assessment} session={i} zh={zh} rehearse={rehearse} />
      )}
      <div className="detailgrid">
        <section>
          {i.status === 'ended' && !i.prepared && (
            <ResponseNotes i={i} retry={rehearse} />
          )}
          {i.status === 'ended' && !assessment && (
            <ReviewGuide i={i} retry={rehearse} />
          )}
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
          <h2 id="review-timeline" tabIndex={-1}>{t('Evidence timeline', '问答时间线')}</h2>
          {i.turns.length ? (
            i.turns.map((t) => (
              <div className={`turn ${t.speaker}`} id={t.id} tabIndex={-1} key={t.id}>
                <span>
                  {zh
                    ? t.speaker === 'candidate'
                      ? '你'
                      : '面试官'
                    : t.speaker}
                  <small>{new Date(t.at).toLocaleTimeString(zh ? 'zh-CN' : 'en-GB')}</small>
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
          <details>
            <summary>{t('Assessment standard', '评估标准')}</summary>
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
          </details>{' '}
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
