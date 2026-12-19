import { journey } from './journey';
import { plannedNext } from './blueprint';
import { mandate, probe } from './mandate';
import { profile, evidenceTopic, profiles } from './profiles';
import type { Interview, Turn } from './domain';

type Pair = [string, string];
const pick = (zh: boolean, p: Pair) => p[zh ? 1 : 0];
const rounds: Record<string, Pair> = {
  Recruiter: [
    'What makes this move a sensible next step in your career?',
    '为什么这份工作适合作为你的下一步？',
  ],
  'Behavioral / Competency': [
    'Tell me about a time you had to win support from someone who disagreed with you.',
    '请讲一次你争取持不同意见的人支持的经历。',
  ],
  Executive: [
    'Which decision would you reserve for yourself in your first quarter, and why?',
    '上任首个季度，哪项决定必须由你亲自拍板？为什么？',
  ],
  'Offer Discussion': [
    'Which element of an offer would you trade for more responsibility?',
    '为了获得更大的职责范围，你愿意在哪项录用条件上让步？',
  ],
  Case: [
    'A service is growing while its contribution margin falls. What would you test first?',
    '一项业务增长，但边际贡献率下降。你会先验证什么假设？',
  ],
};
const domains: Record<string, Pair> = {
  'Banking & transaction banking': [
    'A corporate client needs same-day liquidity across entities. What constraints would you verify before recommending a cash pool?',
    '企业需要跨实体调拨当日流动性。建议现金池之前，你会核查哪些限制？',
  ],
  'Payments & fintech': [
    'A payout times out after submission. How would you establish its final state before retrying?',
    '付款提交后超时。重试之前，如何确认交易最终状态？',
  ],
  'Asset management': [
    'A client disputes a portfolio return. How would you reconcile cash flows, fees and the benchmark?',
    '客户质疑组合回报，你会如何核对现金流、费用与基准？',
  ],
  'Securities services & custody': [
    'A corporate action deadline conflicts with a late instruction. What is your first control?',
    '公司行动指令迟到，临近截止时间，你先执行哪项控制？',
  ],
  'Wealth & private banking': [
    'How would you handle a client request outside their risk profile?',
    '客户要求购买超出其风险承受范围的产品，你如何处理？',
  ],
  'Markets & investment banking': [
    'New material information arrives before pricing. What must change before proceeding?',
    '定价前出现重大新信息，继续推进之前必须调整什么？',
  ],
  Insurance: [
    'Claims experience changes unexpectedly. Which assumptions do you revisit?',
    '赔付经验出现异常变化，你会重新审视哪些假设？',
  ],
  'Strategy & management': [
    'A new segment looks attractive. What evidence would make you reject entry?',
    '新细分市场看似有吸引力，哪些证据会让你放弃进入？',
  ],
};
export function focusLine(i: Interview) {
  const o = i.snapshot.opportunity;
  return o.requirements.find(
    (r) =>
      r.id === i.focusId &&
      r.confirmed &&
      r.kind === 'explicit' &&
      r.text === r.quote &&
      o.jd.includes(r.quote),
  );
}
// Match the selected responsibility, never the employer or title alone.
export function focusCase(
  i: Interview,
  quote = focusLine(i)?.quote,
): [string, string] | undefined {
  if (
    !quote ||
    !['Hiring Manager', 'Domain / Technical', 'Case'].includes(i.round) ||
    i.mode === 'Story Rehearsal'
  )
    return;
  const zh = i.language === '中文';
  if (/\bnav\b|net asset value|基金净值|估值差异/i.test(quote))
    return zh
      ? [
          '净值发布前十分钟，两套系统的估值不一致。你会依据什么决定是否暂缓发布？',
          '如果差异来自一笔跨日交易，你会用哪些独立记录核实它应该计入哪一天？',
        ]
      : [
          'Ten minutes before NAV publication, two systems disagree on valuation. What evidence would you need to recommend holding the release?',
          'If the break traces to a trade near the cut-off, which independent records would you check to establish the correct valuation date?',
        ];
  if (
    /outsourc|offshor|vendor oversight|service levels?|外包|离岸活动|供应商监督|服务水平/i.test(
      quote,
    ) &&
    !/middle.office|中台/i.test(quote)
  )
    return zh
      ? [
          '外包团队的月度服务指标全部达标，但客户连续报告同类差错。你会先用什么证据核对双方的说法？',
          '如果供应商把重新打开的工单算作新请求，你会怎样重新定义指标并验证整改有效？',
        ]
      : [
          'An outsourced team reports every monthly SLA as met, yet clients report recurring errors. What would you check first to reconcile those accounts?',
          'The vendor counts reopened cases as new requests. How would you redesign the measure and verify remediation?',
        ];
  if (
    /trade settlement|settlement fail|securities settlement|交易结算|证券交收|交收失败/i.test(
      quote,
    )
  )
    return zh
      ? [
          '临近交收截止时间，托管行的交易指令与前台记录不一致。你如何决定是否暂缓交收？',
          '若延迟交收将影响当日现金头寸，你会依据什么安排升级和决策授权？',
        ]
      : [
          'Near settlement cut-off, the custodian instruction conflicts with the trading desk record. How would you decide whether to hold settlement?',
          'A delay would affect today’s cash position. How would you determine escalation and decision authority?',
        ];
  if (/new product|新产品|process improvement|流程改造|流程改进/i.test(quote))
    return zh
      ? [
          '上线前最后一次演练发现一项异常只能手动处理。你会依据什么决定是否如期上线？',
          '如果业务方坚持按期上线，你会如何界定临时控制的责任人和退出条件？',
        ]
      : [
          'The final rehearsal reveals an exception that requires manual intervention. What evidence would drive your go-live decision?',
          'If the sponsor insists on launch, how would you define ownership and exit criteria for the temporary control?',
        ];
  if (/onboard|kyc|尽职调查|客户准入|开户/i.test(quote))
    return zh
      ? [
          '客户要求明天上线，但一份必要的核验材料仍未收到。你会如何界定今天能推进的工作？',
          '如果业务负责人要求例外处理，你如何确认谁有权决定以及哪些控制不能豁免？',
        ]
      : [
          'The client wants to go live tomorrow, but a required verification record is missing. Which onboarding steps can still proceed?',
          'If the sponsor requests an exception, how would you establish decision authority and identify non-waivable controls?',
        ];
  if (/payment|settlement|支付|清算|结算/i.test(quote))
    return zh
      ? [
          '临近截止时间，付款已发出却没有回执。客户要求重发，你先核实什么？',
          '如果对方仍不能确认状态，怎样控制重复付款风险？',
        ]
      : [
          'A payment has no acknowledgement near cut-off. What would you verify before acting on a request to resend it?',
          'If the receiving bank cannot confirm status, how would you control duplicate payment risk?',
        ];
  return zh
    ? [
        '对于这项职责，遇到信息不完整且期限临近的情况，你会先做哪个决定？',
        '什么新证据会改变你的判断？',
      ]
    : [
        'For this responsibility, what decision would you make first if the deadline were close and the information incomplete?',
        'What new evidence would change that decision?',
      ];
}
export function opening(i: Interview) {
  if (i.prepared) return i.prepared.design.stages[0].question;
  const zh = i.language === '中文',
    o = i.snapshot.opportunity;
  const focus =
    focusLine(i)?.quote ??
    o.requirements.find((r) => r.cvLine && evidenceTopic(o, r.id))?.quote ??
    o.requirements.find(
      (r) =>
        r.confirmed &&
        r.kind === 'explicit' &&
        r.text === r.quote &&
        o.jd.includes(r.quote),
    )?.quote;
  const family = profile(o);
  const brief = mandate(o);
  const scenario = focusCase(i);
  if (scenario && focus && !evidenceTopic(o, i.focusId))
    return (
      (zh ? '岗位原文' : 'Role brief') + ' · “' + focus + '”\n' + scenario[0]
    );
  if (
    brief &&
    ['Hiring Manager', 'Domain / Technical'].includes(i.round) &&
    i.mode !== 'Story Rehearsal' &&
    !evidenceTopic(o, i.focusId)
  )
    return (
      (focus
        ? (zh ? '岗位原文' : 'Role brief') +
          ' · “' +
          focus.slice(0, 240) +
          '”\n'
        : '') + brief.scenario[zh ? 1 : 0]
    );
  const topic = evidenceTopic(o, i.focusId);
  if (
    !focus &&
    family &&
    ['Hiring Manager', 'Domain / Technical'].includes(i.round) &&
    i.mode !== 'Story Rehearsal'
  )
    return family[zh ? 3 : 2];
  if (focus && i.round === 'Hiring Manager' && i.mode !== 'Story Rehearsal') {
    const prompt = topic
      ? zh
        ? '从「' +
          topic.split(' · ')[1] +
          '」到这项职责，你的哪些方法可以迁移，哪些需要调整？'
        : 'Which parts of your ' +
          topic.split(' · ')[0] +
          ' approach would transfer here, and what would need to change?'
      : family?.[zh ? 3 : 2];
    if (prompt)
      return (
        (zh ? '岗位原文' : 'Role brief') +
        ' · “' +
        focus.slice(0, 240) +
        '”\n' +
        prompt
      );
  }
  const q: Pair =
    i.mode === 'Story Rehearsal'
      ? [
          'Which incident will you use, and what was at stake for you?',
          '你想复盘哪个事件？当时你承担了什么责任？',
        ]
      : i.round === 'Domain / Technical'
        ? family
          ? [family[2], family[3]]
          : (domains[o.domain] ?? [
              'How would you test a critical assumption before implementation?',
              '落地之前你会如何验证关键假设？',
            ])
        : (rounds[i.round] ?? [
            'Tell me about an experience most relevant to this role. What were you personally responsible for?',
            '请介绍一段与岗位相关的经历，重点说明你的个人职责。',
          ]);
  return (
    (focus
      ? (zh ? '岗位原文' : 'Role brief') +
        ' · “' +
        focus.slice(0, 240) +
        (focus.length > 240 ? '…' : '') +
        '”\n'
      : '') + pick(zh, q)
  );
}
const probes = [
  [
    /\b(?:i (?:decided|chose|approved|rejected|authorized)|my decision)\b|我(?:决定|选择|批准|否决|拍板)/i,
    ['Decision authority', '决策权'],
    [
      'What specifically did you do, and which decisions were yours?',
      '你具体做了什么？哪些决定由你本人负责？',
    ],
  ],
  [
    /\b(?:instead|versus|alternative|trade.off|compared|weighed)\b|取舍|对比|比较|替代|而非/i,
    ['Alternatives', '方案取舍'],
    [
      'What alternative did you rule out, and on what grounds?',
      '你排除了哪个备选方案？依据是什么？',
    ],
  ],
  [
    /\b(?:baseline|validated|verified|measured|control group)\b|基线|核实|验证|对照组|衡量/i,
    ['Verification', '结果验证'],
    [
      'How did you verify the outcome against a baseline?',
      '你用什么基线验证结果？',
    ],
  ],
  [
    /\b(?:risk|control|compliance|escalat\w*|regulat\w*)\b|风险|合规|内控|上报/i,
    ['Risk & controls', '风险与控制'],
    [
      'What would have made you stop and escalate the decision?',
      '什么情况下你会停止执行并向上升级？',
    ],
  ],
  [
    /\b(?:learned|learnt|next time|in hindsight|would change)\b|反思|下次|学到|重新来/i,
    ['Reflection', '反思'],
    [
      'Looking back, what would you do differently?',
      '回头看，你会改变什么做法？',
    ],
  ],
  [
    /\b(?:because|caused|attributed|causal)\b|归因|因果|导致|因为/i,
    ['Causality', '因果'],
    [
      'What other factor could explain that result?',
      '还有哪些因素可能解释这个结果？',
    ],
  ],
] as const;
export function reviewSignals(turns: Turn[], zh: boolean) {
  const answers = turns.filter((t) => t.speaker === 'candidate');
  return probes.map(([pattern, label, q]) => {
    const turn = answers.find((t) => pattern.test(t.text));
    const quote = turn?.text
      .split(/(?<=[。！？.!?])\s*/u)
      .find((s) => pattern.test(s));
    return { label: label[zh ? 1 : 0], question: q[zh ? 1 : 0], turn, quote };
  });
}
export function nextQuestion(i: Interview, answer: string) {
  // A transcript retry is one question. Never fall back to the first unused stage.
  if (i.retryOf) return;
  if (i.prepared) return plannedNext(i, answer);
  const zh = i.language === '中文';
  const asked = new Set(
    i.turns.filter((t) => t.speaker === 'interviewer').map((t) => t.text),
  );
  const turns = [
    ...i.turns,
    { id: 'current', speaker: 'candidate' as const, at: 0, text: answer },
  ];
  const gaps = reviewSignals(turns, zh);
  const options: string[] = [];
  const scenario = focusCase(i);
  const brief = !focusLine(i) && mandate(i.snapshot.opportunity);
  if (
    brief &&
    [
      'Hiring Manager',
      'Domain / Technical',
      'Behavioral / Competency',
      'Case',
    ].includes(i.round) &&
    i.mode !== 'Story Rehearsal' &&
    answer.trim().length >= (zh ? 6 : 15)
  ) {
    const follow = probe(i, answer, zh);
    if (follow) options.push(follow.question);
    for (const p of [brief.test, brief.senior]) options.push(p[zh ? 1 : 0]);
  }
  const target = adaptivePrompt(i);
  if (target && i.adaptiveIndex !== undefined && !gaps[i.adaptiveIndex].turn)
    options.push(target);
  if (answer.trim().length < (zh ? 10 : 40))
    options.push(
      zh
        ? '请用一个具体例子展开，说明当时的情境。'
        : 'Could you ground that in a specific example and describe the situation?',
    );
  if (i.round === 'Case')
    options.push(
      zh
        ? '哪一项假设对结论最敏感？'
        : 'Which assumption has the greatest effect on your conclusion?',
    );
  if (i.round === 'Offer Discussion')
    options.push(
      zh
        ? '如果对方无法满足这一项，你的底线是什么？'
        : 'If that term is unavailable, where is your walk-away point?',
    );
  if (i.mode === 'Story Rehearsal' && !/\bI\b|我/.test(answer))
    options.push(
      zh
        ? '在这个事件中，你个人承担的任务是什么？'
        : 'What task was yours personally in that situation?',
    );
  const family = !focusLine(i) && profile(i.snapshot.opportunity);
  const topic = evidenceTopic(i.snapshot.opportunity, i.focusId);
  if (topic && i.mode !== 'Story Rehearsal' && i.round !== 'Offer Discussion') {
    const label = topic.split(' · ')[zh ? 1 : 0];
    options.push(
      zh
        ? '在你选择的「' +
            label +
            '」经历中，哪项决定最能证明你能承担目标职责？'
        : 'In the ' +
            label +
            ' example you selected, which decision best demonstrates readiness for this responsibility?',
    );
  }
  if (
    family &&
    ['Domain / Technical', 'Hiring Manager', 'Case'].includes(i.round) &&
    i.mode !== 'Story Rehearsal'
  )
    options.push(family[zh ? 5 : 4]);
  const order =
    i.pressure === 'Challenging'
      ? [5, 3, 2, 0, 1, 4]
      : i.round === 'Domain / Technical'
        ? [3, 2, 1, 5, 0, 4]
        : [0, 1, 2, 3, 4, 5];
  for (const k of order) if (!gaps[k].turn) options.push(gaps[k].question);
  if (scenario)
    options.splice(
      i.mode === 'Focused Drill' && answer.trim().length >= (zh ? 10 : 40)
        ? 0
        : Math.min(1, options.length),
      0,
      scenario[1],
    );
  if (i.mode !== 'Focused Drill' && i.mode !== 'Story Rehearsal') {
    for (const r of i.snapshot.opportunity.requirements.filter(
      (r) => r.confirmed && r.id !== i.focusId,
    )) {
      const excerpt = r.quote.slice(0, 150);
      options.push(
        zh
          ? '针对「' + excerpt + '」，请说明你会如何衡量成功。'
          : 'For “' + excerpt + '”, how would you measure success?',
      );
    }
  }
  const next = options.find((q) => !asked.has(q));
  if (next) return next;
  return null;
}

