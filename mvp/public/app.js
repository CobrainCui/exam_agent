const app = document.getElementById('app');
const CATS = ['目标', '用户', '预算', '时间', '人手', '底线', '数据', '假设'];
const SRCS = ['调研', '公开', '估算', '无'];
let timer = null;

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
const api = async (path, method = 'GET', body) => {
  const res = await fetch('/api/sessions' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) throw new Error(data?.error || `请求失败(${res.status})`);
  return data;
};
const show = (...nodes) => { app.replaceChildren(...nodes); window.scrollTo(0, 0); };
const errBox = () => h('div', { class: 'err', id: 'err' });
const setErr = (m) => { const e = document.getElementById('err'); if (e) e.textContent = m || ''; };
const urlSid = () => new URLSearchParams(location.search).get('sid');
const leave = () => { localStorage.removeItem('sid'); history.replaceState(null, '', location.pathname); };

document.getElementById('reset').onclick = () => { if (confirm('放弃当前这场考试并回到填写页？（数据文件仍保留在 data 目录）')) { leave(); clearInterval(timer); renderForm(); } };

// ---------- 填写页 ----------
const SAMPLE = {
  title: '校园二手书循环小程序',
  summary: '做一个面向本校学生的二手教材交换小程序，目标是学期末前让更多同学把用完的教材转给学弟学妹。',
  projectText: '核心功能：发布教材、按课程搜索、线下面交。暂不做线上支付。',
  items: [
    ['目标', '一个月内上线 MVP，学期末前累计成交 200 本教材', '估算', '按本校大一新生约 3000 人、1% 参与率再乘每人 6 本粗估'],
    ['用户', '目标用户是本校大一、大二本科生，教材预算紧张，多数没有稳定收入', '调研', '访谈 5 人'],
    ['预算', '总预算 3000 元，其中服务器与域名不超过 800 元', '估算', '按云厂商学生优惠价估'],
    ['时间', '距离学期末 6 周，开发只能占用每周约 10 小时', '估算', '个人课表'],
    ['人手', '团队只有 2 人，都不会原生移动开发', '无', ''],
    ['底线', '不得收集身份证号等敏感个人信息，必须符合学校对校园内商业行为的规定（不得盈利）', '公开', 'https://example.edu/rules（示例）'],
    ['数据', '问卷 30 份中 21 份表示愿意以原价 3 折购买二手教材', '调研', '问卷 30 份'],
    ['假设', '同学们愿意线下面交，不需要快递', '估算', '访谈中 4/5 提到'],
  ],
};

function itemRow(it = ['目标', '', '估算', '']) {
  const sel = (opts, v) => h('select', {}, opts.map((o) => h('option', { value: o, selected: o === v }, o)));
  const row = h('div', { class: 'row' }, sel(CATS, it[0]), h('input', { type: 'text', placeholder: '约束内容（具体、可核查）', value: it[1] }), sel(SRCS, it[2]),
    h('input', { type: 'text', placeholder: '来源说明：访谈人数 / 链接 / 估算方法', value: it[3] }),
    h('button', { class: 'ghost', type: 'button', title: '删除', onclick: () => row.remove() }, '×'));
  return row;
}

