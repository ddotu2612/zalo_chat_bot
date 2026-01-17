export const GROUP_STATE_DEFAULT = {
  active: true,          // bot có hoạt động trong group không
  canSend: true,         // có gửi được tin không
  botIsAdmin: false,     // bot có là admin group không
  joinedAt: Date.now(),
  lastCheckedAt: 0,
  failCount: 0           // số lần fail liên tiếp
};

export const MAX_FAIL_BEFORE_OUT = 3;

// 2 phút sau join không test gửi
export const JOIN_WARMUP_MS = 2 * 60 * 1000;
