// src/service-hahuyhoang/scheduler/auto-bot-scheduler.js
import schedule from "node-schedule";
import { readGroupSettings, writeGroupSettings, logManagerBot } from "../../utils/io-json.js";
import { MessageType } from "../../api-zalo/index.js";
import { getDataAllGroup } from "../../service-hahuyhoang/info-service/group-info.js";
import chalk from "chalk";
import fs from "fs";
import path from "path";

const configFilePath = path.resolve("./assets/config/scheduler-config.json");
const configDir = path.dirname(configFilePath);
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

function loadBotConfig() {
  try {
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      const allConfigs = JSON.parse(data);
      return allConfigs.bot || getDefaultBotConfig();
    }
  } catch (error) {
    console.error(chalk.red("[AutoBotScheduler] Lỗi load config:"), error.message);
  }
  return getDefaultBotConfig();
}

function saveBotConfig(config) {
  try {
    let allConfigs = {};
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      allConfigs = JSON.parse(data);
    }
    allConfigs.bot = config;
    fs.writeFileSync(configFilePath, JSON.stringify(allConfigs, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error(chalk.red("[AutoBotScheduler] Lỗi save config:"), error.message);
    return false;
  }
}

function getDefaultBotConfig() {
  return {
    enable: false,
    schedules: []
  };
}

/**
 * Cấu hình auto bot scheduler
 * Format: { hour: số giờ, minute: số phút, action: "on" | "off" }
 */
let autoBotConfig = loadBotConfig();

/**
 * Khởi động scheduler tự động bật/tắt bot cho tất cả nhóm
 */
export function startAutoBotScheduler(api) {
  if (!autoBotConfig.enable || autoBotConfig.schedules.length === 0) {
    console.log(chalk.yellow("[AutoBotScheduler] Tính năng chưa được kích hoạt"));
    return;
  }

  // Tạo job cho mỗi schedule
  autoBotConfig.schedules.forEach((scheduleItem, index) => {
    const cronExpression = `${scheduleItem.minute} ${scheduleItem.hour} * * *`;
    const jobName = `autoBotSchedule_${index}`;
    
    schedule.scheduleJob(jobName, cronExpression, async () => {
      await applyAutoBotAction(api, scheduleItem.action);
    });

    console.log(chalk.green(
      `[AutoBotScheduler] Đã lên lịch ${scheduleItem.action === "on" ? "BẬT" : "TẮT"} bot lúc ${scheduleItem.hour}:${String(scheduleItem.minute).padStart(2, "0")}`
    ));
  });

  // Kiểm tra và áp dụng ngay khi khởi động nếu cần
  checkAndApplyCurrentSchedule(api);
}

/**
 * Kiểm tra và áp dụng schedule hiện tại khi khởi động
 */
async function checkAndApplyCurrentSchedule(api) {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  for (const scheduleItem of autoBotConfig.schedules) {
    // Kiểm tra xem có schedule nào trùng với thời gian hiện tại không
    if (scheduleItem.hour === currentHour && scheduleItem.minute === currentMinute) {
      await applyAutoBotAction(api, scheduleItem.action);
    }
  }
}

/**
 * Áp dụng hành động bật/tắt bot cho tất cả nhóm
 */
async function applyAutoBotAction(api, action) {
  try {
    const actionText = action === "on" ? "BẬT" : "TẮT";
    console.log(chalk.blue(`[AutoBotScheduler] Đang ${actionText} bot cho tất cả nhóm...`));
    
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

        const oldStatus = groupSettings[threadId].activeBot || false;
        const newStatus = action === "on";

        // Chỉ cập nhật nếu thay đổi
        if (oldStatus !== newStatus) {
          groupSettings[threadId].activeBot = newStatus;
          successCount++;
          
          logManagerBot(
            `[AutoBotScheduler] ${actionText} bot cho nhóm: ${group.name} (${threadId})`
          );
        }
      } catch (error) {
        failCount++;
        console.error(
          chalk.red(`[AutoBotScheduler] Lỗi khi ${actionText.toLowerCase()} bot cho nhóm ${group.groupId}:`),
          error.message
        );
      }
    }

    // Lưu thay đổi
    writeGroupSettings(groupSettings);

    const logMessage = `[AutoBotScheduler] Hoàn thành ${actionText} bot: ${successCount} nhóm thành công, ${failCount} nhóm lỗi`;
    console.log(chalk.green(logMessage));
    logManagerBot(logMessage);

  } catch (error) {
    console.error(chalk.red("[AutoBotScheduler] Lỗi khi áp dụng auto bot action:"), error);
    logManagerBot(`[AutoBotScheduler] Lỗi: ${error.message}`);
  }
}

/**
 * Cấu hình auto bot scheduler
 */
export function configureAutoBotScheduler(config, api = null) {
  autoBotConfig = { ...autoBotConfig, ...config };
  saveBotConfig(autoBotConfig);
  console.log(chalk.cyan("[AutoBotScheduler] Đã cập nhật cấu hình"));
  if (api) {
    startAutoBotScheduler(api);
  }
}

/**
 * Lấy cấu hình hiện tại
 */
export function getAutoBotConfig() {
  return { ...autoBotConfig };
}
