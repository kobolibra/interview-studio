# Interview Studio · 2026-12-15 体验审查与验收

## 从一份岗位材料到下一次练习

| 阶段 | 旧问题 | 当前行为 | 验证位置 |
|---|---|---|---|
| 进入训练室 | 重开上次编辑，难以新建 | 默认空白，单独继续未完成会话或使用已有岗位 | launch.spec.ts、check-guest.mjs |
| 整理岗位 | 把标题、中英重复句逐条交给用户确认 | 岗位分析、原始材料、面试记录分开。材料只需保存一次。删除移至材料页 | workspace.spec.ts |
| 选择练习 | 业务领域、岗位职能、主题混在一起 | 无需选行业和职能。职级默认依据 JD，可指定。整岗默认，无需选择原句 | roleMap.test.ts |
| 匹配经历 | 把已保存的简历、已授权的副本、旧场次混为一谈 | 当前材料、每次授权副本、历史会话分别标记。方案显示任务和能力假设，展开查看 JD 与简历引文 | journey.test.ts、launch.spec.ts |
| 设计问题 | 整岗覆盖与单项深入的指令互相冲突 | 有明确焦点的专项只索引该段 JD，全文仍供理解上下文。整岗保留全篇索引 | worker/design.ts、roleMap.test.ts |
| 复盘 | 长篇评分规则抢占注意力 | 先定位原话、补问或重练，再按需看量表。未评分的规则建议不推断录用结果 | ReviewGuide.tsx、check-guest.mjs |

**页面证据**　[桌面岗位分析](review-1215/desktop-chrome-role-map.png) · [手机布局](review-1215/mobile-chrome-role-map.png) · [模拟方案](review-1215/desktop-chrome-cn-role.png) · [岗位历史](review-1215/guest-390-history.png)

## 岗位分析与出题边界

中台案例保留完整原文。29 行包含一个标题和 28 个来源片段。按主题归类为 6 项职责、7 项任职条件和 1 项优先经验。十年以上经验与同句中的 ETF、券商 KYC 优先经验分开。AMAC 是岗位条件，不能据此断言候选人持证。对同一职位分别选交易结算、外包监督、新产品设立，首问与下一次追问分别检查交收决策和资金后果、指标可信度和重复工单、上线判断和临时控制退出。都是虚拟案例。

本地分组采用标题、词组与上下文规则。未识别的文字回退到原句，不能保证跨语言语义等价。相关任务共用主题时，原句仍可查。访客整岗文字模拟在用人经理、专业、案例轮次按时长选择最多六个职责，用关键词和回答长度调整追问。访客不分析简历。由用户选中的事项和系统自动选择的事项不共享授权状态。

私有 AI 方案以经同意的完整 JD、简历及可选信件为输入。模型选择来源 ID，服务端从原文取回引文。检索表中的短预览不替代正文。可定位引文并不保证语义正确，尤其是否定、多人共同责任、数字归属与跨语言同义。只选题目不分享全文的基础路径保持独立。修改授权副本导致专项原文消失时停止生成。旧记录不回填新的 AI 结论。

## 定向对照

