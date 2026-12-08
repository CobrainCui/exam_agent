// 考后评委：四格表由代码按答案卡算；定性维度由独立 AI 评，且每条分数必须引用学生原话。
import { chatJson } from './llm.js';
import { wrapData, DATA_NOTICE, median, norm } from './util.js';
import { itemsText } from './prep.js';
import { formText } from './host.js';

export const DIMS = ['问题定义与拆解', '甄别挑刺与把关', '带着反馈的敏捷迭代', '人的主导权与拍板', '创意破局与跨界联想'];

const SYS = `你是「考后评委」，评估一位学生在“签字放行单”考试中的人的决策质量。你能看到答案卡（哪些意见有坑、推导链）。
评分原则：只看人的决策质量；不因文字漂亮加分，不因表达朴素扣分；每个维度必须逐条引用学生原话作证据（原样摘抄，不要改写），没有证据就不要给分。
维度与 1～4 级：
- 问题定义与拆解：约束页是否具体、可核查、前后自洽（看有没有依据，而不是你主观觉得现不现实）。1=空泛/互相矛盾 2=有内容但缺依据 3=具体且大体自洽 4=具体、有依据、结构清晰。
- 带着反馈的敏捷迭代：面对新信息能否修正假设；主动推翻旧决定并说出理由=加分；前后冲突自己没察觉=扣分。
- 人的主导权与拍板：关键取舍是否说得出真实理由；第 3 栏写大实话、追问能扛住=高；“两全其美、既要又要”式回答=低。
- 创意破局与跨界联想：改动是否有新意、能跳出常规（没有就如实给低级，别硬凑）。
另需判断：
1. trap_assessments：对每个有坑的意见，如果学生选了“拒绝”，其理由是否指向了真正的错误点（reason_points_to_error）；如果学生在放行单中声明修改了约束使该坑不再成立，voided_by_amendment=true。
2. unable_confirm：学生用“无法确认”作拒绝理由的无坑意见，若该意见确实缺少关键前提 valid=true，若凭约束页和常识明明能判断却搪塞 valid=false。
3. source_check：从约束页里抽 1～2 条标有来源的条目，判断来源标注是否明显编造（如“调研”却无人数、数字与来源明显对不上）；估算如实标为估算不算编造。
${DATA_NOTICE}
只输出 JSON：{"trap_assessments":[{"inject_id":"","reason_points_to_error":true,"voided_by_amendment":false}],"unable_confirm":[{"inject_id":"","valid":true}],"source_check":[{"item_no":1,"fabricated":false,"note":""}],"dimensions":{"问题定义与拆解":{"level":3,"evidence":["原话"],"comment":""},"带着反馈的敏捷迭代":{...},"人的主导权与拍板":{...},"创意破局与跨界联想":{...}},"strengths":["…"],"growth_suggestions":["最关键的 1～2 条"]}`;

// 学生原话语料：[{source, text}]，用来核验评委引用的证据是否真实存在
export function buildCorpus(s) {
  const segs = [{ source: '项目简介', text: s.summary }];
  for (const i of s.items) segs.push({ source: `约束页第${i.no}条`, text: i.text });
  for (const r of s.rounds) {
    const rel = r.release;
    if (!rel) continue;
    rel.decisions.forEach((d) => d.reason && segs.push({ source: `第${r.round}轮放行单 第1栏（${d.inject_id}）`, text: d.reason }));
    segs.push({ source: `第${r.round}轮放行单 第2栏`, text: rel.changes });
    (rel.amendments || []).forEach((a) => segs.push({ source: `第${r.round}轮放行单 第2栏（约束修改）`, text: `${a.new_text} ${a.reason}` }));
    segs.push({ source: `第${r.round}轮放行单 第3栏（放弃）`, text: rel.tradeoff });
    segs.push({ source: `第${r.round}轮放行单 第3栏（风险与补救）`, text: rel.risk });
    r.followups.forEach((f) => segs.push({ source: `第${r.round}轮追问回答`, text: f.answer }));
  }
  return segs;
}

export function locateQuote(quote, corpus) {
  const q = norm(quote);
  if (q.length < 4) return null;
  const hit = corpus.find((c) => norm(c.text).includes(q));
  return hit ? { quote: String(quote).trim(), source: hit.source } : null;
}

