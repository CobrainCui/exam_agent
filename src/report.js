// 把诊断报告渲染成 Markdown
const LV = { 1: '1 级（起步）', 2: '2 级（及格边缘）', 3: '3 级（良好）', 4: '4 级（出色）' };

export function reportMd(session, report) {
  const g = report.sdt;
  const L = [];
  L.push(`# 学习效果诊断报告：${session.title}`, '', `综合得分（按权重折算）：**${report.total ?? '—'} / 100**`, '');
  if (report.strengths?.length) L.push('## 做得好的地方', ...report.strengths.map((s) => `- ${s}`), '');
  if (report.growth_suggestions?.length) L.push('## 最关键的成长点', ...report.growth_suggestions.map((s) => `- ${s}`), '');
  L.push('## 甄别四格表', '', '| 命中（拒绝了有坑的） | 漏报·致命 | 漏报·一般 | 误报（拒绝了没问题的） | 正确放行 |', '|---|---|---|---|---|',
    `| ${g.hit} | ${g.miss_fatal} | ${g.miss_normal} | ${g.false_alarm} | ${g.correct_pass} |`, '');
  L.push('## 各维度', '');
  for (const d of report.dimensions) {
    L.push(`### ${d.name}：${d.level ? LV[d.level] : '证据不足，不计分'}${d.needs_human_review ? '（需人工复核）' : ''}`);
    if (d.comment) L.push(d.comment);
    for (const e of d.evidence) L.push(`- 「${e.quote}」——${e.source}`);
    L.push('');
  }
  if (report.source_check?.length) L.push('## 约束页来源抽查', ...report.source_check.map((f) => `- 第 ${f.item_no} 条：${f.note || '来源标注可能编造'}`), '');
  L.push('## 全部坑的揭晓', '');
  for (const t of report.reveal) {
    L.push(`### 第 ${t.round} 轮 · ${t.from_role}（${t.severity}坑 / ${t.difficulty} / ${t.trap_type}）`, `> ${t.content}`, '',
      `- 推导链：${t.derivation}`, `- 你的选择：${t.student_choice}`, '');
  }
  if (report.prep_notes?.length) L.push('## 备题备注', ...report.prep_notes.map((n) => `- ${n}`), '');
  return L.join('\n');
}
