// import { updateGroupState, removeGroupState } from "./group-state.store.js";
// import { MAX_FAIL_BEFORE_OUT } from "./group-state.constants.js";
// import { MessageType } from "zlbotdqt";

// export async function checkGroupHealth(api, groupId, groupInfo, botId) {
//   let canSend = true;
//   let botIsAdmin = false;

//   try {
//     const admins = groupInfo?.adminIds || [];
//     botIsAdmin = admins.includes(botId.toString());

//     // test gửi tin ẩn (ttl ngắn)
//     await api.sendMessage(
//       { msg: "·", ttl: 1000 },
//       groupId,
//       MessageType.GroupMessage
//     );
//   } catch (err) {
//     canSend = false;
//   }

//   const state = updateGroupState(groupId, {
//     canSend,
//     botIsAdmin
//   });

//   if (!canSend) {
//     state.failCount = (state.failCount || 0) + 1;
//     updateGroupState(groupId, state);
//   } else {
//     updateGroupState(groupId, { failCount: 0 });
//   }

//   // 👉 QUYẾT ĐỊNH AUTO OUT
//   if (!canSend && state.failCount >= MAX_FAIL_BEFORE_OUT) {
//     try {
//       await api.leaveGroup(groupId);
//       console.log(`⛔ Auto out group ${groupId} (cannot send message)`);
//     } catch (e) {}
//     removeGroupState(groupId);
//     return false;
//   }

//   return true;
// }

import {
  updateGroupState,
  removeGroupState,
  getGroupState
} from "./group-state.store.js";

import {
  MAX_FAIL_BEFORE_OUT,
  JOIN_WARMUP_MS
} from "./group-state.constants.js";

import { logManagerBot } from "../../utils/io-json.js";

/**
 * Check group health (V2 – production safe)
 */
export async function checkGroupHealth(api, groupId, groupInfo, botId) {
  const now = Date.now();
  const prevState = getGroupState(groupId) || {};

  const admins = groupInfo?.adminIds || [];
  const botIsAdmin = admins.includes(botId.toString());

  // -------- 1️⃣ Warmup sau khi join --------
  if (prevState.joinedAt && now - prevState.joinedAt < JOIN_WARMUP_MS) {
    updateGroupState(groupId, {
      sendState: "TEMP_BLOCKED",
      botIsAdmin,
      lastCheckedAt: now
    });
    return true;
  }

  // -------- 2️⃣ Kiểm tra quyền gửi tin dựa trên thông tin nhóm (KHÔNG gửi tin nhắn test) --------
  // Cooldown: chỉ check lại sau ít nhất 5 phút để tránh check quá nhiều
  const CHECK_COOLDOWN_MS = 5 * 60 * 1000; // 5 phút
  if (prevState.lastCheckedAt && now - prevState.lastCheckedAt < CHECK_COOLDOWN_MS) {
    // Trả về trạng thái cũ nếu chưa đến lúc check lại
    if (prevState.sendState === "FORBIDDEN" && prevState.failCount >= MAX_FAIL_BEFORE_OUT) {
      return false;
    }
    return true;
  }

  // Kiểm tra dựa trên thông tin nhóm, không gửi tin nhắn test
  // CHỈ đánh dấu FORBIDDEN khi bot KHÔNG THỂ chat được
  // Bot có thể chat được nếu:
  // 1. Nhóm cho phép tất cả thành viên chat (onlyAdminChat = false hoặc undefined)
  // 2. HOẶC nhóm chỉ admin chat NHƯNG bot là admin
  // Bot KHÔNG thể chat nếu:
  // - Nhóm chỉ admin chat VÀ bot KHÔNG phải admin
  const sendState = (groupInfo?.onlyAdminChat === true && !botIsAdmin)
    ? "FORBIDDEN" // Không thể gửi tin vì chỉ admin mới được chat và bot không phải admin
    : "OK"; // Bot có thể chat được → ở lại (không quan tâm bot là admin hay không)

  // -------- 4️⃣ Update state --------
  const nextFailCount =
    sendState === "OK"
      ? 0
      : (prevState.failCount || 0) + 1;

  updateGroupState(groupId, {
    sendState,
    botIsAdmin,
    failCount: nextFailCount,
    lastCheckedAt: now
  });

  // -------- 5️⃣ Quyết định auto out --------
  // Chỉ out khi bot không thể chat (FORBIDDEN) và đã fail nhiều lần
  // Không cần check botIsAdmin vì đã check trong điều kiện FORBIDDEN rồi
  if (
    sendState === "FORBIDDEN" &&
    nextFailCount >= MAX_FAIL_BEFORE_OUT
  ) {
    try {
      // await api.leaveGroup(groupId);
      console.log(`⛔ Auto out group ${groupId} (FORBIDDEN)`);
      logManagerBot(`[AutoOut] Đã rời nhóm ${groupId} - không thể gửi tin nhắn`);
    } catch (error) {
      console.error(`[AutoOut] Lỗi khi rời nhóm ${groupId}:`, error.message);
    }

    removeGroupState(groupId);
    return false;
  }

  return true;
}
