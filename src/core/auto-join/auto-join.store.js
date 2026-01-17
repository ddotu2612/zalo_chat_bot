// src/core/auto-join/auto-join.store.js
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "mybot", "runtime");
const STATE_PATH = path.join(DATA_DIR, "auto-join.state.json");

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function loadState() {
  ensureDir();
  if (!fs.existsSync(STATE_PATH)) {
    return {
      lastJoinAt: 0,
      dedupe: {},
      daily: { date: todayStr(), count: 0 },
      queue: [],
    };
  }
  try {
    const s = JSON.parse(fs.readFileSync(STATE_PATH, "utf-8"));
    return s || { lastJoinAt: 0, dedupe: {}, daily: { date: todayStr(), count: 0 }, queue: [] };
  } catch {
    return { lastJoinAt: 0, dedupe: {}, daily: { date: todayStr(), count: 0 }, queue: [] };
  }
}

export function saveState(state) {
  ensureDir();
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), "utf-8");
}

export function resetDailyIfNeeded(state) {
  const t = todayStr();
  if (!state.daily || state.daily.date !== t) state.daily = { date: t, count: 0 };
  return state;
}

export function cleanupDedupe(state) {
  const now = Date.now();
  for (const [k, exp] of Object.entries(state.dedupe || {})) {
    if (!exp || exp <= now) delete state.dedupe[k];
  }
  return state;
}