export function adaptiveTarget(i: Interview, history: Interview[]) {
  const candidates = history
    .filter(
      (s) =>
        s.opportunityId === i.opportunityId &&
        !!journey(i.snapshot.opportunity, [s]).latest &&
        !s.retryOf &&
        s.focusId === i.focusId &&
        s.status === 'ended' &&
        s.round === i.round &&
        s.language === i.language &&
        s.pressure === i.pressure &&
        s.rubricVersion === i.rubricVersion &&
        s.turns.some((t) => t.speaker === 'candidate'),
    )
    .sort((a, b) => b.created - a.created);
  const prior = candidates[0];
  if (!prior) return;
  return reviewSignals(prior.turns, i.language === '中文').findIndex(
    (s) => !s.turn,
  );
}
export function adaptivePrompt(i: Interview) {
  const index = i.adaptiveIndex;
  if (i.mode !== 'Adaptive Practice' || index === undefined || !probes[index])
    return;
  return probes[index][2][i.language === '中文' ? 1 : 0];
}
export function resumeClues(jd: string, cv: string) {
  const groups = [
    /\b(?:kyc|aml|compliance|onboarding)\b|反洗钱|尽职调查|开户|合规/i,
    /\b(?:payment[s]?|settlement|reconciliation|clearing)\b|支付|结算|清算|对账/i,
    /\b(?:liquidity|treasury|cash management|working capital)\b|流动性|现金管理|营运资金/i,
    /\b(?:portfolio|asset management|investment|funds?)\b|组合|投资|资管|基金/i,
    /\b(?:clients?|stakeholders?|relationship|service)\b|客户|协调|利益相关方/i,
    /\b(?:strategy|strategic|growth|economics)\b|战略|增长|经济性/i,
  ];
  const applicable = groups.filter((g) => g.test(jd));
  if (!applicable.length) return [];
  return cv
    .split(/\n/)
    .map((s) => s.trim())
    .filter((s) => s.length && applicable.some((g) => g.test(s)))
    .slice(0, 2);
}
