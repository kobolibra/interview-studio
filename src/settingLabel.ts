const labels: Record<string, string> = {
  Unspecified: '以 JD 为准', 'Individual contributor': '独立贡献者',
  Manager: '经理', 'Senior leader': '高级管理者', Executive: '高管',
  'Hiring Manager': '用人经理', Recruiter: '招聘初筛',
  'Behavioral / Competency': '行为与胜任力', 'Domain / Technical': '专业与技术',
  Case: '案例分析', 'Offer Discussion': '录用谈判',
  'Focused Drill': '专项练习', 'Full Simulation': '正式模拟', Coaching: '教练辅导',
  'Story Rehearsal': '经历演练', 'Adaptive Practice': '自适应训练',
  Balanced: '适中', Supportive: '支持型', Challenging: '高压',
};

export function settingLabel(value: string, t: (en: string, zh: string) => string, round = false) {
  return t(value, round && value === 'Executive' ? '高管面试' : labels[value] ?? value);
}
