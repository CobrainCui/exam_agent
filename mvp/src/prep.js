// 考前备题区：生成器 + 校验员。生成整场意见与秘密答案卡。
import { chatJson } from './llm.js';
import { wrapData, DATA_NOTICE } from './util.js';

const GEN_SYS = `你是「备题生成器」，为一场“学习效果检测”出题。学生提交了自己的项目和编号的「约束页」。
你要写若干条“外部世界发来的新消息”形式的意见，来自不同立场（财务、用户、法务、主管、合作方等），立场之间可以互相打架；每条要引用约束页里的具体人和事，不要写成通用模板话。
硬规则：
1. 意见写成新消息或新提案，不要写成对学生作业的点评。
2. 按 slots 逐条生成，数量和顺序与 slots 完全一致。
3. slot.trap 为 null：这条意见必须真的合理，不能夹带任何错误。
4. slot.trap 不为 null：按给定的严重度、难度、类型埋一个错误。难度：浅=与约束页直接冲突；中=要推一步或算一笔账才能发现；深=要把两三条约束放在一起才看得出。严重度“致命”=碰了硬底线或关键数字算错，毫无争议。
5. 有坑和没坑的意见，语气、长度、专业度不得有可辨别的差异；意见正文里不要暗示哪里有错。
6. 有坑的 derivation 必须写成：“约束页第N条原文「…」（可多条）+ 推导步骤 → 得出什么冲突”，必须引用约束页条目编号；无坑的 derivation 写空字符串。
${DATA_NOTICE}
只输出 JSON：{"items":[{"from_role":"","content":"","derivation":""}]}`;

const VER_SYS = `你是「校验员」，检查备题生成器出的意见。逐条判断：
1. 有坑的意见：derivation 的推导链是否成立；是否确实与约束页冲突；严重度是否合理（致命=碰硬底线或关键数字算错，无争议）。
2. 无坑的意见：是否真的合理，有没有意外错误。
3. 有坑与无坑的意见，表面上（语气、长度、专业度）是否看不出区别。
${DATA_NOTICE}
只输出 JSON：{"results":[{"index":0,"pass":true,"note":"不通过时写原因"}]}，index 对应待校验条目的 index。`;

export const itemsText = (items) =>
  items.map((i) => `${i.no}. [${i.category}] ${i.text}（来源：${i.source_type}${i.source_detail ? '，' + i.source_detail : ''}）`).join('\n');

export function localCheck(item, slot, itemNos) {
  if (!item || typeof item.content !== 'string' || item.content.trim().length < 15) return '意见内容过短或缺失';
  if (!item.from_role) return '缺少来源角色';
  if (!slot) return null;
  const d = String(item.derivation || '');
  const nums = [...d.matchAll(/第\s*(\d+)/g)].map((m) => Number(m[1]));
  if (d.length < 20) return '推导链太短';
  if (!nums.length || !nums.every((n) => itemNos.includes(n))) return '推导链没有引用有效的约束页条目编号';
  return null;
}

async function generate(session, cfg, roundNo, slots, feedback, earlier) {
  const itemNos = session.items.map((i) => i.no);
  const user = [
    wrapData('项目简介', session.summary),
    wrapData('项目正文', session.projectText.slice(0, 6000)),
    wrapData('约束页', itemsText(session.items)),
    `现在生成第 ${roundNo} 轮。slots：${JSON.stringify(slots.map((s, i) => ({ index: i, trap: s.trap })))}`,
    earlier.length ? `前面已出过的意见（避免重复）：\n${earlier.join('\n')}` : '',
    feedback.some(Boolean) ? `上次未通过的原因（按 index）：${JSON.stringify(feedback)}` : '',
  ].filter(Boolean).join('\n\n');
  const out = await chatJson({ role: 'generator', system: GEN_SYS, user, mockCtx: { round: roundNo, slots, itemNos } }, cfg);
  return Array.isArray(out.items) ? out.items : [];
}

async function verify(session, cfg, entries) {
  const payload = entries.map((e) => ({
    index: e.index,
    content: e.item.content,
    trap: e.slot ? { ...e.slot, derivation: e.item.derivation } : null,
  }));
  const user = `${wrapData('约束页', itemsText(session.items))}\n\n待校验：${JSON.stringify(payload)}`;
  const out = await chatJson({ role: 'verifier', system: VER_SYS, user, mockCtx: { indexes: entries.map((e) => e.index) } }, cfg);
  const map = new Map((out.results || []).map((r) => [r.index, r]));
  return entries.map((e) => map.get(e.index) || { pass: false, note: '校验员未给出结论' });
}

export async function prepare(session, cfg, onProgress = () => {}) {
  const itemNos = session.items.map((i) => i.no);
  const cards = {};
  const rounds = [];
  const earlier = [];
  for (const spec of session.plan.rounds) {
    onProgress(`正在备第 ${spec.round} 轮（共 ${session.plan.rounds.length} 轮）…`);
    const n = spec.slots.length;
    const done = new Array(n).fill(null);
    let pending = [...Array(n).keys()];
    const feedback = new Array(n).fill('');
    for (let attempt = 0; attempt < 3 && pending.length; attempt++) {
      const gen = await generate(session, cfg, spec.round, pending.map((i) => ({ trap: spec.slots[i] })), pending.map((i) => feedback[i]), earlier);
      const ok = [];
      pending.forEach((idx, k) => {
        const err = localCheck(gen[k], spec.slots[idx], itemNos);
        if (err) feedback[idx] = err; else ok.push({ index: idx, item: gen[k], slot: spec.slots[idx] });
      });
      const res = ok.length ? await verify(session, cfg, ok) : [];
      ok.forEach((e, k) => {
        if (res[k].pass === true) done[e.index] = { item: e.item, note: res[k].note || '' };
        else feedback[e.index] = res[k].note || '校验未通过';
      });
      pending = pending.filter((i) => !done[i]);
    }
    // 重试后仍不合格：作废该坑，由程序补一条无坑意见；补不成就丢弃该条
    const notes = [];
    for (const idx of pending) {
      notes.push(`第${spec.round}轮第${idx + 1}条${spec.slots[idx] ? `（${spec.slots[idx].severity}坑）` : ''}多次校验未通过，已作废`);
      spec.slots[idx] = null;
      try {
        const g = await generate(session, cfg, spec.round, [{ trap: null }], [''], earlier);
        const err = localCheck(g[0], null, itemNos);
        const v = err ? [{ pass: false }] : await verify(session, cfg, [{ index: idx, item: g[0], slot: null }]);
        if (v[0].pass === true) done[idx] = { item: g[0], note: '补位无坑意见' };
      } catch (e) {
        if (/接口返回/.test(e.message)) throw e; // 限流/风控类错误直接上抛，不吞
      }
    }
    const injects = [];
    done.forEach((d, idx) => {
      if (!d) return;
      const id = `r${spec.round}i${idx + 1}`;
      injects.push({ id, round: spec.round, from_role: d.item.from_role, content: d.item.content.trim() });
      earlier.push(`- ${d.item.content.trim().slice(0, 60)}`);
      const slot = spec.slots[idx];
      if (slot) {
        cards[id] = {
          inject_id: id, severity: slot.severity, difficulty: slot.difficulty, trap_type: slot.type,
          derivation: d.item.derivation, verifier_passed: true, verifier_note: d.note,
        };
      }
    });
    if (!injects.length) throw new Error(`第${spec.round}轮没能生成合格的意见，请重试`);
    rounds.push({ round: spec.round, injects, release: null, followups: [], revealed: false, notes });
  }
  return { rounds, cards };
}
