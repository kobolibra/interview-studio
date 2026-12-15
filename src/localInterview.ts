import type { Interview } from './domain';
import { roleMap } from './roleMap';
import { opening, nextQuestion, focusCase } from './director';

// Guest-only local prompts. Never persist an automatic selection as a sharing permission.
export function localSequence(i: Interview) {
  if (
    i.focusId ||
    i.prepared ||
    i.retryOf ||
    !['Hiring Manager', 'Domain / Technical', 'Case'].includes(i.round) ||
    !['Full Simulation', 'Coaching'].includes(i.mode)
  )
    return [];
  const zh = i.language === '中文';
  const groups = roleMap(i.snapshot.opportunity, zh).filter(
    (g) => g.section === 'work',
  );
  const patterns = zh
    ? [
        '你会用哪些证据判断这项工作达到了预期？',
        '如果两个相关方的目标冲突，你会如何确定优先级？',
        '你会如何识别这项工作中最容易被忽略的风险？',
        '请举一个相近的例子，说明你本人做出了什么决定。如果没有，可以说明你会怎么做。',
        '遇到资源不足时，你会保留哪一步，为什么？',
        '如果执行结果偏离预期，你会依据什么调整方案？',
      ]
    : [
        'What evidence would show that this work met its objective?',
        'How would you prioritise conflicting stakeholder needs here?',
        'Which risk is easiest to miss in this work and how would you detect it?',
        'Can you describe a similar decision you made personally, or how you would approach it for the first time?',
        'With fewer resources, which step would you protect and why?',
        'What would make you change course if results fell short?',
      ];
  const seen = new Set<string>();
  return groups
    .slice(0, Math.min(6, Math.max(2, Math.floor(i.minutes / 5))))
    .map(({ primary }, n) => {
      const pair = focusCase(i, primary.quote);
      const use = pair && !seen.has(pair[0]);
      if (pair) seen.add(pair[0]);
      const label =
        primary.quote.length > 240
          ? primary.quote.slice(0, 239) + '…'
          : primary.quote;
      const question =
        (zh ? '岗位原文' : 'Role brief') +
        ' · “' +
        label +
        '”\n' +
        (use ? pair[0] : patterns[n]);
      return { question, follow: use ? pair[1] : undefined };
    });
}
export function guestOpening(i: Interview) {
  return localSequence(i)[0]?.question ?? opening(i);
}
export function guestNext(i: Interview, answer: string) {
  const sequence = localSequence(i);
  const asked = i.turns
    .filter((t) => t.speaker === 'interviewer')
    .map((t) => t.text);
  const current = sequence.find((s) => s.question === asked.at(-1));
  const next = sequence.find((s) => !asked.includes(s.question));
  if (current) {
    if (
      current.follow &&
      !asked.includes(current.follow) &&
      answer.trim().length >= (i.language === '中文' ? 10 : 40)
    )
      return current.follow;
    return nextQuestion(i, answer) ?? next?.question;
  }
  return next?.question ?? nextQuestion(i, answer);
}
