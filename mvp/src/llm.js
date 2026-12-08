import { extractJson } from './util.js';
import { mockChat } from './mock.js';

export const callLog = []; // 仅假数据模式记录，供测试检查主持官提示词有没有泄题

export async function chatJson({ role, system, user, mockCtx }, cfg) {
  if (process.env.MOCK_LLM === '1') {
    callLog.push({ role, system, user });
    return mockChat(role, mockCtx);
  }
  const envName = cfg.apiKeyEnv || 'DEEPSEEK_API_KEY';
  const key = process.env[envName];
  if (!key) throw new Error(`没找到环境变量 ${envName}。可先用假数据模式：npm run mock`);
  let lastErr;
  for (let i = 0; i < 2; i++) { // 只在“返回内容不是合法 JSON”时重试一次；接口报错（含限流/风控）不重试
    const text = await post(role, system, user, cfg, key);
    try { return extractJson(text); } catch (e) { lastErr = e; }
  }
  throw new Error(`模型(${role})返回内容无法解析为 JSON：${lastErr.message}`);
}

async function post(role, system, user, cfg, key) {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: cfg.models[role],
      temperature: cfg.temperature?.[role] ?? 0.5,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
    signal: AbortSignal.timeout(cfg.timeoutMs ?? 120000),
  });
  if (!res.ok) throw new Error(`模型接口返回 ${res.status}：${(await res.text()).slice(0, 300)}（如是限流/风控提示，请先停下，不要反复重试）`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}
