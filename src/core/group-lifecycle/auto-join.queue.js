const joinQueue = [];
let safeModeUntil = 0;
let joinHistory = [];

export function enqueueJoin(link, meta) {
  joinQueue.push({ link, meta, ts: Date.now() });
}

export function canJoinNow() {
  const now = Date.now();

  if (now < safeModeUntil) return false;

  joinHistory = joinHistory.filter(t => now - t < 3600000);
  return joinHistory.length < 10;
}

export function markJoinSuccess() {
  joinHistory.push(Date.now());
}

export function enterSafeMode() {
  safeModeUntil = Date.now() + 30 * 60 * 1000;
}

export function dequeueJoin() {
  return joinQueue.shift();
}
