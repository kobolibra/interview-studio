import { journey, sessionLabel, resumeLabel } from './journey';
import {
  ArrowRight,
  AudioLines,
  Check,
  ChevronRight,
  FileText,
  Plus,
  ShieldCheck,
  Mic,
  BookOpen,
  LockKeyhole,
} from 'lucide-react';
import { guest } from './db';
import type { Interview, Opportunity } from './domain';
import { PracticeDesk } from './PracticeDesk';

type Words = (a: string, b: string) => string;
function Wave() {
  return (
    <svg
      className="soundprint"
      aria-hidden="true"
      viewBox="0 0 540 320"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="soundInk">
          <stop stopColor="#73cec1" stopOpacity="0" />
          <stop offset=".35" stopColor="#77d6c0" />
          <stop offset=".72" stopColor="#d5ead2" />
          <stop offset="1" stopColor="#6fbdb4" />
        </linearGradient>
      </defs>
      {Array.from({ length: 45 }, (_, n) => {
        const k = n / 44;
        const d = Array.from({ length: 181 }, (_, j) => {
          const x = j * 3,
            a = Math.exp(-Math.pow((x - 327) / 165, 2));
          const y =
            165 +
            (k - 0.5) * 32 +
            a *
              (Math.sin(x / 45 + k * 3.2) * 73 +
                Math.sin(x / 25 - k * 2) * 43 +
                Math.cos(x / 82 + k * 9) * 16);
          return (j ? 'L' : 'M') + x + ' ' + y.toFixed(1);
        }).join('');
        return (
          <path
            key={n}
            d={d}
            fill="none"
            stroke="url(#soundInk)"
            opacity={0.32 + 0.45 * k}
            strokeWidth=".9"
          />
        );
      })}
    </svg>
  );
}
export function Steps({
  t,
  step,
  fresh = false,
}: {
  t: Words;
  step: number;
  fresh?: boolean;
}) {
  return (
    <ol className="flowSteps">
      {[
        fresh ? t('New role', '新岗位') : t('Materials', '材料'),
        t('Setup', '设置'),
        t('Interview', '模拟面试'),
        t('Review', '复盘'),
      ].map((x, n) => (
        <li
          key={x}
          aria-current={step === n ? 'step' : undefined}
          className={n < step ? 'done' : ''}
        >
          <span>{n < step ? <Check size={13} /> : n + 1}</span>
          {x}
        </li>
      ))}
    </ol>
  );
}
export function Launch({
  ops,
  op,
  sessions,
  select,
  open,
  add,
  start,
  t,
  zh,
}: {
  ops: Opportunity[];
  op?: Opportunity;
  sessions: Interview[];
  select: (id: string, details?: boolean) => void;
  open: (s?: Interview) => void;
  add: () => void;
  start: () => void;
  t: Words;
  zh: boolean;
}) {
  const current = op ? journey(op, sessions) : undefined;
  const pending = current?.pending;
  const recent = sessions
    .filter((s) => s.status === 'ended' && s.turns.length)
    .slice(0, 4);
  return (
    <div className="launch">
      <section className="cover">
        <Wave />
        <div className="coverCopy">
          <div className="coverLabel">
            <AudioLines size={17} /> INTERVIEW STUDIO
          </div>
          <h1>
            {op
              ? t('Your next interview', '下一场面试')
              : t(
                  'Practice for the role you want.',
                  '为目标岗位，准备一场面试。',
                )}
          </h1>
          {op ? (
            <label className="coverRole">
              {t('Selected role', '当前岗位')}
              <select value={op.id} onChange={(e) => select(e.target.value)}>
                {ops.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.company} · {o.role}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>
              {t(
                'Bring a job description and your résumé. Get a tailored interview, follow-up questions and feedback grounded in your answers.',
                '用职位描述和简历定制面试。面试官会根据你的回答追问，复盘时可以逐条核对原话。',
              )}
            </p>
          )}
          <div className="coverActions">
            {pending ? (
              <button className="bright" onClick={() => open(pending)}>
                {t('Resume session', '继续训练')}
                <ArrowRight size={17} />
              </button>
            ) : guest ? (
              <a className="bright" href="/auth/google">
                <LockKeyhole size={16} />
                {t('Sign in for AI interview', '登录开始 AI 面试')}
                <ArrowRight size={17} />
              </a>
            ) : (
              <button className="bright" onClick={start}>
                {t('Prepare interview', '准备面试')}
                <ArrowRight size={17} />
              </button>
            )}
            {guest && !pending && (
              <button onClick={start}>{t('Local practice', '本地练习')}</button>
            )}
            {op && (
              <button onClick={add}>
                <Plus size={16} />
                {t('New role', '新建岗位')}
              </button>
            )}
          </div>
          <small>
            {pending
              ? sessionLabel(pending, t) + ' · ' + resumeLabel(pending, t)
              : guest
                ? t(
                    'Local practice is text only. Guest materials stay separate after sign-in.',
                    '本地练习仅支持文字，访客材料不会转入登录后的工作区。',
                  )
                : t(
                    'Files stay on this device until you approve sharing a copy.',
                    '材料默认保存在本机，分享前可检查和编辑副本。',
                  )}
          </small>
        </div>
      </section>
      {op && current?.latest && !pending && (
        <PracticeDesk zh={zh} op={op} sessions={[current.latest]} open={open} />
      )}
      {!op ? (
        <section className="pathways">
          {[
            [
              FileText,
              t('Add your job description', '填写职位描述'),
              t(
                'Paste the JD and add a résumé. Use a PDF, DOCX or plain text.',
                '粘贴 JD，加入 PDF、DOCX 或纯文本简历。',
              ),
            ],
            [
              AudioLines,
              t('Design your interview', '定制面试'),
              t(
                'Choose a round and language. Check the exact text before Gemini receives it.',
                '设置轮次和语言，发送给 Gemini 前逐项核对材料。',
              ),
            ],
            [
              BookOpen,
              t('Review your answers', '复盘与重练'),
              t(
                'Trace feedback to what you said and rehearse a specific question again.',
                '从反馈回到当时的回答，针对薄弱环节重练。',
              ),
            ],
          ].map(([Icon, title, body], n) => {
            const Mark = Icon as typeof Mic;
            return (
              <article key={n}>
                <div>
                  <Mark size={22} strokeWidth={1.6} />
                  <span>0{n + 1}</span>
                </div>
                <h2>{String(title)}</h2>
                <p>{String(body)}</p>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="launchLists">
          <section>
            <h2>{t('Saved roles', '已保存的岗位')}</h2>
            {ops.slice(0, 5).map((o) => (
              <button key={o.id} onClick={() => select(o.id, true)}>
                <FileText size={18} />
                <span>
                  {o.role}
                  <small>
                    {o.company} ·{' '}
                    {o.resume.trim()
                      ? t('Résumé attached', '已附简历')
                      : t('JD only', '仅 JD')}
                  </small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))}
          </section>
          <section>
            <h2>{t('Recent interviews', '最近面试')}</h2>
            {recent.length ? (
              recent.map((s) => (
                <button key={s.id} onClick={() => open(s)}>
                  <Mic size={17} />
                  <span>
                    {s.snapshot.opportunity.role}
                    <small>
                      {s.round} ·{' '}
                      {new Date(s.created).toLocaleDateString(
                        zh ? 'zh-CN' : 'en-GB',
                      )}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))
            ) : (
              <p>
                {t(
                  'Your first review will appear here after a session.',
                  '完成一次训练后，可在这里查看复盘。',
                )}
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
export function Dossier({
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
  const { plan: latest, pending, latest: recent } = journey(op, sessions);
  const p = latest?.prepared;
  return (
    <section className="dossier">
      <div className="dossierTop">
        <div>
          <div className="eyebrow">
            {t('ROLE DETAILS', '岗位详情')} ·{' '}
            {new Date(op.created).toLocaleDateString()}
          </div>
          <h2>{op.role}</h2>
          <p>
            {op.company} · {op.level}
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
      <div className="facts">
        <div>
          <small>{t('Job description', '职位描述')}</small>
          <strong>
            {op.jd.length.toLocaleString()} {t('characters', '字')}
          </strong>
        </div>
        <div>
          <small>{t('Résumé', '简历')}</small>
          <strong>
            {op.resume.trim()
              ? op.resume.length.toLocaleString() + ' ' + t('characters', '字')
              : t('JD only', '仅 JD')}
          </strong>
        </div>
        <div>
          <small>{t('Latest AI plan', '最近 AI 方案')}</small>
          <strong>
            {p
              ? p.design.stages.length + ' ' + t('stages', '个阶段')
              : t('No saved plan', '暂无方案')}
          </strong>
        </div>
      </div>
      {latest && p ? (
        <div className="briefResult">
          <h3>
            {p.design.jobFunction} · {p.design.industry}
          </h3>
          <p>{p.design.mission}</p>
          <small>
            {t('From the approved copy', '依据授权副本生成')} ·{' '}
            {new Date(latest.created).toLocaleString()}
          </small>
          {latest.id !== recent?.id && (
            <button onClick={() => open(latest)}>
              {latest.status === 'ended'
                ? t('Review plan and evidence', '查看方案与证据')
                : t('Resume interview', '继续面试')}
              <ChevronRight size={15} />
            </button>
          )}
        </div>
      ) : (
        <p className="briefHint">
          {t(
            'AI design uses your approved application text. Confirming individual JD lines is optional for a whole-role interview.',
            'AI 根据你授权的投递材料设计面试。选择岗位全貌时，无需逐条勾选 JD。',
          )}
        </p>
      )}
    </section>
  );
}
export function MaterialBrief({ op, t }: { op: Opportunity; t: Words }) {
  return (
    <aside className="fileBrief">
      <div className="eyebrow">{t('SOURCE MATERIALS', '本场材料')}</div>
      <h2>{op.level}</h2>
      {[
        [t('Job description', '职位描述'), op.jd],
        [t('Résumé', '简历'), op.resume],
      ].map(([title, text]) => (
        <details key={title}>
          <summary>
            {title}
            <small>
              {text.trim()
                ? text.length.toLocaleString() + ' ' + t('characters', '字')
                : t('JD only', '仅 JD')}
            </small>
          </summary>
          <p>
            {text ||
              t(
                'Choose Edit materials to add a résumé.',
                '点击「编辑材料」补充简历。',
              )}
          </p>
        </details>
      ))}
      <div className="briefPrivacy">
        <ShieldCheck size={19} />
        <span>
          {guest
            ? t(
                'Local practice keeps these materials in this browser.',
                '本地练习的材料仅保存在当前浏览器。',
              )
            : t(
                'Review and edit a copy before sharing. Your private notes and other applications stay here.',
                '发送前可核对并编辑副本。私人笔记和其他投递档案不会一同发送。',
              )}
        </span>
      </div>
    </aside>
  );
}
