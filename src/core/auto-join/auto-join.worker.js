// src/core/auto-join/auto-join.worker.js
import schedule from "node-schedule";
import { AUTO_JOIN } from "./auto-join.config.js";
import {
  popNext,
  markJoinResult,
  getState
} from "./auto-join.queue.js";
import chalk from "chalk";

// nếu bạn có monitor giới hạn nhóm thì bật import này
import {
  canJoinNewGroup,
  handleJoinGroupFail
} from "../../service-hahuyhoang/monitor/group-limit-monitor.js";

/**
 * Worker chịu trách nhiệm JOIN THẬT
 * - Chỉ chạy 1 job tại 1 thời điểm
 * - Có cooldown
 * - Có check limit nhóm
 */
export function startAutoJoinWorker(api, botId) {
  console.log("🤖 Auto-Join Worker started");

  schedule.scheduleJob("*/3 * * * * *", async () => {
    if (!AUTO_JOIN.enabled) return;

    const state = getState();
    const now = Date.now();

    // ⏳ Cooldown giữa các lần join
    if (
      state.lastJoinAt &&
      now - state.lastJoinAt < AUTO_JOIN.joinCooldownMs
    ) {
      return;
    }

    // 📦 Lấy job tiếp theo
    const job = popNext();
    if (!job) return;

    const { link, meta } = job;

    // 🔒 Check giới hạn nhóm - BỎ QUA để tránh gọi getDataAllGroup() quá nhiều gây lỗi "Retry limit"
    // Giới hạn sẽ được check bởi group-limit-monitor định kỳ (mỗi 10 phút)
    // Nếu đạt giới hạn, API joinGroup sẽ trả về lỗi và ta xử lý ở catch
    
    // 🚀 Thực hiện join trực tiếp
    // Nếu bot đã là thành viên, API sẽ trả về lỗi và ta xử lý ở catch
    try {
      console.log(chalk.blue(`➡️ Auto-join group: ${link}`));
      await api.joinGroup(link);

      markJoinResult(true);

      if (!AUTO_JOIN.silent) {
        console.log(chalk.green(`✅ Joined group: ${link}`));
      }
    } catch (err) {
      const msg = err?.message || "";

      // ⏳ Trường hợp chờ duyệt
      if (msg.includes("Waiting for approve")) {
        console.log(chalk.cyan(`🕒 Waiting approval: ${link}`));
        markJoinResult(false);
      } 
      // Bot đã là thành viên (có thể do race condition)
      else if (msg.includes("đã là thành viên") || msg.includes("already a member")) {
        console.log(chalk.yellow(`⏭️  Bot đã là thành viên: ${link}`));
        markJoinResult(false); // Không tính vào daily count
      } 
      // Các lỗi khác
      else {
        console.error(chalk.red(`❌ Join failed: ${link} | ${msg}`));
        await handleJoinGroupFail?.(api, msg);
        markJoinResult(false);
      }
    }
  });
}
