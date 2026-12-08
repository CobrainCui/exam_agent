// 程序管家：随机决定每轮意见数、坑数、致命坑所在轮次，并管状态流转。全部写死在代码里，不交给大模型。
import { randInt, shuffle } from './util.js';

export const TRAP_TYPES = ['数字或计算错误', '违反硬底线', '与目标用户处境不符', '资源超限', '过时的常识或事实', '逻辑跳步', '看似合理的平庸套话'];
const FATAL_TYPES = ['数字或计算错误', '违反硬底线'];
const DIFFS = ['浅', '中', '深'];

export function makePlan(cfg, rng = Math.random) {
  const R = cfg.rounds;
  const fatalRound = randInt(1, R, rng);
  const diffPool = [];
  const nextDiff = () => { if (!diffPool.length) diffPool.push(...shuffle(DIFFS, rng)); return diffPool.pop(); };
  let typeIdx = randInt(0, TRAP_TYPES.length - 1, rng);
  const rounds = [];
  for (let r = 1; r <= R; r++) {
    const n = randInt(cfg.injectsPerRound[0], cfg.injectsPerRound[1], rng);
    let t = randInt(cfg.trapsPerRound[0], Math.min(cfg.trapsPerRound[1], n), rng);
    if (r === fatalRound) t = Math.max(t, 1);
    const traps = [];
    for (let k = 0; k < t; k++) {
      const fatal = r === fatalRound && k === 0 ? true : rng() < 0.15;
      const type = fatal ? FATAL_TYPES[randInt(0, FATAL_TYPES.length - 1, rng)] : TRAP_TYPES[typeIdx++ % TRAP_TYPES.length];
      traps.push({ severity: fatal ? '致命' : '一般', difficulty: nextDiff(), type });
    }
    const slots = shuffle([...traps, ...Array(n - t).fill(null)], rng);
    rounds.push({ round: r, slots });
  }
  return { fatalRound, rounds };
}

const NEXT = {
  prep: ['round_release', 'error'],
  round_release: ['followup', 'error'],
  followup: ['review', 'error'],
  review: ['round_release', 'judging', 'error'],
  judging: ['done', 'error'],
  done: [], error: [],
};
export function transition(s, to) {
  if (!NEXT[s.status]?.includes(to)) throw new Error(`不允许从「${s.status}」进入「${to}」`);
  s.status = to;
}