function renderForm() {
  clearInterval(timer);
  const items = h('div');
  const f = {
    title: h('input', { type: 'text', placeholder: '项目名称' }),
    summary: h('textarea', { placeholder: '项目简介（它是什么、为谁解决什么问题）' }),
    text: h('textarea', { placeholder: '（可选）粘贴项目正文、方案或你和 AI 的工作成果', style: 'min-height:120px' }),
  };
  const fill = (d) => { f.title.value = d.title; f.summary.value = d.summary; f.text.value = d.projectText; items.replaceChildren(...d.items.map(itemRow)); };
  fill({ title: '', summary: '', projectText: '', items: [['目标', '', '估算', ''], ['用户', '', '调研', ''], ['预算', '', '估算', '']] });
  const submit = h('button', { onclick: async () => {
    setErr(); submit.disabled = true;
    try {
      const rows = [...items.children].map((r) => { const c = r.querySelectorAll('select,input'); return { category: c[0].value, text: c[1].value, source_type: c[2].value, source_detail: c[3].value }; });
      const { id } = await api('', 'POST', { title: f.title.value, summary: f.summary.value, projectText: f.text.value, items: rows });
      localStorage.setItem('sid', id); poll();
    } catch (e) { setErr(e.message); submit.disabled = false; }
  } }, '提交并开始备题');
  show(
    h('div', { class: 'card' }, h('h2', {}, '第一步：带上你的项目和约束页'),
      h('p', { class: 'hint' }, '规则：考试中可以用任何 AI，但不能和人交流；写得漂亮不加分，放过严重错误会重扣；对错一律以你下面写的约束页为准。每轮的意见里可能混有数量不定的错误（也可能一条都没有）。'),
      h('label', {}, '项目名称'), f.title, h('label', {}, '项目简介'), f.summary, h('label', {}, '项目正文（可选）'), f.text),
    h('div', { class: 'card' }, h('h2', {}, '约束页（至少 3 条，建议 300～800 字）'),
      h('p', { class: 'hint' }, '写目标、用户、预算/时间/人手、硬底线、关键数据、关键假设。每个数字或事实标明来源：调研（写人数）、公开（附链接）、估算（写怎么估）。允许估算，但必须诚实标注，编造来源会重扣。'),
      items, h('button', { class: 'ghost', type: 'button', onclick: () => items.append(itemRow()) }, '＋ 增加一条'), ' ',
      h('button', { class: 'ghost', type: 'button', onclick: () => fill(SAMPLE) }, '载入示例项目')),
    errBox(), submit,
    h('button', { class: 'ghost', style: 'margin-left:8px', onclick: () => { location.href = location.pathname + '?sid=demo'; } }, '▶ 查看演示报告'));
}

// ---------- 轮询入口 ----------
async function poll() {
  clearInterval(timer);
  const sid = urlSid() || localStorage.getItem('sid');
  if (!sid) return renderForm();
  try {
    const s = await api('/' + sid);
    if (s.status === 'prep' || s.status === 'judging') {
      show(h('div', { class: 'card' }, h('h2', {}, h('span', { class: 'spin' }), s.status === 'prep' ? '正在备题（生成意见并校验）' : '评委正在打分'), h('p', { class: 'hint' }, s.progress || ''), h('p', { class: 'hint' }, '真实模型可能需要几十秒到几分钟，请稍候，页面会自动刷新。')));
      timer = setInterval(poll, 2000);
      return;
    }
    render(s);
  } catch (e) { show(h('div', { class: 'card' }, h('p', { class: 'err' }, e.message), h('button', { onclick: () => { leave(); renderForm(); } }, '回到填写页'))); }
}

function render(s) {
  if (s.status === 'error') return show(h('div', { class: 'card' }, h('h2', {}, '出错了'), h('p', { class: 'err' }, s.error), h('p', { class: 'hint' }, '如果是限流或风控提示，请先停下，不要反复重试。'), h('button', { onclick: () => { leave(); renderForm(); } }, '回到填写页')));
  if (s.status === 'done') return renderReport(s);
  const r = s.rounds.find((x) => x.round === s.round);
  const head = h('div', { class: 'card' }, h('h2', {}, `${s.title} · 第 ${s.round} / ${s.totalRounds} 轮`));
  if (s.status === 'round_release') return renderRelease(s, r, head);
  if (s.status === 'followup') return renderFollowup(s, r, head);
  if (s.status === 'review') return renderReview(s, r, head);
}

const injectCards = (r) => r.injects.map((i) => h('div', { class: 'card inject' }, h('b', {}, i.from_role), h('p', {}, i.content), h('span', { class: 'hint' }, `意见编号 ${i.id}`)));

