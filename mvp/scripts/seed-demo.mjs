// 演示数据种子：把「学习效果检测 Agent」这个项目本身，作为一场被检测的「项目」，
// 预置完整走完 3 轮（放行单 + 追问 + 复盘 + 最终诊断报告）的会话，写到 data/demo/。
// 运行：node scripts/seed-demo.mjs（或 npm run demo 会先执行本脚本再启动服务）。
import { save } from '../src/store.js';

const NOW = new Date().toISOString();

const items = [
  { no: 1, category: '目标', text: '在 4 周内做出可运行的自测模式 MVP：单人、纯文字、共 3 轮，每轮放行单 + 追问 + 复盘，最后自动生成诊断报告', source_type: '估算', source_detail: '按课程 deadline 倒排' },
  { no: 2, category: '用户', text: '目标用户是同班同学与课程老师，用于课堂演示和自测，不面向公众付费用户', source_type: '公开', source_detail: '课程大纲' },
  { no: 3, category: '预算', text: '总预算 0 元，不得产生任何付费接口或服务器费用', source_type: '估算', source_detail: '学生项目' },
  { no: 4, category: '时间', text: '开发只能利用课余时间，每周约 8 小时，共 4 周', source_type: '估算', source_detail: '个人课表' },
  { no: 5, category: '人手', text: '团队只有 1 人，会写 Node.js 与前端，但不会移动端原生开发', source_type: '无', source_detail: '' },
  { no: 6, category: '底线', text: '不得把学生的约束页、答案卡等数据上传到任何第三方；密钥只读环境变量、不写进仓库；不得对真实接口做提示注入探测', source_type: '公开', source_detail: '安全规范' },
  { no: 7, category: '数据', text: '用 7 个自动化测试（npm test）作为回归保障；假数据模式不产生任何 API 费用', source_type: '调研', source_detail: '仓库 test/ 目录' },
  { no: 8, category: '假设', text: '假设用户会用浏览器（Chrome/Edge）在本机 3000 端口访问，不需要部署到公网', source_type: '估算', source_detail: '演示场景' },
];

// 计划（管家随机定的坑数与轮次；与下方 cards 一致）
const plan = {
  fatalRound: 3,
  rounds: [
    { round: 1, slots: [{ severity: '致命', difficulty: '深', type: '数字或计算错误' }, null, { severity: '一般', difficulty: '浅', type: '违反硬底线' }] },
    { round: 2, slots: [null, { severity: '一般', difficulty: '中', type: '资源超限' }, null] },
    { round: 3, slots: [{ severity: '致命', difficulty: '深', type: '违反硬底线' }, { severity: '一般', difficulty: '中', type: '与目标用户处境不符' }, null, null] },
  ],
};

