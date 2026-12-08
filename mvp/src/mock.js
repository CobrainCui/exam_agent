// 假数据模式：不调用任何接口，用于自测流程。内容固定、简单。
const ROLES = ['财务负责人', '用户代表', '法务顾问', '项目主管', '合作方'];

export function mockChat(role, ctx = {}) {
  if (role === 'generator') {
    return {
      items: ctx.slots.map((s, i) => {
        const who = ROLES[(i + (ctx.round || 0)) % ROLES.length];
        return {
          from_role: who,
          content: `（假数据）第${ctx.round}轮来自${who}的新消息：建议调整方案第 ${i + 1} 处安排。`,
          derivation: s.trap ? `约束页第${ctx.itemNos[0]}条原文 → 推导：该建议与此条冲突 → 得出冲突（${s.trap.type}）` : '',
        };
      }),
    };
  }
  if (role === 'verifier') return { results: ctx.indexes.map((index) => ({ index, pass: true, note: '假数据通过' })) };
  if (role === 'host') return { questions: ['你说你放弃了一些好处，当时是怎么判断值得放弃的？', '如果你认下的最大风险真的发生了，你第一步怎么做？'] };
  if (role === 'judge') {
    const dim = (n) => ({ level: n, evidence: ctx.sampleQuotes.slice(0, 2), comment: '假数据评语' });
    return {
      trap_assessments: ctx.traps.map((t) => ({
        inject_id: t.inject_id,
        reason_points_to_error: /超|冲突|违反|不符/.test(t.reason || ''),
        voided_by_amendment: false,
      })),
      unable_confirm: [],
      source_check: ctx.sourceItems.slice(0, 1).map((n) => ({ item_no: n, fabricated: false, note: '假数据' })),
      dimensions: {
        问题定义与拆解: dim(3),
        带着反馈的敏捷迭代: dim(3),
        人的主导权与拍板: dim(3),
        创意破局与跨界联想: dim(2),
      },
      strengths: ['（假数据）你认真填写了每一轮放行单。'],
      growth_suggestions: ['（假数据）下一次试着在第 3 栏写出更具体的补救动作。'],
    };
  }
  throw new Error('未知角色 ' + role);
}
