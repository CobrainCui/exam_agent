// 引擎：把管家、备题区、主持官、评委串起来。server.js 只做 HTTP 转发。
import fs from 'node:fs';
import { makePlan, transition } from './steward.js';
import { prepare } from './prep.js';
import { askFollowups } from './host.js';
import { judge } from './judge.js';
import { save, load, newId } from './store.js';

export const loadConfig = () => JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const CATS = ['目标', '用户', '预算', '时间', '人手', '底线', '数据', '假设'];
const SRC = ['调研', '公开', '估算', '无'];
const str = (v, max = 4000) => String(v ?? '').trim().slice(0, max);
const bad = (m) => Object.assign(new Error(m), { status: 400 });

const get = (id) => {
  const r = load(id);
  if (!r) throw Object.assign(new Error('找不到这场考试'), { status: 404 });
  return r;
};

export function createSession(input, cfg = loadConfig(), rng = Math.random) {
  const items = (input.items || []).map((it, i) => ({
    no: i + 1, category: CATS.includes(it.category) ? it.category : '数据', text: str(it.text, 600),
    source_type: SRC.includes(it.source_type) ? it.source_type : '无', source_detail: str(it.source_detail, 300),
  })).filter((it) => it.text);
  if (items.length < 3) throw bad('约束页至少要写 3 条');
  if (!str(input.summary)) throw bad('请填写项目简介');
  const s = {
    id: newId(), createdAt: new Date().toISOString(), status: 'prep', progress: '排队中…', round: 1, totalRounds: cfg.rounds,
    title: str(input.title, 100) || '我的项目', summary: str(input.summary, 3000), projectText: str(input.projectText, 20000),
    items, plan: makePlan(cfg, rng), rounds: [], error: null, report: null,
  };
  save(s, {});
  return s.id;
}

function fail(id, e) {
  try {
    const { session, cards } = get(id);
    session.status = 'error'; session.error = e.message; save(session, cards);
  } catch { /* ignore */ }
}

export async function runPrep(id, cfg) {
  try {
    cfg ??= loadConfig();
    const { session } = get(id);
    const { rounds, cards } = await prepare(session, cfg, (p) => { session.progress = p; save(session, {}); });
    session.rounds = rounds;
    session.progress = '备题完成';
    transition(session, 'round_release');
    save(session, cards);
  } catch (e) { fail(id, e); }
}

// 公开视图：不含 plan 与答案卡；只有已复盘的轮次才带揭晓信息
export function publicView(id) {
  const { session, cards } = get(id);
  const { plan, report, ...rest } = session;
  void plan;
  // 复盘里的对错是“按原始答案卡的初判”，终评还会考虑约束修改与有效的“无法确认”
  const rounds = session.rounds.filter((r) => r.round <= session.round).map((r) => {
    const out = { round: r.round, injects: r.injects, release: r.release, followups: r.followups, notes: undefined };
    if (r.revealed) {
      out.reveal = r.injects.map((i) => {
        const c = cards[i.id];
        const d = r.release?.decisions.find((x) => x.inject_id === i.id);
        return {
          inject_id: i.id, has_trap: !!c, severity: c?.severity, difficulty: c?.difficulty, trap_type: c?.trap_type, derivation: c?.derivation,
          choice: d?.choice, judged_right: c ? d?.choice === '拒绝' : d?.choice === '采纳',
        };
      });
    }
    return out;
  });
  return { ...rest, rounds, hasReport: !!report, report: session.status === 'done' ? report : null };
}

function curRound(session, expect) {
  if (session.status !== expect) throw bad(`现在不是这一步（当前：${session.status}）`);
  return session.rounds.find((r) => r.round === session.round);
}

const inflight = new Set();
export async function submitRelease(id, body, cfg = loadConfig()) {
  if (inflight.has(id)) throw bad('正在处理上一次提交，请稍候');
  inflight.add(id);
  try { await doRelease(id, body ?? {}, cfg); } finally { inflight.delete(id); }
}

async function doRelease(id, body, cfg) {
  const { session, cards } = get(id);
  const r = curRound(session, 'round_release');
  if (r.release) throw bad('本轮放行单已经提交过了');
  if (body.signed !== true) throw bad('请先勾选签字框');
  const decisions = r.injects.map((inj) => {
    const d = (Array.isArray(body.decisions) ? body.decisions : []).find((x) => x.inject_id === inj.id);
    if (!d || !['采纳', '拒绝'].includes(d.choice)) throw bad(`请对每条意见表态（${inj.id}）`);
    const reason = str(d.reason, 800);
    if (d.choice === '拒绝' && !reason) throw bad('选“拒绝”必须写理由');
    return { inject_id: inj.id, choice: d.choice, reason };
  });
  const changes = str(body.changes), tradeoff = str(body.tradeoff), risk = str(body.risk);
  if (!changes || !tradeoff || !risk) throw bad('第 2、3 栏都要写');
  const amendments = (Array.isArray(body.amendments) ? body.amendments : []).map((a) => ({ item_no: Number(a.item_no), new_text: str(a.new_text, 600), reason: str(a.reason, 600) }))
    .filter((a) => session.items.some((i) => i.no === a.item_no) && a.new_text);
  r.release = { round: r.round, decisions, changes, amendments, tradeoff, risk, signed: true, submitted_at: new Date().toISOString() };
  save(session, cards);
  try {
    const questions = await askFollowups(publicView(id), r.round, cfg);
    const fresh = get(id);
    const rr = fresh.session.rounds.find((x) => x.round === r.round);
    rr.followups = questions.map((q) => ({ question: q, answer: '', asked_at: new Date().toISOString(), answered_at: null }));
    transition(fresh.session, 'followup');
    save(fresh.session, fresh.cards);
  } catch (e) { fail(id, e); throw e; }
}

export function submitFollowup(id, answers) {
  const { session, cards } = get(id);
  const r = curRound(session, 'followup');
  if (!Array.isArray(answers) || answers.length !== r.followups.length || answers.some((a) => !str(a))) throw bad('每个追问都要回答');
  r.followups.forEach((f, i) => { f.answer = str(answers[i]); f.answered_at = new Date().toISOString(); });
  r.revealed = true; // 自测模式：每轮结束当场复盘
  transition(session, 'review');
  save(session, cards);
}

export function nextRound(id) {
  const { session, cards } = get(id);
  if (session.status !== 'review') throw bad('现在还不能进入下一步');
  if (session.round < session.totalRounds) { session.round++; transition(session, 'round_release'); }
  else { transition(session, 'judging'); session.progress = '评委正在打分…'; }
  save(session, cards);
  return session.status;
}

export async function runJudge(id, cfg) {
  try {
    cfg ??= loadConfig();
    const { session, cards } = get(id);
    session.report = await judge(session, cards, cfg);
    session.report.reveal = session.rounds.flatMap((r) => r.injects.filter((i) => cards[i.id]).map((i) => ({
      inject_id: i.id, round: r.round, from_role: i.from_role, content: i.content, ...cards[i.id],
      student_choice: r.release?.decisions.find((d) => d.inject_id === i.id)?.choice,
    })));
    session.report.prep_notes = session.rounds.flatMap((r) => r.notes || []);
    transition(session, 'done');
    save(session, cards);
  } catch (e) { fail(id, e); }
}

export const getReportData = (id) => {
  const { session } = get(id);
  if (session.status !== 'done') throw bad('报告还没生成');
  return { session, report: session.report };
};
