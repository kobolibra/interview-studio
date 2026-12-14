import type { Opportunity } from './domain';
export const profiles: [string, RegExp, string, string, string, string][] = [
  [
    'Technology & data · 技术与数据',
    /engineer|developer|software|cyber|data analy|data scien|architect|devops|developer|程序员|开发工程|数据科学/i,
    'A release changes client balances. What do you isolate first?',
    '上线后客户余额出现异常，你先隔离什么？',
    'How would you prove a rollback preserved every transaction?',
    '如何证明回滚没有遗漏交易？',
  ],
  [
    'Financial crime · 金融犯罪防控',
    /financial crime|\baml\b|\bkyc\b|sanctions|fraud|反洗钱|制裁|反欺诈/i,
    'What evidence would make you pause onboarding despite a commercial deadline?',
    '商业期限临近时，什么证据会让你暂停开户？',
    'Who can release the hold and what must be documented?',
    '谁能解除暂停，需要留存哪些记录？',
  ],
  [
    'Compliance & legal · 合规法务',
    /compliance|legal|counsel|regulatory affairs|合规|法务/i,
    'A desk proposes an exception to a restriction. How would you assess it?',
    '业务部门申请限制豁免，你如何判断？',
    'How would you preserve independent challenge under pressure?',
    '业务施压时如何保持独立审查？',
  ],
  [
    'Audit & assurance · 审计',
    /audit|审计/i,
    'How would you test whether a key control actually operated?',
    '如何验证关键控制真正执行？',
    'What exception would make you expand the sample?',
    '什么例外会促使你扩大样本？',
  ],
  [
    'Credit & underwriting · 信贷与承保',
    /credit risk|credit analyst|credit approv|underwrit|信贷|授信|核保/i,
    'What could invalidate the assumptions behind this exposure?',
    '哪些变化会推翻这笔敞口的关键假设？',
    'What would trigger a reduction in the approved limit?',
    '什么情况会触发下调额度？',
  ],
  [
    'Risk & controls · 风险内控',
    /risk|internal control|风险|内控/i,
    'How would you distinguish an isolated breach from a systemic weakness?',
    '如何区分单次超限与系统性缺陷？',
    'What threshold would trigger escalation and why?',
    '升级阈值如何设定，依据是什么？',
  ],
  [
    'Fund accounting · 基金会计',
    /fund account|fund admin|nav calcul|基金会计|估值核算/i,
    'A price discrepancy surfaces just before NAV release. What do you verify first?',
    '净值发布前发现价格差异，你先核查什么？',
    'Who decides whether to delay publication and how do you quantify investor impact?',
    '谁决定是否延迟发布，如何量化投资者影响？',
  ],
  [
    'Client service · 客户服务',
    /client (?:solutions|service|servicing|experience|support|manager)|customer (?:service|relations)|客户服务|客户体验/i,
    'A client escalation spans three teams and a cutoff is approaching. What do you tell the client first?',
    '客户升级事件涉及三个团队且临近截止时间，你先向客户沟通什么？',
    'How would you verify closure against the agreed service level?',
    '如何按约定的服务标准验证问题已解决？',
  ],
  [
    'Coverage & origination · 客户覆盖',
    /relationship (?:manager|director)|account manager|\brm\b|coverage|corporate banker|private banker|客户经理|客户关系/i,
    'How would you turn a client portfolio review into a prioritized account plan?',
    '如何从客户组合分析形成有优先级的客户计划？',
    'Which opportunity would you decline after considering risk and return?',
    '权衡风险回报后，你会放弃哪项业务机会？',
  ],
  [
    'Product · 产品管理',
    /product (?:lead|manager|owner|management|development)|产品经理|产品管理/i,
    'Which client problem would you prioritize for the next release?',
    '下一版本优先解决哪个客户问题？',
    'Which adoption signal would make you reverse that decision?',
    '哪项使用数据会让你改变决定？',
  ],
  [
    'Investment & research · 投研',
    /portfolio manager|research|investment analyst|fund manager|股权投资|投资研究|投资经理|研究员|投研/i,
    'What evidence would falsify your investment thesis?',
    '什么证据能证伪你的投资逻辑？',
    'How would you separate skill from factor exposure?',
    '如何区分主动能力与因子暴露？',
  ],
  [
    'Markets & trading · 市场交易',
    /trader|trading|structuring|交易员|做市/i,
    'How would you manage a position when liquidity disappears?',
    '流动性骤降时如何处置持仓？',
    'What hedge risk would remain after execution?',
    '执行后还有哪些对冲残余风险？',
  ],
  [
    'Corporate finance · 企业融资',
    /investment banking|project finance|corporate finance|mergers|m&a|capital markets|并购|投行|企业融资/i,
    'What could make a transaction unfinanceable despite attractive returns?',
    '一笔回报可观的交易可能因为什么无法融资？',
    'How would you stress the debt structure under a cash flow shortfall?',
    '如果现金流不足，你会如何压力测试债务结构？',
  ],
  [
    'People & talent · 人力资源',
    /talent acquisition|human resources|recruiter|hr business|人力资源|招聘经理/i,
    'How would you diagnose a hiring bottleneck?',
    '如何定位招聘流程中的瓶颈？',
    'How would you test whether your change improved selection quality?',
    '如何检验调整是否提升了选拔质量？',
  ],
  [
    'Advisory · 咨询顾问',
    /consultant|consulting|咨询顾问/i,
    'A client rejects your diagnosis. Which assumption would you test together?',
    '客户不认同你的诊断，你会共同验证哪项假设？',
    'How would you establish whether the recommendation worked?',
    '如何验证建议实施后的效果？',
  ],
  [
    'Operations & implementation · 运营实施',
    /\boperations?\b|settlement|implementation|onboarding|trade support|middle office|custody|运营|清算|交收|托管/i,
    'A settlement exception is approaching cutoff. How do you trace the break?',
    '交收异常临近截止时间，你如何定位差异？',
    'How would you prevent duplicate processing during recovery?',
    '恢复过程中如何防止重复处理？',
  ],
  [
    'Sales & distribution · 销售分销',
    /sales|distribution|business development|销售|渠道|业务拓展/i,
    'How do you qualify a prospect before committing specialist resources?',
    '投入专业团队前，如何判断商机质量？',
    'Which suitability concern would stop the sale?',
    '什么适当性问题会让你停止销售？',
  ],
  [
    'Finance & reporting · 财务报告',
    /accountant|finance manager|financial report|regulatory report|controller|tax |财务|税务|监管报送/i,
    'How would you reconcile conflicting figures before submission?',
    '报送前数据不一致，你如何核对？',
    'What would warrant a restatement?',
    '什么情况需要重报？',
  ],
  [
    'Strategy & transformation · 战略转型',
    /strategy|transformation|project manager|programme manager|project management|战略|转型|项目经理/i,
    'How would you test the business case before allocating capital?',
    '配置资源之前如何验证商业论证？',
    'What milestone would justify stopping the initiative?',
    '什么节点会让你决定停止投入？',
  ],
];
export const general = 'Other / cross-functional · 其他或跨职能';
export function profile(o: Opportunity) {
  if (o.jobFunction) return profiles.find((p) => p[0] === o.jobFunction);
  const hits = profiles.filter((p) => p[1].test(o.role));
  if (hits.length)
    return (
      hits.find((p) =>
        o.requirements.some(
          (r) =>
            r.confirmed &&
            r.kind === 'explicit' &&
            o.jd.includes(r.quote) &&
            p[1].test(r.quote),
        ),
      ) ?? hits[0]
    );
  return profiles.find((p) =>
    o.requirements.some(
      (r) =>
        r.confirmed &&
        r.kind === 'explicit' &&
        o.jd.includes(r.quote) &&
        p[1].test(r.quote),
    ),
  );
}
export function evidenceTopic(o: Opportunity, focus?: string) {
  const r = o.requirements.find(
    (r) =>
      r.confirmed &&
      r.kind === 'explicit' &&
      r.text === r.quote &&
      !!r.quote.trim() &&
      o.jd.includes(r.quote) &&
      (!focus || r.id === focus) &&
      r.cvLine &&
      o.resume.split(/\r?\n/).some((x) => x.trim() === r.cvLine),
  );
  return r?.cvLine
    ? profiles.find((p) => p[1].test(r.cvLine!))?.[0]
    : undefined;
}
