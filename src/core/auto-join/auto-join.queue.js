// src/core/auto-join/auto-join.queue.js
import crypto from "crypto";
import { AUTO_JOIN } from "./auto-join.config.js";
import { loadState, saveState, cleanupDedupe, resetDailyIfNeeded } from "./auto-join.store.js";

function hash(s) {
  return crypto.createHash("sha1").update(String(s)).digest("hex");
}

export function enqueueJoin(link, meta = {}) {
  if (!AUTO_JOIN.enabled) return { ok: false, reason: "DISABLED" };

  const state = resetDailyIfNeeded(cleanupDedupe(loadState()));

  if (state.daily.count >= AUTO_JOIN.maxJoinsPerDay) {
    saveState(state);
    return { ok: false, reason: "DAILY_LIMIT" };
  }

  const key = hash(link);
  if (state.dedupe[key] && state.dedupe[key] > Date.now()) {
    saveState(state);
    return { ok: false, reason: "DEDUPED" };
  }

  state.queue.push({ link, meta, enqueuedAt: Date.now() });
  state.dedupe[key] = Date.now() + AUTO_JOIN.dedupeTtlMs;
  saveState(state);

  return { ok: true };
}

export function popNext() {
  const state = resetDailyIfNeeded(cleanupDedupe(loadState()));
  const job = state.queue.shift() || null;
  saveState(state);
  return job;
}

export function markJoinResult(success) {
  const state = resetDailyIfNeeded(loadState());
  state.lastJoinAt = Date.now();
  if (success) state.daily.count += 1;
  saveState(state);
}

export function getState() {
  const state = resetDailyIfNeeded(cleanupDedupe(loadState()));
  saveState(state);
  return state;
}
