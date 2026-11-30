// Prompt library search for /api/prompts. Data lives in prompts.json so it
// can be edited without touching code.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const PROMPTS_PATH = path.join(path.dirname(new URL(import.meta.url).pathname), 'prompts.json');
let cache = null;
function load() {
  if (!cache) cache = JSON.parse(readFileSync(PROMPTS_PATH, 'utf8'));
  return cache;
}

export function searchPrompts({ q, category, limit = 100 } = {}) {
  const all = load();
  let rows = all;
  if (category && category !== 'all') rows = rows.filter((p) => (p.categories || []).includes(category));
  if (q) {
    const needle = String(q).toLowerCase();
    rows = rows.filter((p) => [p.title, p.description, p.prompt, ...(p.tags || [])].join(' ').toLowerCase().includes(needle));
  }
  return { prompts: rows.slice(0, Math.max(1, Math.min(limit, 200))), total: rows.length };
}
