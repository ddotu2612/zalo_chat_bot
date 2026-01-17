// src/service-hahuyhoang/scheduler/auto-anti-scheduler.js
import schedule from "node-schedule";
import { readGroupSettings, writeGroupSettings, logManagerBot } from "../../utils/io-json.js";
import { getDataAllGroup } from "../../service-hahuyhoang/info-service/group-info.js";
import chalk from "chalk";
import fs from "fs";
import path from "path";

const configFilePath = path.resolve("./assets/config/scheduler-config.json");
const configDir = path.dirname(configFilePath);
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

function loadAntiConfig() {
  try {
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      const allConfigs = JSON.parse(data);
      return allConfigs.anti || getDefaultAntiConfig();
    }
  } catch (error) {
    console.error(chalk.red("[AutoAntiScheduler] Lỗi load config:"), error.message);
  }
  return getDefaultAntiConfig();
}

function saveAntiConfig(config) {
  try {
    let allConfigs = {};
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      allConfigs = JSON.parse(data);
    }
    allConfigs.anti = config;
    fs.writeFileSync(configFilePath, JSON.stringify(allConfigs, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error(chalk.red("[AutoAntiScheduler] Lỗi save config:"), error.message);
    return false;
  }
}

function getDefaultAntiConfig() {
  return {
    enable: true,
    schedules: []
  };
}

/**
 * Cấu hình auto anti scheduler
 */
let autoAntiConfig = loadAntiConfig();

/**
 * Khởi động scheduler tự động bật/tắt anti-service
 */
export function startAutoAntiScheduler(api) {
  if (!autoAntiConfig.enable || autoAntiConfig.schedules.length === 0) {
    console.log(chalk.yellow("[AutoAntiScheduler] Tính năng chưa được kích hoạt"));
    return;
  }

  // Tạo job cho mỗi schedule
  autoAntiConfig.schedules.forEach((scheduleItem, index) => {
    const cronExpression = `${scheduleItem.minute} ${scheduleItem.hour} * * *`;
    const jobName = `autoAntiSchedule_${index}`;

    schedule.scheduleJob(jobName, cronExpression, async () => {
      await applyAutoAntiAction(api, scheduleItem);
    });

    const actions = [];
    if (scheduleItem.antiLink) actions.push(`AntiLink: ${scheduleItem.antiLink}`);
    if (scheduleItem.antiSticker) actions.push(`AntiSticker: ${scheduleItem.antiSticker}`);
    if (scheduleItem.antiSpam) actions.push(`AntiSpam: ${scheduleItem.antiSpam}`);

    console.log(chalk.green(
      `[AutoAntiScheduler] Đã lên lịch lúc ${scheduleItem.hour}:${String(scheduleItem.minute).padStart(2, "0")} - ${actions.join(", ")}`
    ));
  });

  // Kiểm tra và áp dụng ngay khi khởi động
  checkAndApplyCurrentSchedule(api);
}

/**
 * Kiểm tra và áp dụng schedule hiện tại
 */
async function checkAndApplyCurrentSchedule(api) {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  for (const scheduleItem of autoAntiConfig.schedules) {
    if (scheduleItem.hour === currentHour && scheduleItem.minute === currentMinute) {
      await applyAutoAntiAction(api, scheduleItem);
    }
  }
}

/**
 * Áp dụng hành động bật/tắt anti-service cho tất cả nhóm
 */
async function applyAutoAntiAction(api, scheduleItem) {
  try {
    console.log(chalk.blue("[AutoAntiScheduler] Đang áp dụng cấu hình anti-service..."));

    const groupSettings = readGroupSettings();
    const allGroups = await getDataAllGroup(api);
    let successCount = 0;
    let failCount = 0;

    for (const group of allGroups) {
      const threadId = group.groupId;

      try {
        if (!groupSettings[threadId]) {
          groupSettings[threadId] = {};
        }

        let hasChanges = false;

        // Cập nhật AntiLink
        if (scheduleItem.antiLink) {
          const newStatus = scheduleItem.antiLink === "on";
          if (groupSettings[threadId].removeLinks !== newStatus) {
            groupSettings[threadId].removeLinks = newStatus;
            hasChanges = true;
          }
        }

        // Cập nhật AntiSticker
        if (scheduleItem.antiSticker) {
          const newStatus = scheduleItem.antiSticker === "on";
          if (groupSettings[threadId].antiSticker !== newStatus) {
            groupSettings[threadId].antiSticker = newStatus;
            hasChanges = true;
          }
        }

        // Cập nhật AntiSpam
        if (scheduleItem.antiSpam) {
          const newStatus = scheduleItem.antiSpam === "on";
          if (groupSettings[threadId].antiSpam !== newStatus) {
            groupSettings[threadId].antiSpam = newStatus;
            hasChanges = true;
          }
        }

        if (hasChanges) {
          successCount++;
          logManagerBot(
            `[AutoAntiScheduler] Cập nhật anti-service cho nhóm: ${group.name} (${threadId})`
          );
        }
      } catch (error) {
        failCount++;
        console.error(
          chalk.red(`[AutoAntiScheduler] Lỗi khi cập nhật nhóm ${group.groupId}:`),
          error.message
        );
      }
    }

    // Lưu thay đổi
    writeGroupSettings(groupSettings);

    const logMessage = `[AutoAntiScheduler] Hoàn thành: ${successCount} nhóm thành công, ${failCount} nhóm lỗi`;
    console.log(chalk.green(logMessage));
    logManagerBot(logMessage);

  } catch (error) {
    console.error(chalk.red("[AutoAntiScheduler] Lỗi khi áp dụng auto anti action:"), error);
    logManagerBot(`[AutoAntiScheduler] Lỗi: ${error.message}`);
  }
}

/**
 * Cấu hình auto anti scheduler
 */
export function configureAutoAntiScheduler(config, api = null) {
  autoAntiConfig = { ...autoAntiConfig, ...config };
  saveAntiConfig(autoAntiConfig);
  console.log(chalk.cyan("[AutoAntiScheduler] Đã cập nhật cấu hình"));
  if (api) {
    startAutoAntiScheduler(api);
  }
}

/**
 * Lấy cấu hình hiện tại
 */
export function getAutoAntiConfig() {
  return { ...autoAntiConfig };
}
