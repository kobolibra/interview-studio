import type { Interview, Opportunity } from './domain';
import { profile } from './profiles';
type Pair = [string, string];
type Mandate = {
  label: Pair;
  scenario: Pair;
  ownership: Pair;
  test: Pair;
  senior: Pair;
};
const service: Mandate = {
  label: ['Institutional client service', '机构客户服务'],
  scenario: [
    'An institutional client challenges a performance figure before a board meeting. What do you communicate while the figures are being reconciled?',
    '机构客户在董事会前质疑业绩数据，核对期间你会向对方沟通什么？',
  ],
  ownership: [
    'Which commitment could you personally make to the client before operations confirmed the cause?',
    '运营团队确认原因前，你本人有权向客户作出什么承诺？',
  ],
  test: [
    'What evidence would distinguish a corrected report from a permanent fix to the reporting process?',
    '你如何区分修正了一份报告和彻底解决了报告流程问题？',
  ],
  senior: [
    'Where would you set the escalation threshold across accounts and who owns exceptions?',
    '跨客户的升级阈值如何制定，谁对例外负责？',
  ],
};
const gsg: Mandate = {
  label: ['Subsidiary coverage', '跨国企业子公司客户管理'],
  scenario: [
    'A subsidiary needs a facility before onboarding is complete. How do you sequence local execution with the parent coverage team?',
    '子公司希望在开户完成前取得授信，你如何与母公司客户团队安排本地执行顺序？',
  ],
  ownership: [
    'Which decision was yours locally and which required the global relationship manager or credit approver?',
    '哪些决定由你在本地作出，哪些需要全球客户经理或授信审批人决定？',
  ],
  test: [
    'How would you verify a wallet estimate before committing implementation resources?',
    '投入实施资源前，如何验证客户业务份额估算？',
  ],
  senior: [
    'How would you resolve conflicting parent and subsidiary priorities without overriding local credit controls?',
    '母子公司诉求冲突时，如何协调并守住本地授信边界？',
  ],
};
const fig: Mandate = {
  label: ['Financial institution coverage', '金融机构客户覆盖'],
  scenario: [
    'A bank offers substantial new flow in exchange for tighter pricing. How would you decide whether to pursue it?',
    '银行客户以新增业务量换取更优惠定价，你如何判断是否值得争取？',
  ],
  ownership: [
    'Which opportunity did you personally originate, as distinct from servicing an existing mandate?',
    '请区分已有委托的服务工作和你本人发掘的新增商机。',
  ],
  test: [
    'How would you validate incremental revenue after funding, capital and servicing costs?',
    '扣除资金、资本和服务成本后，如何核实新增收入？',
  ],
  senior: [
    'What return or counterparty exposure would make you walk away despite the strategic relationship?',
    '即使客户关系重要，什么回报或交易对手敞口会让你放弃业务？',
  ],
};
export function mandate(o: Opportunity) {
  const family = profile(o)?.[0] ?? '';
  if (!/^(Coverage|Client service)/.test(family)) return;
  const cues = [
    o.role,
    ...o.requirements
      .filter(
        (r) =>
          r.confirmed &&
          r.kind === 'explicit' &&
          r.text === r.quote &&
          o.jd.includes(r.quote),
      )
      .map((r) => r.quote),
  ];
  for (const line of cues) {
    if (
      /\bgsg\b|global subsidiaries|multinational subsidiaries|跨国企业子公司/i.test(
        line,
      )
    )
      return gsg;
    if (
      /^Coverage/.test(family) &&
      /\bfig\b|financial institutions?|金融机构/i.test(line)
    )
      return fig;
    if (
      /^Client service/.test(family) &&
      /institutional|client experience|asset management|机构客户/i.test(line)
    )
      return service;
  }
  if (
    /^Client service/.test(family) &&
    ['Asset management', 'Securities services & custody'].includes(o.domain)
  )
    return service;
}
export function probe(i: Interview, answer: string, zh: boolean) {
  const m = mandate(i.snapshot.opportunity),
    n = zh ? 1 : 0;
  if (!m || !answer.trim()) return;
  const delegated =
    /\b(?:discuss|consult|ask|escalate|refer)(?:ed)?\b.{0,40}\b(?:manager|supervisor|committee)\b|请示|上报领导|与经理讨论/i.test(
      answer,
    );
  const team =
    /\bwe\b|我们|团队/i.test(answer) &&
    !/\bI (?:led|approved|owned|negotiated|rejected|proposed)\b|我(?:负责|主导|批准|否决|提出)/i.test(
      answer,
    );
  if (delegated || team)
    return {
      reason: zh ? '核实个人权限' : 'Clarify authority',
      question: m.ownership[n],
    };
  if (
    /\d+\s*%|improved|resolved|reduced|increased|提升|解决|降低|增长/i.test(
      answer,
    ) &&
    !/baseline|control group|对照组|基线/i.test(answer)
  )
    return { reason: zh ? '核实结果' : 'Verify outcome', question: m.test[n] };
  return {
    reason: zh ? '检验决策边界' : 'Test decision boundaries',
    question: (/Senior leader|Executive/.test(i.snapshot.opportunity.level) ||
    i.pressure === 'Challenging'
      ? m.senior
      : m.ownership)[n],
  };
}