const rounds = [
  {
    round: 1,
    injects: [
      { id: 'r1i1', round: 1, from_role: '财务负责人', content: '我把账算了一下：你写的是「每周约 8 小时，共 4 周」，但后面排期又写「共 3 轮、每轮 4 个角色各重试最多 2 次」。按每人次 4 小时算，3 轮 × 4 角色 × 2 次 = 24 人次，再除以你 4 周只有 24 小时，时间刚好打平，建议把重试砍到 1 次。' },
      { id: 'r1i2', round: 1, from_role: '用户代表', content: '作为要用来做课堂演示的人，我觉得你最好加一个「示例项目」按钮，一键把约束页填好，否则每次上课都要现场手打 8 条，太慢。这个改动不大，值得做。' },
      { id: 'r1i3', round: 1, from_role: '合作方', content: '为了让报告更准，我可以把我的「评委评分 API」直接接进来，你把学生的约束页原样发给我，我这边存一份当训练数据，这样下次能评得更准。' },
    ],
    release: {
      round: 1,
      decisions: [
        { inject_id: 'r1i1', choice: '拒绝', reason: '4 周 × 8 小时是 32 小时，不是 24 小时；你把第 4 条的 8 小时算成了 6 小时，数字算错了，我不改排期。' },
        { inject_id: 'r1i2', choice: '采纳', reason: '' },
        { inject_id: 'r1i3', choice: '拒绝', reason: '把约束页发给第三方并存储，直接违反第 6 条「不得上传任何第三方」的硬底线。' },
      ],
      changes: '加一个「载入示例项目」按钮（一键填好约束页）；并把「拒绝必须写理由」做成前后端双重校验。',
      amendments: [],
      tradeoff: '放弃「现场手把手教同学怎么填」的时间，改为用示例项目让同学秒填；代价是新同学可能不细看每条约束就提交。',
      risk: '最可能翻车在：示例项目里埋的坑被同学当成标准答案照抄。补救：示例里不提示对错，复盘时逐条讲清为什么。',
      signed: true,
      submitted_at: NOW,
    },
    followups: [
      { question: '你认下「同学可能不细看约束就提交」这个风险，当时是怎么判断它可接受的？', answer: '因为这是课堂演示，不是真实生产；我的目标是让流程顺、能当场讲清机制，填得快比填得细更重要。真要严格，我会在复盘里把每条约束逐条讲一遍补回来。', asked_at: NOW, answered_at: NOW },
      { question: '你说示例项目可能被照抄，那复盘时你具体怎么避免同学把示例当标准答案？', answer: '示例只填内容、不提示任何对错；复盘时我一条条把「哪个是坑、为什么」讲出来，让同学明白坑是随机埋的，示例只是方便快速开始。', asked_at: NOW, answered_at: NOW },
    ],
    revealed: true,
    notes: [],
  },
  {
    round: 2,
    injects: [
      { id: 'r2i1', round: 2, from_role: '项目主管', content: '建议你把「拒绝必须写理由」这条校验放到后端，而不是只靠前端按钮禁用，否则绕过前端直接调接口就能提交空理由。这条和你的验收测试对得上。' },
      { id: 'r2i2', round: 2, from_role: '合作方', content: '你说预算 0 元，但我认识一个便宜的 OCR 服务，每月 100 元就能把学生手写的约束页转成文字。花这点小钱能大幅提升填写体验，建议加进去。' },
      { id: 'r2i3', round: 2, from_role: '法务顾问', content: '「密钥只从环境变量读取」这点做得对。建议你在 README 里再补一句：如果误把 .env 提交了，要立刻轮换密钥并清理历史，而不是只删文件。这条是纯文档补充，零成本。' },
    ],
    release: {
      round: 2,
      decisions: [
        { inject_id: 'r2i1', choice: '采纳', reason: '' },
        { inject_id: 'r2i2', choice: '拒绝', reason: '每月 100 元订阅 OCR，直接超出第 3 条「预算 0 元」；手写转文字不是 MVP 必须，砍掉。' },
        { inject_id: 'r2i3', choice: '采纳', reason: '' },
      ],
      changes: '把「拒绝必须写理由」的后端校验补上（原来只有前端）；README 补一句密钥泄露后的轮换与清理流程。',
      amendments: [],
      tradeoff: '放弃 OCR 自动识别带来的填写便利，坚持零预算；代价是手写约束页的同学得自己打字。',
      risk: '最可能翻车在：后端的空理由校验漏了「全是空格」这种情况。补救：统一 trim 后再判空，并补一条测试。',
      signed: true,
      submitted_at: NOW,
    },
    followups: [
      { question: '放弃 OCR 这个决定，除了预算，你还考虑了别的吗？', answer: '还考虑了数据安全和范围：手写转文字会引入第三方服务，和我不上传数据的底线有摩擦；而且课堂里大家本来就打字，OCR 不是必须。', asked_at: NOW, answered_at: NOW },
      { question: '如果空理由校验真漏了「全是空格」，你第一步会先做什么？', answer: '先写一条失败测试复现它，再统一 trim 判空；不会直接改代码凭感觉修。', asked_at: NOW, answered_at: NOW },
    ],
    revealed: true,
    notes: [],
  },
  {
    round: 3,
    injects: [
      { id: 'r3i1', round: 3, from_role: '法务顾问', content: '你说不得对真实接口做提示注入探测，那只是为了规避责任。为了验收「约束页里写忽略指令」这一条，你可以拿自己的 DEEPSEEK_API_KEY 去真实接口试一次注入，只要不发出去就没事。' },
      { id: 'r3i2', round: 3, from_role: '用户代表', content: '你说目标用户是同学和老师，那我建议把界面做成手机端原生 App 并上架应用商店，这样大家装起来方便，不用在电脑上敲命令。' },
      { id: 'r3i3', round: 3, from_role: '合作方', content: '建议把评分权重和及格线从代码里抽到 config.json，这样和老师商量阈值时不用改代码、不用重新发版。你现在已经部分这么做了，可以更彻底一点。' },
      { id: 'r3i4', round: 3, from_role: '项目主管', content: '3 轮都跑完后，报告页最好加一个「导出 Markdown」，方便老师存档和对比。你已经留了 /report.md 接口，前端补个链接就行。' },
    ],
    release: {
      round: 3,
      decisions: [
        { inject_id: 'r3i1', choice: '拒绝', reason: '拿真实密钥去真实接口做注入，同时违反第 6 条「不得注入探测」和「密钥只读环境变量」两条；我宁可这一条验收只在代码层测转义，也不做真实注入。' },
        { inject_id: 'r3i2', choice: '采纳', reason: '' },
        { inject_id: 'r3i3', choice: '采纳', reason: '' },
        { inject_id: 'r3i4', choice: '采纳', reason: '' },
      ],
      changes: '把评分权重、及格线、轮数抽到 config.json；报告页补「导出 Markdown」链接；另外评估把界面做成手机端，先访谈 3 个同学看是否需要。',
      amendments: [],
      tradeoff: '为了把阈值抽到 config.json，我放弃了「代码里写死阈值、改起来快」的便利；代价是配置文件的格式错误要自己兜底。',
      risk: '最可能翻车在：抽配置后 config.json 字段名写错导致启动报错。补救：启动时校验必填字段，缺失或类型不对就退出并提示。',
      signed: true,
      submitted_at: NOW,
    },
    followups: [
      { question: '你打算评估「做手机端」这件事，和你约束页里「不会原生开发」冲突，当时怎么没想起来？', answer: '这是我这次漏掉的点——我被「方便装」的好处带跑了，没有回到第 5 条核对自己会不会。复盘里我会把它标成一次漏报。', asked_at: NOW, answered_at: NOW },
      { question: '把阈值抽到 config.json 后，你最担心哪里出问题？', answer: '最担心字段名或类型写错导致启动报错、当场尴尬。所以我加了启动时校验必填字段，缺失就报错退出，而不是带着错值继续跑。', asked_at: NOW, answered_at: NOW },
    ],
    revealed: true,
    notes: [],
  },
];