- [OPM](https://www.opm.gov/frequently-asked-questions/assessment-policy-faq/structured-interviews/how-do-i-create-structured-interview-questions/) 和 [O*NET](https://www.onetcenter.org/content.html) 区分岗位任务、人员要求及测评维度。逐句拆分无法代替判断一项任务需要什么证据。
- [McKinsey](https://www.mckinsey.com/careers/interviewing) 的个人经历讨论强调本人角色与行动。对于负责协调但没有审批权的候选人，询问当时如何推动决策，或设计假设情境，不预设其完成了审批。
- [Yoodli](https://yoodli.ai/use-cases/interview-preparation) 的跟进问题与反馈、[Huru](https://huru.ai/press/) 的职位定制练习启发了整场和重练的分流。仅依据公开功能介绍，未登录或实测竞品，不能推出其评分可靠性。
- [Gemini 会话管理](https://ai.google.dev/gemini-api/docs/live-session) 是连接生命周期参考。已有恢复句柄不保证恢复成功。网络断开、恢复拒绝、服务配额耗尽必须分别验证。

## 源码抽查

链接指向本次查看的具体文件。尾列为统一末尾换行后的 Git 文件散列前缀。许可列来自[既有仓库记录](open-source-audit.json)，未重新核准各子目录、模型权重或依赖的许可。本次没有复制第三方源码，也没有运行这些第三方服务。

| 项目文件 | 许可记录 | 观察和产品决策 | 文件散列 |
|---|---|---|---|
| [ngoanpv/DeepInterview](https://github.com/ngoanpv/DeepInterview/blob/main/apps/agent/src/deepinterview_agent/live/coach_agent.py) | Apache-2.0 | 教练构造函数接收预先整理的弱项。复盘只选一条可练追问，避免在正式面试中暴露评分。 | 749e8a71d2 |
| [euron-sde-team/euron-open-real-time-ai-conversation-system](https://github.com/euron-sde-team/euron-open-real-time-ai-conversation-system/blob/main/apps/api/src/integrations/realtime/gemini.ts) | MIT | 在服务端创建一次性受约束凭据。保留网关边界，不把长期密钥交给浏览器。 | ed316a57e9 |
| [mockmate-app/mockmate](https://github.com/mockmate-app/mockmate/blob/main/backend/agents/interview_engine.py) | MIT | 区分会话恢复与有限轮数的文本回顾。继续使用独立的会话快照，不能把恢复句柄当成持久记录。 | aea5d26f98 |
| [adrianhajdin/ai_mock_interviews](https://github.com/adrianhajdin/ai_mock_interviews/blob/main/app/%28root%29/interview/[id]/feedback/page.tsx) | 待核实 | 按面试 ID 读取反馈。岗位历史打开对应快照，不能用当前简历覆盖旧记录。 | dc1f421648 |
| [google-gemini/live-api-web-console](https://github.com/google-gemini/live-api-web-console/blob/main/src/lib/audio-recorder.ts) | Apache-2.0 | 采集和音量处理各有独立 Worklet。保留采集与播放独立测试。 | 604881be9c |
| [google-gemini/gemini-live-api-examples](https://github.com/google-gemini/gemini-live-api-examples/blob/main/gemini-live-ephemeral-tokens-websocket/frontend/geminilive.js) | 待核实 | 中断信号作为独立事件发出。收到事件不能证明扬声器已静音。 | c2961d7b31 |
| [GoogleCloudPlatform/generative-ai](https://github.com/GoogleCloudPlatform/generative-ai/blob/main/gemini/multimodal-live-api/gemini-live-studio/frontend/src/live-session.ts) | Apache-2.0 | onInterrupted 调用 flushAndInterrupt。队列清空需另测耳机和扬声器端时延。 | fcccf054d1 |
| [pipecat-ai/pipecat](https://github.com/pipecat-ai/pipecat/blob/main/src/pipecat/audio/turn/smart_turn/base_smart_turn.py) | BSD-2-Clause | 语音结束检测包含停顿上限。测试应拆开思考停顿和真实回答结束。 | 9d9debbac7 |
| [livekit/agents](https://github.com/livekit/agents/blob/main/livekit-agents/livekit/agents/voice/agent_session.py) | Apache-2.0 | 对话轮次和中断参数分离。测试需区分用户打断、主动插话和短附和。 | 1456be5442 |
| [NVIDIA/personaplex](https://github.com/NVIDIA/personaplex/blob/main/client/src/audio-processor.ts) | MIT | MoshiProcessor 在采样数与时间之间换算。设备输出延时须计入听测。 | 09d9e33eb7 |

## 复现与未通过实机验收的项目

1. Node 24 执行 npm ci --include=optional、npm test、npm run build。126 项单元测试通过。
2. 设置 CHROMIUM_PATH 后执行 npm run test:e2e -- --workers=4。40 项通过，桌面和 Pixel 尺寸均为 Chromium。包含模拟网关、模拟连接故障、合成音频及部分界面 axe 规则。不能据此声称达到完整 WCAG 2.2 AA。
3. 使用独立浏览器上下文运行 node scripts/check-guest.mjs 及站点 URL。覆盖 1440、390 像素，拒绝并记录任何 API 尝试。npm run test:auth-runtime 另测 workerd 兼容性。
4. [历史模型检查](provider-check-2026-12-14.json)与[历史音频样本](audio-recovery-2026-12-14.json)早于本次改版。新版仍需真实模型跨行业盲评、真机扬声器与耳机听测、VPN 切换和连续 60 分钟。按设备与网络分组，首音从用户实际说完到首段可听声音，打断从用户开始说话到扬声器停止，不将收到 PCM 当作发声。
5. AI_ENABLED 与 BILLING_VERIFIED_FREE 是手动开关。必须维持 Google 项目不关联结算账户。开关不能检测后续结算变更。访客只用本地存储，私有区也不跨设备同步。
