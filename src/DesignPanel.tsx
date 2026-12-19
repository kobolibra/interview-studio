import { levelLabel } from './journey';
import { settingLabel } from './settingLabel';
import { useState, useRef, useEffect } from 'react';
import type { Interview } from './domain';
import { context, validatePlan, type Prepared } from './blueprint';

export const sharing =
  'Free Gemini may use submissions to improve products. Share this session’s approved JD, résumé, optional letter, interview plan, role, level, settings and ';
export function Sources({ p }: { p: Prepared }) {
  return (
    <details className="designSources">
      <summary>Shared materials · 授权文本</summary>
      {Object.entries(p.documents).map(
        ([k, v]) =>
          v && (
            <div key={k}>
              <strong>{k}</strong>
              <p>{v}</p>
            </div>
          ),
      )}
    </details>
  );
}
export function DesignPanel({
  standalone = false,
  dismiss,
  zh,
  i,
  save,
  enabled,
}: {
  i: Interview;
  save: (p: Prepared | undefined) => void;
  zh: boolean;
  enabled: boolean;
  standalone?: boolean;
  dismiss?: () => void;
}) {
  const o = i.snapshot.opportunity,
    modal = useRef<HTMLDialogElement>(null);
  const [docs, set] = useState({ jd: o.jd, resume: o.resume, letter: '' });
  const [busy, working] = useState(false),
    [error, fail] = useState(''),
    [agree, consent] = useState(false);
  const t = (a: string, b: string) => (zh ? b : a);
  useEffect(() => {
    if (standalone) modal.current?.showModal();
  }, [standalone]);
  const focus =
    o.requirements.find((r) => r.confirmed && r.id === i.focusId)?.quote || '';
  const focused = focus && docs.jd.includes(focus) ? focus : '';
  const missingFocus = !!focus && !focused && i.mode === 'Focused Drill';
  const input = context(i, { ...docs, focus: focused });
  const tooLarge =
    new TextEncoder().encode(JSON.stringify(input)).length > 512000;
  const sensitive = /[\w.+-]+@[\w.-]+\.[a-z]+|\d[\d -]{9,}\d/i.test(
    Object.values(docs).join(' '),
  );
  if (i.prepared)
    return (
      <div className="designStrip approved">
        <strong>
          {t('Personalized interview', '定制面试')} ·{' '}
          {i.prepared.design.stages.length} {t('stages', '个阶段')}
        </strong>
        <div className="readyBrief">
          <h3>
            {i.prepared.design.jobFunction} · {i.prepared.design.industry}
          </h3>
          <p>{i.prepared.design.mission}</p>
          <small>
            {t('Authorized copy', '本场授权副本')} · JD{' '}
            {i.prepared.documents.jd.length} ·{' '}
            {i.prepared.documents.resume.trim()
              ? t('Résumé in plan', '方案已使用简历') +
                ' ' +
                i.prepared.documents.resume.length
              : t('JD-only plan', '仅使用 JD 的方案')}{' '}
            · {i.language} · {i.minutes} min
          </small>
          {i.mode === 'Full Simulation' ? (
            <small>
              {t(
                'Questions and evaluation criteria stay hidden until review.',
                '正式面试结束后才显示问题设计和评价标准。',
              )}
            </small>
          ) : (
            <details>
              <summary>{t('Preview competency focus', '查看考察重点')}</summary>
              {i.prepared.design.stages.map((s, n) => (
                <p key={n}>
                  {s.competency} · {s.hypothesis}
                </p>
              ))}
            </details>
          )}
        </div>
        <Sources p={i.prepared} />
        {!i.turns.length && (
          <button
            onClick={() => {
              if (
                confirm(
                  t(
                    'Remove the local plan and start over?',
                    '移除本场方案并重新准备？',
                  ),
                )
              )
                save(undefined);
            }}
          >
            {t('Reset plan', '重设方案')}
          </button>
        )}
      </div>
    );
  if (i.turns.length) return null;
  return (
    <div className={standalone ? 'onlyDialog' : 'designStrip'}>
      {!standalone && (
        <>
          <div>
            <strong>
              {t('Design from your application', '根据投递材料设计面试')}
            </strong>
            <small>
              {enabled
                ? t(
                    'Review the complete text before sharing.',
                    '发送前可检查和编辑全文。',
                  )
                : t(
                    'Private AI access required. Offline practice uses local rules.',
                    '需要私人 AI 权限。离线练习使用本地规则。',
                  )}
            </small>
          </div>
          <button
            disabled={!enabled}
            onClick={() => modal.current?.showModal()}
          >
            {t('Review materials', '检查材料')}
          </button>
        </>
      )}
      <dialog
        ref={modal}
        className="designDialog"
        aria-labelledby="approval-heading"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else {
            consent(false);
            dismiss?.();
          }
        }}
      >
        <div className="sectionhead">
          <h2 id="approval-heading">{t('Interview materials', '面试材料')}</h2>
          <button
            disabled={busy}
            onClick={() => {
              modal.current?.close();
              consent(false);
              dismiss?.();
            }}
          >
            {t('Close', '关闭')}
          </button>
        </div>
        <p>
          {o.role} · {levelLabel(o.level, t)} · {settingLabel(i.round, t, true)} · {settingLabel(i.mode, t)} · {i.minutes} {t('min', '分钟')} ·{' '}
          {settingLabel(i.pressure, t)} · {i.language}
        </p>
        <p>
          {t(
            'Edit this copy only. Remove client, account, transaction and internal details. No notes, story bank or other applications are included.',
            '仅编辑本次副本。请删除客户、账号、交易和内部资料。不会附带私人笔记、故事库或其他投递材料。',
          )}
        </p>
        {(['jd', 'resume', 'letter'] as const).map((k, n) => (
          <label key={k}>
            {
              [
                t('JD text', '职位全文'),
                t('Résumé text', '简历全文'),
                t('Cover letter (optional)', '求职信（可选）'),
              ][n]
            }{' '}
            · {docs[k].length}
            <textarea
              rows={n === 2 ? 2 : 5}
              disabled={busy}
              value={docs[k]}
              maxLength={n === 2 ? 20000 : 60000}
              onChange={(e) => {
                set({ ...docs, [k]: e.target.value });
                consent(false);
                fail('');
              }}
            />
          </label>
        ))}
        {docs.resume.trim() && !o.resume.trim() && (
          <p className="notice">
            {t(
              'This role has no saved résumé. Once the plan is generated, this approved résumé will be available for this role on this device.',
              '此岗位还没有简历。方案生成成功后，你在这里补充的授权简历可在本机同一岗位中复用。',
            )}
          </p>
        )}
        {docs.resume !== o.resume && o.resume.trim() && (
          <p className="notice">
            {t(
              'This copy applies only to this interview. Your original résumé stays unchanged.',
              '修改只用于这场面试，岗位原简历保持不变。',
            )}
          </p>
        )}
        {focused && (
          <p>
            {t('Focus', '重点')} · {focused}
          </p>
        )}
        {focus && !focused && (
          <p role="alert">
            {t(
              missingFocus
                ? 'Selected excerpt changed. Restore it or return to setup to choose another topic.'
                : 'Selected focus was removed. It will not be sent.',
              missingFocus
                ? '专项原文已变更，请恢复该段或返回设置重新选择训练重点。'
                : '已删除的重点原文不会发送。',
            )}
          </p>
        )}
        {sensitive && (
          <p role="alert">
            {t(
              'Possible contact or account details. Check before continuing.',
              '可能包含联系方式或账号，请核对。',
            )}
          </p>
        )}
        {!docs.resume.trim() && (
          <p>
            {t(
              'JD only. No résumé evidence will be available.',
              '仅使用 JD，无法核实简历证据。',
            )}
          </p>
        )}
        {tooLarge && (
          <p role="alert">Request exceeds 512 KB. No text was truncated.</p>
        )}
        <label className="designConsent">
          <input
            type="checkbox"
            checked={agree}
            disabled={busy}
            onChange={(e) => consent(e.target.checked)}
          />
          {t(
            'I authorize sharing the text above and session settings with Gemini for this design. Free Gemini may use submissions to improve products. The copy and plan are saved locally and included in exports.',
            '我同意将以上文本和面试设置发送给 Gemini 设计本场面试。免费服务可能使用提交内容改进产品。副本及方案将本地保存并包含在导出文件中。',
          )}
        </label>
        {error && <p role="alert">{error}</p>}
        <button
          className="primary wide"
          disabled={
            busy || missingFocus || !agree || !docs.jd.trim() || tooLarge
          }
          onClick={async () => {
            working(true);
            fail('');
            try {
              const r = await fetch('/api/design', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(input),
                signal: AbortSignal.timeout(60000),
              });
              if (r.status === 429) {
                fail(
                  t(
                    'Quota reached. Stopped without retry. Your edits are still here.',
                    '额度受限，已停止，未自动重试。编辑内容仍保留。',
                  ),
                );
                return;
              }
              if (!r.ok) throw Error();
              const p = validatePlan({
                version: 'design-1',
                documents: input.documents,
                design: await r.json(),
              });
              modal.current?.close();
              save(p);
            } catch {
              fail(
                t(
                  'Plan unavailable or citations did not match. No plan was applied.',
                  '生成失败或引用未通过核验，未应用方案。',
                ),
              );
            } finally {
              working(false);
              consent(false);
            }
          }}
        >
          {busy
            ? t('Designing…', '设计中…')
            : t('Generate interview', '生成面试方案')}
        </button>
      </dialog>
    </div>
  );
}
export function DesignReport({
  p,
  practice,
}: {
  p: Prepared;
  practice: (text: string) => void;
}) {
  const d = p.design;
  return (
    <section className="designReport">
      <small>INTERVIEW DESIGN · 面试设计</small>
      <h2>
        {d.jobFunction} · {d.industry}
      </h2>
      <p>{d.mission}</p>
      <p>{d.trajectory}</p>
      <small>AI hypotheses · 待核实推断，非面试评分</small>
      {d.stages.map((s, n) => (
        <details key={n}>
          <summary>
            {n + 1}　{s.competency} · {s.match}
          </summary>
          <p>JD · “{s.jdQuote}”</p>
          <p>CV · {s.cvQuote || 'No cited evidence / 暂无引用'}</p>
          <p>{s.hypothesis}</p>
          <strong>{s.question}</strong>
          <p>{s.standard}</p>
          <button onClick={() => practice(s.question)}>
            Rehearse this question · 重练此题
          </button>
        </details>
      ))}
      <Sources p={p} />
    </section>
  );
}
