// src/service-hahuyhoang/monitor/group-limit-monitor.js
import schedule from "node-schedule";
import { getDataAllGroup } from "../../service-hahuyhoang/info-service/group-info.js";
import { readAdmins, logManagerBot } from "../../utils/io-json.js";
import { MessageType } from "../../api-zalo/index.js";
import chalk from "chalk";

/**
 * Cấu hình group limit monitor
 */
let limitConfig = {
  enable: true,
  maxGroups: 1000, // Giới hạn số nhóm
  warningThreshold: 950, // Ngưỡng cảnh báo
  checkInterval: "0 */10 * * * *", // Kiểm tra mỗi 10 phút
  notifyAdmins: true, // Thông báo cho admin
  notifyOnJoinFail: true // Thông báo khi không thể join nhóm
};

// Lưu trạng thái đã thông báo
const notifiedStatus = {
  warning: false,
  limit: false,
  joinFail: false
};

/**
 * Khởi động group limit monitor
 */
export function startGroupLimitMonitor(api) {
  if (!limitConfig.enable) {
    console.log(chalk.yellow("[GroupLimitMonitor] Tính năng chưa được kích hoạt"));
    return;
  }

  // Schedule job kiểm tra định kỳ
  schedule.scheduleJob("groupLimitCheck", limitConfig.checkInterval, async () => {
    await checkGroupLimit(api);
  });

  console.log(chalk.green(
    `[GroupLimitMonitor] Đã khởi động monitor, giới hạn: ${limitConfig.maxGroups} nhóm`
  ));

  // Kiểm tra ngay khi khởi động
  setTimeout(() => {
    checkGroupLimit(api);
  }, 5000);
}

/**
 * Kiểm tra số lượng nhóm và thông báo
 */
async function checkGroupLimit(api) {
  try {
    const allGroups = await getDataAllGroup(api);
    const currentCount = allGroups.length;

    console.log(chalk.blue(`[GroupLimitMonitor] Số nhóm hiện tại: ${currentCount}/${limitConfig.maxGroups}`));

    // Kiểm tra đã đạt giới hạn
    if (currentCount >= limitConfig.maxGroups) {
      if (!notifiedStatus.limit) {
        await notifyAdmins(
          api,
          `⚠️ CẢNH BÁO: Bot đã đạt giới hạn ${limitConfig.maxGroups} nhóm!\n` +
          `Không thể tham gia thêm nhóm mới.`
        );
        notifiedStatus.limit = true;
        logManagerBot(
          `[GroupLimitMonitor] Đã đạt giới hạn ${limitConfig.maxGroups} nhóm`
        );
      }
      return;
    } else {
      notifiedStatus.limit = false;
    }

    // Kiểm tra ngưỡng cảnh báo
    if (currentCount >= limitConfig.warningThreshold && !notifiedStatus.warning) {
      await notifyAdmins(
        api,
        `⚠️ Cảnh báo: Bot đã tham gia ${currentCount}/${limitConfig.maxGroups} nhóm.\n` +
        `Còn ${limitConfig.maxGroups - currentCount} nhóm có thể tham gia.`
      );
      notifiedStatus.warning = true;
      logManagerBot(
        `[GroupLimitMonitor] Đã đạt ngưỡng cảnh báo: ${currentCount} nhóm`
      );
    } else if (currentCount < limitConfig.warningThreshold) {
      notifiedStatus.warning = false;
    }

  } catch (error) {
    console.error(chalk.red("[GroupLimitMonitor] Lỗi khi kiểm tra giới hạn nhóm:"), error);
    logManagerBot(`[GroupLimitMonitor] Lỗi: ${error.message}`);
  }
}

/**
 * Xử lý khi không thể join nhóm (gọi từ auto-join.js)
 */
export async function handleJoinGroupFail(api, reason = "Không thể tham gia nhóm") {
  if (!limitConfig.enable || !limitConfig.notifyOnJoinFail) {
    return;
  }

  try {
    const allGroups = await getDataAllGroup(api);
    const currentCount = allGroups.length;

    // Kiểm tra xem có phải do đạt giới hạn không
    if (currentCount >= limitConfig.maxGroups) {
      if (!notifiedStatus.joinFail) {
        await notifyAdmins(
          api,
          `❌ Không thể tham gia nhóm mới!\n` +
          `Lý do: Đã đạt giới hạn ${limitConfig.maxGroups} nhóm.\n` +
          `Số nhóm hiện tại: ${currentCount}`
        );
        notifiedStatus.joinFail = true;
        logManagerBot(
          `[GroupLimitMonitor] Không thể join nhóm - Đã đạt giới hạn ${limitConfig.maxGroups}`
        );
      }
    } else {
      // Reset trạng thái nếu chưa đạt giới hạn
      notifiedStatus.joinFail = false;
    }
  } catch (error) {
    console.error(chalk.red("[GroupLimitMonitor] Lỗi khi xử lý join fail:"), error);
  }
}

/**
 * Thông báo cho admin
 */
async function notifyAdmins(api, message) {
  if (!limitConfig.notifyAdmins) {
    return;
  }

  try {
    const admins = readAdmins();
    
    for (const adminId of admins) {
      try {
        await api.sendMessage(
          {
            msg: `[GroupLimitMonitor]\n${message}`,
            ttl: 0 // Tin nhắn không tự xóa
          },
          adminId,
          MessageType.DirectMessage
        );
      } catch (error) {
        console.error(
          chalk.red(`[GroupLimitMonitor] Không thể gửi thông báo cho admin ${adminId}:`),
          error.message
        );
      }
    }

    console.log(chalk.yellow(`[GroupLimitMonitor] Đã gửi thông báo cho ${admins.length} admin`));
  } catch (error) {
    console.error(chalk.red("[GroupLimitMonitor] Lỗi khi thông báo admin:"), error);
  }
}

/**
 * Kiểm tra có thể join nhóm mới không
 */
export async function canJoinNewGroup(api) {
  try {
    const allGroups = await getDataAllGroup(api);
    const currentCount = allGroups.length;
    return currentCount < limitConfig.maxGroups;
  } catch (error) {
    console.error(chalk.red("[GroupLimitMonitor] Lỗi khi kiểm tra canJoinNewGroup:"), error);
    return false;
  }
}

/**
 * Lấy số nhóm hiện tại
 */
export async function getCurrentGroupCount(api) {
  try {
    const allGroups = await getDataAllGroup(api);
    return allGroups.length;
  } catch (error) {
    console.error(chalk.red("[GroupLimitMonitor] Lỗi khi lấy số nhóm:"), error);
    return 0;
  }
}

/**
 * Cấu hình monitor
 */
export function configureGroupLimitMonitor(config) {
  limitConfig = { ...limitConfig, ...config };
  console.log(chalk.cyan("[GroupLimitMonitor] Đã cập nhật cấu hình"));
}

/**
 * Lấy cấu hình hiện tại
 */
export function getLimitConfig() {
  return { ...limitConfig };
}