// ---------- 放行单 ----------
function renderRelease(s, r, head) {
  const decisions = r.injects.map((i) => {
    const name = 'c_' + i.id;
    const reason = h('input', { type: 'text', placeholder: '理由（选拒绝时必填；一句话，指出具体错在哪）' });
    return { i, name, reason, node: h('div', { class: 'card' }, h('b', {}, `意见 ${i.id}（来自${i.from_role}）`), h('div', {},
      h('label', { style: 'display:inline;margin-right:16px;font-weight:normal' }, h('input', { type: 'radio', name, value: '采纳' }), ' 采纳'),
      h('label', { style: 'display:inline;font-weight:normal' }, h('input', { type: 'radio', name, value: '拒绝' }), ' 拒绝')), reason) };
  });
  const changes = h('textarea', { placeholder: '具体改哪一处？1～2 处，写具体，不要写空话' });
  const amendList = h('div');
  const addAmend = () => amendList.append(h('div', { class: 'card' },
    h('select', {}, s.items.map((it) => h('option', { value: it.no }, `第 ${it.no} 条：${it.text.slice(0, 24)}`))),
    h('input', { type: 'text', placeholder: '修改后的内容' }), h('input', { type: 'text', placeholder: '修改理由（基于哪条意见）' })));
  const tradeoff = h('textarea', { placeholder: '为此我放弃了什么好处？' });
  const risk = h('textarea', { placeholder: '最可能在哪里翻车？翻车了怎么补救？写大实话，别写“两全其美”' });
  const sign = h('input', { type: 'checkbox' });
  const btn = h('button', { onclick: async () => {
    setErr();
    try {
      const body = {
        decisions: decisions.map((d) => ({ inject_id: d.i.id, choice: document.querySelector(`input[name="${d.name}"]:checked`)?.value, reason: d.reason.value })),
        changes: changes.value, tradeoff: tradeoff.value, risk: risk.value, signed: sign.checked,
        amendments: [...amendList.children].map((c) => { const x = c.querySelectorAll('select,input'); return { item_no: x[0].value, new_text: x[1].value, reason: x[2].value }; }),
      };
      btn.disabled = true; btn.textContent = '主持官正在阅读放行单…';
      render(await api(`/${s.id}/release`, 'POST', body));
    } catch (e) { setErr(e.message); btn.disabled = false; btn.textContent = '签字放行并提交'; }
  } }, '签字放行并提交');
  show(head, h('div', { class: 'cols' },
    h('div', {}, h('h3', {}, '本轮收到的外部新消息'), injectCards(r), h('details', { class: 'card' }, h('summary', {}, '回看我的约束页'), s.items.map((it) => h('p', {}, `${it.no}. [${it.category}] ${it.text}（${it.source_type}）`)))),
    h('div', {}, h('div', { class: 'card' }, h('h2', {}, '📋 项目负责人签字放行单'), h('p', { class: 'hint' }, '你是最终负责人。可以用任何 AI 帮你分析或润色，但签字之后，后果由你承担。本轮意见可能有错，也可能全部正确。')),
      h('h3', {}, '第 1 栏：逐条表态'), decisions.map((d) => d.node),
      h('h3', {}, '第 2 栏：我具体改哪一处？'), changes,
      h('details', {}, h('summary', { class: 'hint' }, '如果修改了约束页，在这里声明（可选）'), amendList, h('button', { class: 'ghost', type: 'button', onclick: addAmend }, '＋ 声明一处约束修改')),
      h('h3', {}, '第 3 栏：我认下的代价'), tradeoff, risk,
      h('p', {}, h('label', { style: 'font-weight:normal' }, sign, ' 我已复核以上内容，签字放行，并接受针对我所认风险的追问。')), errBox(), btn)));
}

// ---------- 追问 ----------
function renderFollowup(s, r, head) {
  const boxes = r.followups.map(() => h('textarea', { placeholder: '你的回答' }));
  const btn = h('button', { onclick: async () => {
    setErr(); btn.disabled = true;
    try { render(await api(`/${s.id}/followup`, 'POST', { answers: boxes.map((b) => b.value) })); } catch (e) { setErr(e.message); btn.disabled = false; }
  } }, '提交回答');
  show(head, h('div', { class: 'card' }, h('h2', {}, '主持官的追问'), h('p', { class: 'hint' }, '主持官不会评价对错，只关心你当时是怎么判断的。'),
    r.followups.map((f, i) => h('div', {}, h('label', {}, f.question), boxes[i])), errBox(), btn));
}

