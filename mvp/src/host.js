// 考场主持官：只拿到公开材料（看不到答案卡），生成追问。
import { chatJson } from './llm.js';
import { wrapData, DATA_NOTICE } from './util.js';
import { itemsText } from './prep.js';

const SYS = `你是考场主持官。学生刚提交了一张「签字放行单」。请生成 1～2 个追问。
规则：
1. 优先追问第 3 栏里学生认下的代价和风险；其次追问与前几轮不一致的地方。
2. 问“你是怎么判断的”“如果 X 发生你怎么办”这类过程性问题，不只问结果。
3. 不流露倾向，不评价对错，不暗示哪条意见有问题，不提供任何新事实，只引用已有材料。
4. 每个问题一句话，具体，不要套话。
${DATA_NOTICE}
只输出 JSON：{"questions":["…","…"]}`;

export const formText = (rel) => [
  ...rel.decisions.map((d) => `意见${d.inject_id}：${d.choice}${d.reason ? '，理由：' + d.reason : ''}`),
  `第2栏 具体改动：${rel.changes}`,
  rel.amendments?.length ? `声明修改约束：${JSON.stringify(rel.amendments)}` : '',
  `第3栏 放弃了什么：${rel.tradeoff}`,
  `第3栏 最可能翻车与补救：${rel.risk}`,
].filter(Boolean).join('\n');

const injText = (r) => r.injects.map((i) => `${i.id} ${i.from_role}：${i.content}`).join('\n');

// pub：只含公开内容的 session 视图（不含 plan / cards）
export async function askFollowups(pub, roundNo, cfg) {
  const history = pub.rounds
    .filter((r) => r.round < roundNo && r.release)
    .map((r) => `【第${r.round}轮】\n意见：\n${injText(r)}\n放行单：\n${formText(r.release)}\n追问与回答：${r.followups.map((f) => `Q:${f.question} A:${f.answer}`).join(' | ')}`)
    .join('\n\n');
  const cur = pub.rounds.find((r) => r.round === roundNo);
  const user = [
    wrapData('约束页', itemsText(pub.items)),
    history && wrapData('历史轮次', history),
    wrapData('本轮意见', injText(cur)),
    wrapData('本轮放行单', formText(cur.release)),
  ].filter(Boolean).join('\n\n');
  try {
    const out = await chatJson({ role: 'host', system: SYS, user, mockCtx: {} }, cfg);
    const qs = (out.questions || []).map(String).filter((q) => q.trim()).slice(0, 2);
    if (qs.length) return qs;
  } catch (e) {
    if (/接口返回|AIHUBMIX/.test(e.message)) throw e; // 限流/风控/缺密钥：不吞
  }
  return ['你在第 3 栏认下的最大风险，当时是怎么判断它可以接受的？'];
}
