// src/core/auto-join/auto-join.config.js
export const AUTO_JOIN = {
  enabled: true,                 // bật/tắt tại đây
  allowFrom: "both",             // "group" | "dm" | "both"
  joinCooldownMs: 15_000,        // JOIN_COOLDOWN
  dedupeTtlMs: 24 * 60 * 60 * 1000,
  maxJoinsPerDay: 1000,
  silent: true,                  // true: không reply
  allowDomains: ["zalo.me", "zaloapp.com"],
  denyGroupCodes: [],            // blacklist code sau /g/
};