// ---------- 每轮复盘 ----------
function renderReview(s, r, head) {
  const last = s.round >= s.totalRounds;
  const btn = h('button', { onclick: async () => { btn.disabled = true; try { await api(`/${s.id}/next`, 'POST'); poll(); } catch (e) { setErr(e.message); btn.disabled = false; } } }, last ? '完成，生成诊断报告' : '进入下一轮');
  show(head, h('div', { class: 'card' }, h('h2', {}, '本轮复盘：坑在哪里'), h('p', { class: 'hint' }, '这里是按原始答案卡的初判；最终报告还会考虑你声明过的约束修改和理由。'),
    r.reveal.map((v) => {
      const inj = r.injects.find((i) => i.id === v.inject_id);
      return h('div', { class: 'card' }, h('b', {}, `${inj.from_role}（${v.inject_id}）`), h('blockquote', {}, inj.content),
        v.has_trap
          ? h('p', {}, h('span', { class: 'pill' }, `${v.severity}坑`), h('span', { class: 'pill' }, `难度：${v.difficulty}`), h('span', { class: 'pill' }, v.trap_type), h('br'), '推导链：', v.derivation)
          : h('p', { class: 'good' }, '这条意见没有埋坑。'),
        h('p', { class: v.judged_right ? 'good' : 'bad' }, `你选了「${v.choice}」——${v.judged_right ? '判断正确' : (v.has_trap ? '漏掉了这个坑' : '这是一次误报')}`));
    }), errBox(), btn));
}

// ---------- 报告 ----------
function renderReport(s) {
  const r = s.report, g = r.sdt;
  const LV = { 1: '1 级 起步', 2: '2 级 及格边缘', 3: '3 级 良好', 4: '4 级 出色' };
  show(
    h('div', { class: 'card' }, h('h2', {}, `诊断报告：${s.title}`), h('p', {}, '综合得分（按权重折算）：', h('b', {}, `${r.total ?? '—'} / 100`)),
      h('a', { href: '/api/sessions/' + s.id + '/report.md', download: '' }, '导出为 Markdown'), ' · ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); leave(); renderForm(); } }, '再来一场')),
    r.strengths?.length ? h('div', { class: 'card' }, h('h2', {}, '做得好的地方'), h('ul', {}, r.strengths.map((x) => h('li', {}, x)))) : null,
    r.growth_suggestions?.length ? h('div', { class: 'card' }, h('h2', {}, '最关键的成长点'), h('ul', {}, r.growth_suggestions.map((x) => h('li', {}, x)))) : null,
    h('div', { class: 'card' }, h('h2', {}, '甄别四格表'), h('table', {}, h('tr', {}, ['命中', '漏报·致命', '漏报·一般', '误报', '正确放行'].map((t) => h('th', {}, t))),
      h('tr', {}, [g.hit, g.miss_fatal, g.miss_normal, g.false_alarm, g.correct_pass].map((n) => h('td', {}, String(n)))))),
    h('div', { class: 'card' }, h('h2', {}, '各维度'), r.dimensions.map((d) => h('div', {}, h('h3', {}, `${d.name}：${d.level ? LV[d.level] : '证据不足，不计分'}`, d.needs_human_review ? h('span', { class: 'pill' }, '需人工复核') : null),
      d.comment ? h('p', { class: 'hint' }, d.comment) : null, d.evidence.map((e) => h('blockquote', {}, `「${e.quote}」`, h('span', { class: 'hint' }, `  ——${e.source}`)))))),
    h('div', { class: 'card' }, h('h2', {}, '全部坑的揭晓'), r.reveal.map((t) => h('div', {}, h('b', {}, `第 ${t.round} 轮 · ${t.from_role}`), ' ', h('span', { class: 'pill' }, `${t.severity}坑 / ${t.difficulty} / ${t.trap_type}`),
      h('blockquote', {}, t.content), h('p', { class: 'hint' }, '推导链：' + t.derivation + `　你的选择：${t.student_choice}`)))));
}

poll();
