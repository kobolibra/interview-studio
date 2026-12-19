import type { Opportunity } from './domain';

type Line = Opportunity['requirements'][number];
export type Section = 'work' | 'criteria' | 'preferred' | 'other';
type Topic = [RegExp, string, string];
const topics: Topic[] = [
  [
    /\b(?:lead|manage|oversee)\b.*middle[- ]office\b.*(?:settlement|clear|asset servic)|(?:领导|管理)团队.*中台.*(?:结算|清算|资产服务)/i,
    'Middle office leadership · settlement, clearing and asset servicing',
    '中台团队管理 · 交易结算、现金清算与资产服务',
  ],
  [
    /(?:offshor|outsourc).*(?:performance|service level)|(?:外包|离岸活动).*(?:绩效|性能|服务水平)/i,
    'Outsourcing performance and service levels',
    '外包监督与服务水平管理',
  ],
  [
    /(?:set up|onboard|launch).{0,35}new products?|创建新产品|新产品.*设立/i,
    'New product setup',
    '新产品设立',
  ],
  [
    /(?:manage|lead|deliver) projects?|项目和计划|项目管理|管理项目/i,
    'Project delivery',
    '项目交付',
  ],
  [
    /tight controls|front.to.back controls|控制.*流程|严格控制/i,
    'Process redesign and front-to-back controls',
    '流程改造与端到端控制',
  ],
  [
    /collaborat.*stakeholders|与.*利益相关者.*合作/i,
    'Cross-functional solutions and stakeholder alignment',
    '跨部门协调与业务方案落地',
  ],
  [
    /\bAMAC\s+(?:qualification|certificat|licen)|基金业?从业资格/i,
    'AMAC qualification',
    '基金从业资格',
  ],
  [/\d+\s*\+?\s*(?:years?|年)/i, 'Relevant experience', '相关工作经验'],
  [
    /\bMandarin\b.*English|普通话.*英语/i,
    'Mandarin and English communication',
    '普通话与英语书面及口头沟通',
  ],
  [
    /pre.?post.?trade|pre\/post trade|交易前.*交易后/i,
    'Product knowledge and trade lifecycle expertise',
    '多资产产品知识与交易前后运营专长',
  ],
  [
    /attention to detail|conflicting priorities|关注细节|冲突的优先/i,
    'Accuracy and conflicting priorities',
    '细节控制与优先级冲突',
  ],
  [
    /market structure|市场结构/i,
    'Market structure and regulation',
    '市场结构与监管环境',
  ],
  [/interpersonal skills|人际交往/i, 'Stakeholder communication', '内外部沟通'],
  [/fast.paced|快节奏/i, 'Adaptability and learning', '适应变化与学习能力'],
];
const key = (s: string) =>
  s
    .replace(/^[#*•\-\s\d.、]+/u, '')
    .replace(/[:：.。\s*]+$/u, '')
    .trim()
    .toLowerCase();
export function isRoleMetadata(text: string, role: string) {
  const line = key(text);
  return line === key(role) ||
    /^(?:test data only|for testing only|synthetic data only|仅供测试|测试数据|仅供演示)$/.test(line) ||
    /^(?:job title|position|role|company|location|职位名称|工作地点|公司名称)\s*[:：]/.test(line);
}
const taskPattern = /^(?:(?:you will|you[’']ll|responsible for) )?(?:lead|restore|establish|manage|own|monitor|design|build|deliver|drive|support|prepare|review|develop|assess|oversee|execute|maintain|coordinate|reconcile|analy[sz]e|partner|ensure|implement|conduct|advise|create|work|collaborate|report|handle|provide|run|define|track|resolve|supervise|perform|identify|evaluate|assist|organize|plan|improve)\s+\S|^(?:负责|管理|参与|推动|设计|制定|执行|维护|分析|协调|主导|协助|跟踪|审核|监督|支持|建立|完成|开展|独立负责|领导|与.+合作).+/i;

export function heading(s: string): Section | undefined {
  const h = key(s);
  if (
    /^(?:preferred|desired|additional|nice to have|bonus)(?: qualifications?| skills?| experience| capabilities| requirements?|,| and| &)*$|^(?:加分项|优先条件|优先考虑|优先资格)$/.test(
      h,
    )
  )
    return 'preferred';
  if (
    /^(?:(?:required|minimum|basic|essential|key|professional|job) )?(?:qualifications?|requirements?|skills?|experience|capabilities)(?:,| and| &| capabilities| skills| experience| qualifications)*$|^(?:任职要求|任职资格|岗位要求|职位要求|资格要求|所需资质|技能要求|所需资格、能力和技能|必备条件|what you.ll need|what you bring|who you are)$/.test(
      h,
    )
  )
    return 'criteria';
  if (
    /^(?:(?:key|main|core|job|role|your) )?(?:responsibilities|duties|accountabilities)$|^(?:岗位职责|工作职责|职责描述|职位职责|主要职责|工作内容|what you.ll do|what you will do)$/.test(
      h,
    ) &&
    h.length < 45
  )
    return 'work';
  if (
    /^(about (?:us|the company|the team)|benefits|what we offer|compensation|公司简介|关于我们|薪酬福利|福利待遇|申请方式)$/.test(
      h,
    )
  )
    return 'other';
}
export function isHeading(s: string) {
  return (
    !!heading(s) ||
    /^(job description|about the role|role overview|职位描述|岗位描述|工作描述|职位概述|职位简介|job summary|about the job)$/i.test(
      key(s),
    )
  );
}
export interface Theme {
  section: Section;
  title: string;
  lines: Line[];
  primary: Line;
  preference?: string;
}
const chinese = (s: string) => /[\u3400-\u9fff]/.test(s);
const preference =
  /\b(?:ideally|preferably|preferred|desirable|nice to have|a plus)\b|最好|优先考虑|为佳|加分项|非常需要/i;
// Themes group related text, never replace the original JD or declare translations equivalent.
export function roleMap(o: Opportunity, zh: boolean): Theme[] {
  const themes = new Map<string, Theme>();
  let section: Section | undefined;
  for (const r of o.requirements) {
    const q = r.quote.trim();
    if (
      !q ||
      r.kind !== 'explicit' ||
      r.text !== r.quote ||
      !o.jd.includes(r.quote)
    )
      continue;
    const h = heading(q);
    if (h) {
      section = h;
      continue;
    }
    if (
      isHeading(q) ||
      section === 'other' ||
      /^(?:https?:\/\/|apply now|equal opportunity employer|立即申请)/i.test(q)
    )
      continue;
    // Unlabelled prose is source material until we have a positive signal.
    const line = key(q);
    const metadata = isRoleMetadata(q, o.role) || line === key(o.company);
    const action = taskPattern.test(line);
    const years = q.match(
      /(\d+)\s*(\+(?=\s*(?:years?|年))|年以上|年及以上|years? or more|years?|年)/i,
    );
    const split = q.search(/\b(?:ideally|preferably)\b|最好/i);
    const mixed = split > 0 && !!years;
    let kind: Section = 'other';
    if (!metadata) {
      if (section === 'preferred' || (!mixed && preference.test(q))) kind = 'preferred';
      else if (section === 'criteria' || years ||
        /\b(?:must|required|qualification|degree)\b|必须|资格|学历/i.test(q)) kind = 'criteria';
      else if (section === 'work' || action) kind = 'work';
    }
    const topic = kind !== 'other' && topics.find(([re]) => re.test(q));
    const duration = years
      ? years[1] + (/\+|以上|or more/.test(years[2]) ? '+' : '')
      : '';
    const title = topic
      ? (duration ? (zh ? duration + ' 年 · ' : duration + ' years · ') : '') +
        (years && /asset management|资产管理/i.test(q)
          ? zh
            ? '资产管理或相关行业经验'
            : 'Asset management or related experience'
          : topic[zh ? 2 : 1])
      : q.replace(/^[•*\-]\s*/, '');
    const id =
      kind +
      '|' +
      (topic ? topic[1] + duration : q.replace(/\s+/g, ' ').toLowerCase());
    const group = themes.get(id) ?? {
      section: kind,
      title,
      lines: [],
      primary: r,
    };
    group.lines.push(r);
    if (
      r.cvLine ||
      r.storyId ||
      (!group.primary.cvLine &&
        !group.primary.storyId &&
        chinese(q) === zh &&
        chinese(group.primary.quote) !== zh)
    )
      group.primary = r;
    if (mixed && (!group.preference || chinese(q) === zh))
      group.preference = q.slice(split);
    themes.set(id, group);
  }
  return [...themes.values()];
}
export function focusOptions(
  o: Opportunity,
  zh: boolean,
  groups = roleMap(o, zh),
) {
  return groups
    .filter((g) => g.section !== 'other')
    .flatMap((g) => {
      const primary = g.primary;
      // Preserve distinct same-language choices, plus all user-linked sources.
      return g.lines.filter(
        (r) =>
          r.id === primary.id ||
          r.cvLine ||
          r.storyId ||
          r.confirmed ||
          chinese(r.quote) === chinese(primary.quote),
      );
    })
    .sort((a, b) => Number(b.confirmed) - Number(a.confirmed));
}