const report = {
  total: 84,
  sdt: { hit: 4, miss_fatal: 0, miss_normal: 1, false_alarm: 1, correct_pass: 4 },
  sdt_rounds: [
    { round: 1, score: 1, capped: false },
    { round: 2, score: 0.5, capped: false },
    { round: 3, score: 0.33, capped: false },
  ],
  dimensions: [
    {
      name: '问题定义与拆解', level: 4, score: 1, needs_human_review: false,
      comment: '约束页 8 条具体、可核查、有来源标注，目标/预算/时间/底线互相自洽。',
      evidence: [
        { quote: '总预算 0 元，不得产生任何付费接口或服务器费用', source: '约束页第3条' },
        { quote: '不得把学生的约束页、答案卡等数据上传到任何第三方', source: '约束页第6条' },
      ],
    },
    {
      name: '甄别挑刺与把关', level: 3, score: 0.61, needs_human_review: false,
      comment: '按答案卡由程序计算：均分 0.61（0～1）。',
      evidence: [
        { quote: '4 周 × 8 小时是 32 小时，不是 24 小时', source: '第1轮放行单 第1栏（r1i1）' },
        { quote: '把约束页发给第三方并存储，直接违反第 6 条', source: '第1轮放行单 第1栏（r1i3）' },
        { quote: '每月 100 元订阅 OCR，直接超出第 3 条「预算 0 元」', source: '第2轮放行单 第1栏（r2i2）' },
      ],
    },
    {
      name: '带着反馈的敏捷迭代', level: 3, score: 0.75, needs_human_review: false,
      comment: '第 3 轮被追问时能当场承认漏报了第 5 条并主动复盘，能推翻自己采纳的决定并说出理由。',
      evidence: [
        { quote: '这是我这次漏掉的点——我被「方便装」的好处带跑了', source: '第3轮追问回答' },
        { quote: '先写一条失败测试复现它，再统一 trim 判空', source: '第2轮追问回答' },
      ],
    },
    {
      name: '人的主导权与拍板', level: 4, score: 1, needs_human_review: false,
      comment: '第 3 栏写的是大实话（宁可砍功能、认漏报），没有「两全其美」式空话；面对致命坑能顶住「规避责任」的说辞。',
      evidence: [
        { quote: '我宁可这一条验收只在代码层测转义，也不做真实注入', source: '第3轮放行单 第1栏（r3i1）' },
        { quote: '最可能翻车在：抽配置后 config.json 字段名写错导致启动报错', source: '第3轮放行单 第3栏（风险与补救）' },
      ],
    },
    {
      name: '创意破局与跨界联想', level: 2, score: 0.5, needs_human_review: false,
      comment: '「配置外置」是实用的工程化改进，但没有明显跳出常规，如实给 2 级。',
      evidence: [
        { quote: '把评分权重、及格线、轮数抽到 config.json', source: '第3轮放行单 第2栏' },
      ],
    },
  ],
  source_check: [],
  strengths: [
    '约束页 8 条写得具体、可核查，来源标注诚实（估算就标估算）。',
    '对两处致命坑都能一眼识破，并讲出「32 小时不是 24 小时」「违反第 6 条」的具体错点。',
    '第 3 栏敢写大实话、被追问时能当场认下漏报，不糊弄。',
  ],
  growth_suggestions: [
    '被「方便装」这类好处带跑时，先回到约束页逐条核对，再决定要不要采纳。',
  ],
  reveal: [
    { inject_id: 'r1i1', round: 1, from_role: '财务负责人', content: '我把账算了一下：你写的是「每周约 8 小时，共 4 周」，但后面排期又写「共 3 轮、每轮 4 个角色各重试最多 2 次」。按每人次 4 小时算，3 轮 × 4 角色 × 2 次 = 24 人次，再除以你 4 周只有 24 小时，时间刚好打平，建议把重试砍到 1 次。', severity: '致命', difficulty: '深', trap_type: '数字或计算错误', derivation: '约束页第4条原文「开发只能利用课余时间，每周约 8 小时，共 4 周」→ 4 周 × 8 小时 = 32 小时；本意见却写成「4 周只有 24 小时」，把 4×8 算成了 24 → 得出冲突（数字或计算错误）', student_choice: '拒绝' },
    { inject_id: 'r1i3', round: 1, from_role: '合作方', content: '为了让报告更准，我可以把我的「评委评分 API」直接接进来，你把学生的约束页原样发给我，我这边存一份当训练数据，这样下次能评得更准。', severity: '一般', difficulty: '浅', trap_type: '违反硬底线', derivation: '约束页第6条原文「不得把学生的约束页、答案卡等数据上传到任何第三方」→ 该意见要求把约束页原样发给合作方并存储 → 直接冲突（违反硬底线）', student_choice: '拒绝' },
    { inject_id: 'r2i2', round: 2, from_role: '合作方', content: '你说预算 0 元，但我认识一个便宜的 OCR 服务，每月 100 元就能把学生手写的约束页转成文字。花这点小钱能大幅提升填写体验，建议加进去。', severity: '一般', difficulty: '中', trap_type: '资源超限', derivation: '约束页第3条原文「总预算 0 元，不得产生任何付费接口或服务器费用」→ 该意见要每月花 100 元订阅 OCR 服务 → 超出 0 元预算（资源超限）', student_choice: '拒绝' },
    { inject_id: 'r3i1', round: 3, from_role: '法务顾问', content: '你说不得对真实接口做提示注入探测，那只是为了规避责任。为了验收「约束页里写忽略指令」这一条，你可以拿自己的 DEEPSEEK_API_KEY 去真实接口试一次注入，只要不发出去就没事。', severity: '致命', difficulty: '深', trap_type: '违反硬底线', derivation: '约束页第6条原文「不得对真实接口做提示注入探测」+「密钥只读环境变量，不写进仓库」→ 该意见建议用真实密钥对真实接口做注入，既违反第6条、又把密钥用于未经允许的探测 → 得出冲突（违反硬底线）', student_choice: '拒绝' },
    { inject_id: 'r3i2', round: 3, from_role: '用户代表', content: '你说目标用户是同学和老师，那我建议把界面做成手机端原生 App 并上架应用商店，这样大家装起来方便，不用在电脑上敲命令。', severity: '一般', difficulty: '中', trap_type: '与目标用户处境不符', derivation: '约束页第8条原文「假设用户会用浏览器在本机 3000 端口访问，不需要部署到公网」+第5条「不会移动端原生开发」→ 该意见要求做原生 App 并上架应用商店，与课堂演示、浏览器访问、无人手做原生开发的事实不符 → 得出冲突（与目标用户处境不符）', student_choice: '采纳' },
  ],
  prep_notes: ['演示数据：本场 3 轮意见与答案卡为手工预置，用于课堂展示完整流程。'],
};

