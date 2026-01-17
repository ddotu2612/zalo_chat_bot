// Cho phép nhập TTL kiểu số ms hoặc "1d2h30m10s"
const MIN_TTL_MS = 30 * 1000;                  // 30s
const MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000;    // 7 ngày

const clamp = (ms) => Math.max(MIN_TTL_MS, Math.min(MAX_TTL_MS, ms || 0));

export function parseTTL(input, fallbackMs) {
  if (typeof input === "number" && Number.isFinite(input)) return clamp(input);
  if (!input) return clamp(fallbackMs);

  // "2h30m", "90m", "45s", "1d"...
  const re = /(\d+)\s*(d|h|m|s)/gi;
  let ms = 0, m;
  while ((m = re.exec(String(input))) !== null) {
    const n = +m[1], u = m[2].toLowerCase();
    if (u === "d") ms += n * 24 * 60 * 60 * 1000;
    if (u === "h") ms += n * 60 * 60 * 1000;
    if (u === "m") ms += n * 60 * 1000;
    if (u === "s") ms += n * 1000;
  }
  return clamp(ms || fallbackMs);
}

const envTTL = (key, defMs) => parseTTL(process.env[key], defMs);

// TTL mặc định cho từng nhóm chức năng
export const TTL = {
  SELECT:    envTTL("BOT_TTL_SELECT",    60 * 1000),         // menu chọn | 60s
  IMAGE:     envTTL("BOT_TTL_IMAGE",     5 * 60 * 1000),    // ảnh info/card | 1h
  BOT_INFO:  envTTL("BOT_TTL_BOTINFO",   2 * 60 * 60 * 1000),// ảnh bot info | 2h
  GAME_MSG:  envTTL("BOT_TTL_GAME",      3 * 60 * 60 * 1000) // tin nhắn game | 3h
};

// Dùng khi muốn cho phép người dùng override bằng tham số (vd: --ttl 2h30m)
export const getTTL = (key, userInput) => parseTTL(userInput, TTL[key]);
