// src/service-hahuyhoang/monitor/group-health-monitor.js
import schedule from "node-schedule";
import { checkGroupHealth } from "../../core/group-state/group-state.check.js";
import { getDataAllGroup } from "../../service-hahuyhoang/info-service/group-info.js";
import { getBotId } from "../../index.js";
import { logManagerBot } from "../../utils/io-json.js";
import chalk from "chalk";

/**
 * Cấu hình group health monitor
 */
let monitorConfig = {
  enable: true,
  checkInterval: "0 */30 * * * *", // Mỗi 30 phút (cron format)
  maxFailBeforeOut: 3, // Số lần fail trước khi auto out
  checkMemberCount: true, // Kiểm tra số lượng thành viên
  minMemberCount: 3, // Số thành viên tối thiểu
  checkBotAdmin: true, // Kiểm tra bot có phải admin không
  requireBotAdmin: false // Yêu cầu bot phải là admin
};

/**
 * Khởi động group health monitor
 */
export function startGroupHealthMonitor(api) {
  if (!monitorConfig.enable) {
    console.log(chalk.yellow("[GroupHealthMonitor] Tính năng chưa được kích hoạt"));
    return;
  }

  const botId = getBotId();

  // Schedule job kiểm tra định kỳ
  schedule.scheduleJob("groupHealthCheck", monitorConfig.checkInterval, async () => {
    await performHealthCheck(api, botId);
  });

  console.log(chalk.green(
    `[GroupHealthMonitor] Đã khởi động monitor, kiểm tra mỗi ${monitorConfig.checkInterval}`
  ));

  // Kiểm tra ngay khi khởi động
  setTimeout(() => {
    performHealthCheck(api, botId);
  }, 10000); // Sau 10 giây
}

/**
 * Thực hiện kiểm tra sức khỏe tất cả nhóm
 */
async function performHealthCheck(api, botId) {
  try {
    console.log(chalk.blue("[GroupHealthMonitor] Bắt đầu kiểm tra sức khỏe nhóm..."));

    const allGroups = await getDataAllGroup(api);
    // console.log(allGroups)
    let checkedCount = 0;
    let healthyCount = 0;
    let unhealthyCount = 0;
    let leftCount = 0;

    for (const group of allGroups) {
      const threadId = group.groupId;

      try {
        checkedCount++;

        // Kiểm tra số lượng thành viên
        if (monitorConfig.checkMemberCount) {
          const memberCount = group.totalMember || group.memberCount || 0;
          if (memberCount < monitorConfig.minMemberCount) {
            console.log(
              chalk.yellow(
                `[GroupHealthMonitor] Nhóm ${group.name} (${threadId}) có ít thành viên: ${memberCount}`
              )
            );

            // Auto out nếu quá ít thành viên
            try {
              // await api.leaveGroup(threadId);
              leftCount++;
              logManagerBot(
                `[GroupHealthMonitor] Đã rời nhóm ${group.name} (${threadId}) - quá ít thành viên (${memberCount})`
              );
              continue;
            } catch (error) {
              console.error(chalk.red(`[GroupHealthMonitor] Lỗi khi rời nhóm ${threadId}:`), error);
            }
          }
        }

        // Kiểm tra bot có phải admin không
        if (monitorConfig.checkBotAdmin && monitorConfig.requireBotAdmin) {
          const admins = group.adminIds || [];
          const botIsAdmin = admins.includes(botId.toString());

          if (!botIsAdmin) {
            console.log(
              chalk.yellow(
                `[GroupHealthMonitor] Nhóm ${group.name} (${threadId}) - Bot không phải admin`
              )
            );

            // // Có thể auto out nếu yêu cầu bot phải là admin
            // try {
            //   // await api.leaveGroup(threadId);
            //   leftCount++;
            //   logManagerBot(
            //     `[GroupHealthMonitor] Đã rời nhóm ${group.name} (${threadId}) - Bot không phải admin`
            //   );
            //   continue;
            // } catch (error) {
            //   console.error(chalk.red(`[GroupHealthMonitor] Lỗi khi rời nhóm ${threadId}:`), error);
            // }
          }
        }

        // Kiểm tra health bằng checkGroupHealth
        const isHealthy = await checkGroupHealth(api, threadId, group, botId);
        // const isHealthy = true

        if (isHealthy) {
          healthyCount++;
        } else {
          unhealthyCount++;
          // checkGroupHealth đã tự động out nếu failCount >= maxFailBeforeOut
        }

      } catch (error) {
        unhealthyCount++;
        console.error(
          chalk.red(`[GroupHealthMonitor] Lỗi khi kiểm tra nhóm ${threadId}:`),
          error.message
        );
      }

      // Delay nhỏ giữa các lần check để tránh spam API
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    const logMessage =
      `[GroupHealthMonitor] Hoàn thành kiểm tra: ${checkedCount} nhóm | ` +
      `Khỏe mạnh: ${healthyCount} | Không khỏe: ${unhealthyCount} | Đã rời: ${leftCount}`;

    console.log(chalk.green(logMessage));
    logManagerBot(logMessage);

  } catch (error) {
    console.error(chalk.red("[GroupHealthMonitor] Lỗi khi thực hiện health check:"), error);
    logManagerBot(`[GroupHealthMonitor] Lỗi: ${error.message}`);
  }
}

/**
 * Cấu hình monitor
 */
export function configureGroupHealthMonitor(config) {
  monitorConfig = { ...monitorConfig, ...config };
  console.log(chalk.cyan("[GroupHealthMonitor] Đã cập nhật cấu hình"));
}

/**
 * Lấy cấu hình hiện tại
 */
export function getMonitorConfig() {
  return { ...monitorConfig };
}