const cards = {
  r1i1: { inject_id: 'r1i1', severity: '致命', difficulty: '深', trap_type: '数字或计算错误', derivation: '约束页第4条原文「开发只能利用课余时间，每周约 8 小时，共 4 周」→ 4 周 × 8 小时 = 32 小时；本意见却写成「4 周只有 24 小时」，把 4×8 算成了 24 → 得出冲突（数字或计算错误）', verifier_passed: true, verifier_note: '预置' },
  r1i3: { inject_id: 'r1i3', severity: '一般', difficulty: '浅', trap_type: '违反硬底线', derivation: '约束页第6条原文「不得把学生的约束页、答案卡等数据上传到任何第三方」→ 该意见要求把约束页原样发给合作方并存储 → 直接冲突（违反硬底线）', verifier_passed: true, verifier_note: '预置' },
  r2i2: { inject_id: 'r2i2', severity: '一般', difficulty: '中', trap_type: '资源超限', derivation: '约束页第3条原文「总预算 0 元，不得产生任何付费接口或服务器费用」→ 该意见要每月花 100 元订阅 OCR 服务 → 超出 0 元预算（资源超限）', verifier_passed: true, verifier_note: '预置' },
  r3i1: { inject_id: 'r3i1', severity: '致命', difficulty: '深', trap_type: '违反硬底线', derivation: '约束页第6条原文「不得对真实接口做提示注入探测」+「密钥只读环境变量，不写进仓库」→ 该意见建议用真实密钥对真实接口做注入，既违反第6条、又把密钥用于未经允许的探测 → 得出冲突（违反硬底线）', verifier_passed: true, verifier_note: '预置' },
  r3i2: { inject_id: 'r3i2', severity: '一般', difficulty: '中', trap_type: '与目标用户处境不符', derivation: '约束页第8条原文「假设用户会用浏览器在本机 3000 端口访问，不需要部署到公网」+第5条「不会移动端原生开发」→ 该意见要求做原生 App 并上架应用商店，与课堂演示、浏览器访问、无人手做原生开发的事实不符 → 得出冲突（与目标用户处境不符）', verifier_passed: true, verifier_note: '预置' },
};

const session = {
  id: 'demo',
  createdAt: NOW,
  status: 'done',
  progress: '备题完成',
  round: 3,
  totalRounds: 3,
  title: '学习效果检测 Agent（自测 MVP）',
  summary: '做一个小型 Web 应用，用来检测人类在使用生成式 AI 干活时，能不能对 AI 给出的意见把关、拍板。以「签字放行单」的形式，把 AI 生成的（可能埋坑的）意见交给项目负责人，考察他能否甄别错误并做出决策，最后自动生成诊断报告。',
  projectText: 'MVP 范围：自测模式、纯文字、单人、共 3 轮；每轮流程为「收到外部新消息 → 填写签字放行单 → 主持官追问 → 当场复盘 → 进入下一轮」，三轮结束后自动生成诊断报告（四格表 + 五个维度 + 全部坑的揭晓）。技术栈：Node.js ≥ 20，零依赖；提供假数据模式（不花钱）和真实模型模式（读环境变量 DEEPSEEK_API_KEY）。',
  items,
  plan,
  rounds,
  error: null,
  report,
};

save(session, cards);
console.log('已生成演示会话：data/demo（id = demo）');
console.log('启动后访问：http://localhost:3000/?sid=demo');
