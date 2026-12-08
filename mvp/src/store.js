import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const dataDir = () => process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');

const dirOf = (id) => {
  if (!/^[a-z0-9-]+$/i.test(id)) throw new Error('非法会话编号');
  return path.join(dataDir(), id);
};
export const newId = () => `${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(4).toString('hex')}`;

export function save(session, cards) {
  const d = dirOf(session.id);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'session.json'), JSON.stringify(session, null, 2));
  if (cards) fs.writeFileSync(path.join(d, 'cards.json'), JSON.stringify(cards, null, 2));
}
export function load(id) {
  const d = dirOf(id);
  const f = path.join(d, 'session.json');
  if (!fs.existsSync(f)) return null;
  const c = path.join(d, 'cards.json');
  return { session: JSON.parse(fs.readFileSync(f, 'utf8')), cards: fs.existsSync(c) ? JSON.parse(fs.readFileSync(c, 'utf8')) : {} };
}