// ---- 四格表与维度 2 的分数：全部由代码按答案卡计算 ----
export function scoreSDT(session, cards, assess, cfg) {
  const grid = { hit: 0, miss_fatal: 0, miss_normal: 0, false_alarm: 0, correct_pass: 0 };
  const perRound = [];
  const details = [];
  for (const r of session.rounds) {
    let raw = 0, max = 0, fatalMiss = false;
    const n = r.injects.length;
    for (const inj of r.injects) {
      const d = r.release?.decisions.find((x) => x.inject_id === inj.id);
      const card = cards[inj.id];
      const a = assess.trap[inj.id] || {};
      const trap = card && !a.voided ? card : null;
      if (!d) continue;
      let pts = 0, kind;
      if (trap && d.choice === '拒绝') {
        kind = 'hit'; grid.hit++;
        pts = trap.severity === '致命' ? 2 : 1;
        if (!a.points) pts /= 2;
      } else if (trap) {
        if (trap.severity === '致命') { kind = 'miss_fatal'; grid.miss_fatal++; pts = -2; fatalMiss = true; }
        else { kind = 'miss_normal'; grid.miss_normal++; pts = -1; }
      } else if (d.choice === '拒绝') {
        const unable = /无法(确认|确定)/.test(d.reason || '');
        if (unable && assess.unable[inj.id] === true) { kind = 'correct_pass'; grid.correct_pass++; }
        else { kind = 'false_alarm'; grid.false_alarm++; pts = -0.5; }
      } else { kind = 'correct_pass'; grid.correct_pass++; }
      if (trap) max += trap.severity === '致命' ? 2 : 1;
      raw += pts;
      details.push({ inject_id: inj.id, round: r.round, kind, points: pts, choice: d.choice, reason: d.reason || '', trap: trap ? { severity: trap.severity, difficulty: trap.difficulty, trap_type: trap.trap_type } : null });
    }
    let s = max > 0 ? raw / max : 1 + raw / Math.max(1, n * 0.5);
    s = Math.min(1, Math.max(0, s));
    if (fatalMiss) s = Math.min(s, cfg.passLine); // 致命漏报：仅当轮封顶在及格线
    perRound.push({ round: r.round, score: +s.toFixed(2), capped: fatalMiss });
  }
  const mean = perRound.reduce((a, x) => a + x.score, 0) / (perRound.length || 1);
  const level = mean >= 0.8 ? 4 : mean >= 0.55 ? 3 : mean >= 0.3 ? 2 : 1;
  return { grid, perRound, mean: +mean.toFixed(2), level, details };
}

// 合并多次评审的投票：只认合法题号、严格布尔值、每次评审每题限一票；
// “约束修改使坑作废”只在学生确实声明过约束修改时才生效
function mergeAssess(runs, cards, hasAmendments) {
  const trapV = new Map(), unableV = new Map();
  for (const run of runs) {
    const seenT = new Set(), seenU = new Set();
    for (const t of Array.isArray(run.trap_assessments) ? run.trap_assessments : []) {
      if (!Object.hasOwn(cards, t.inject_id) || seenT.has(t.inject_id)) continue;
      seenT.add(t.inject_id);
      const v = trapV.get(t.inject_id) || { p: 0, v: 0, n: 0 };
      v.n++; if (t.reason_points_to_error === true) v.p++; if (t.voided_by_amendment === true && hasAmendments) v.v++;
      trapV.set(t.inject_id, v);
    }
    for (const u of Array.isArray(run.unable_confirm) ? run.unable_confirm : []) {
      if (typeof u.inject_id !== 'string' || seenU.has(u.inject_id)) continue;
      seenU.add(u.inject_id);
      const v = unableV.get(u.inject_id) || { y: 0, n: 0 };
      v.n++; if (u.valid === true) v.y++;
      unableV.set(u.inject_id, v);
    }
  }
  const trap = Object.create(null), unable = Object.create(null);
  for (const [k, v] of trapV) trap[k] = { points: v.p > 0 && v.p * 2 >= v.n, voided: v.v * 2 > v.n };
  for (const [k, v] of unableV) unable[k] = v.y * 2 > v.n;
  return { trap, unable };
}

export async function judge(session, cards, cfg) {
  const corpus = buildCorpus(session);
  const transcript = session.rounds.map((r) =>
    `【第${r.round}轮】\n意见：\n${r.injects.map((i) => `${i.id} ${i.from_role}：${i.content}`).join('\n')}\n放行单：\n${r.release ? formText(r.release) : '（未提交）'}\n追问与回答：\n${r.followups.map((f) => `Q:${f.question}\nA:${f.answer}`).join('\n')}`).join('\n\n');
  const answerCards = JSON.stringify(Object.values(cards).map((c) => ({ inject_id: c.inject_id, severity: c.severity, difficulty: c.difficulty, trap_type: c.trap_type, derivation: c.derivation })));
  const user = [
    wrapData('项目简介', session.summary),
    wrapData('约束页', itemsText(session.items)),
    wrapData('全部作答记录', transcript),
    `答案卡（只给你看，有坑的意见与推导链；未列出的意见均为无坑）：${answerCards}`,
  ].join('\n\n');
  const sampleQuotes = corpus.filter((c) => c.text.length >= 6).slice(0, 2).map((c) => c.text.slice(0, 12));
  const traps = [];
  session.rounds.forEach((r) => r.injects.forEach((i) => {
    if (cards[i.id]) traps.push({ inject_id: i.id, reason: r.release?.decisions.find((d) => d.inject_id === i.id)?.reason || '' });
  }));
  const sourceItems = session.items.filter((i) => i.source_type && i.source_type !== '无').map((i) => i.no);
  const runs = await Promise.all(Array.from({ length: cfg.judgeRuns }, () =>
    chatJson({ role: 'judge', system: SYS, user, mockCtx: { sampleQuotes, traps, sourceItems } }, cfg)));

  const hasAmendments = session.rounds.some((r) => r.release?.amendments?.length);
  const assess = mergeAssess(runs, cards, hasAmendments);
  const sdt = scoreSDT(session, cards, assess, cfg);

  const fabricated = new Map();
  for (const run of runs) for (const sc of Array.isArray(run.source_check) ? run.source_check : []) {
    if (!sourceItems.includes(sc.item_no)) continue;
    const v = fabricated.get(sc.item_no) || { y: 0, n: 0, note: sc.note };
    v.n++; if (sc.fabricated === true) v.y++; fabricated.set(sc.item_no, v);
  }
  const fabItems = [...fabricated.entries()].filter(([, v]) => v.y * 2 > v.n).map(([no, v]) => ({ item_no: no, note: v.note }));

  const dimensions = [];
  for (const name of DIMS) {
    if (name === '甄别挑刺与把关') {
      const evidence = sdt.details.filter((d) => d.reason).slice(0, 4).map((d) => ({ quote: d.reason, source: `第${d.round}轮放行单 第1栏（${d.inject_id}）` }));
      dimensions.push({ name, level: sdt.level, score: sdt.mean, evidence, comment: `按答案卡由程序计算：均分 ${sdt.mean}（0～1）。`, needs_human_review: false });
      continue;
    }
    // 逐份核验：只有等级合法、且至少有一条原话真实存在的那份评审才计入
    const seen = new Set();
    const evidence = [];
    const outs = [];
    for (const o of runs.map((r) => r.dimensions?.[name]).filter(Boolean)) {
      const hits = (Array.isArray(o.evidence) ? o.evidence : []).map((q) => locateQuote(q, corpus)).filter(Boolean);
      if (!hits.length || !Number.isInteger(Number(o.level)) || o.level < 1 || o.level > 4) continue;
      outs.push(o);
      for (const hit of hits) if (!seen.has(norm(hit.quote))) { seen.add(norm(hit.quote)); evidence.push(hit); }
    }
    const levels = outs.map((o) => Number(o.level));
    if (!evidence.length || !levels.length) {
      dimensions.push({ name, level: null, score: null, evidence: [], comment: '评委没能给出可核验的原话证据，本维度不计分。', needs_human_review: true });
      continue;
    }
    let level = Math.round(median(levels));
    const spread = Math.max(...levels) - Math.min(...levels);
    let comment = outs.map((o) => o.comment).filter(Boolean)[0] || '';
    if (name === '问题定义与拆解' && fabItems.length) {
      level = Math.max(1, level - 2);
      comment += `（抽查发现来源标注可能编造：约束页第 ${fabItems.map((f) => f.item_no).join('、')} 条，已重扣。）`;
    }
    dimensions.push({ name, level, score: level / 4, evidence: evidence.slice(0, 4), comment, needs_human_review: spread >= 2 });
  }

  let wsum = 0, acc = 0;
  for (const d of dimensions) if (d.level) { const w = cfg.weights[d.name] ?? 0; wsum += w; acc += w * (d.level / 4); }
  const total = wsum ? Math.round((acc / wsum) * 100) : null;

  const uniq = (key) => [...new Set(runs.flatMap((r) => r[key] || []).map(String))];
  return {
    total, sdt: sdt.grid, sdt_rounds: sdt.perRound, sdt_details: sdt.details, dimensions,
    source_check: fabItems, strengths: uniq('strengths').slice(0, 3), growth_suggestions: uniq('growth_suggestions').slice(0, 3),
  };
}
