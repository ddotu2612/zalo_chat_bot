// src/service-hahuyhoang/scheduler/auto-spam-scheduler.js
import schedule from "node-schedule";
import { readGroupSettings, writeGroupSettings, logManagerBot } from "../../utils/io-json.js";
import { MessageType } from "../../api-zalo/index.js";
import { getDataAllGroup } from "../../service-hahuyhoang/info-service/group-info.js";
import chalk from "chalk";
import fs from "fs";
import path from "path";

const configFilePath = path.resolve("./assets/config/scheduler-config.json");

// Đảm bảo thư mục tồn tại
const configDir = path.dirname(configFilePath);
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

/**
 * Load config từ file
 */
function loadSpamConfig() {
  try {
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      const allConfigs = JSON.parse(data);
      return allConfigs.spam || getDefaultSpamConfig();
    }
  } catch (error) {
    console.error(chalk.red("[AutoSpamScheduler] Lỗi load config:"), error.message);
  }
  return getDefaultSpamConfig();
}

/**
 * Save config vào file
 */
function saveSpamConfig(config) {
  try {
    let allConfigs = {};
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      allConfigs = JSON.parse(data);
    }
    allConfigs.spam = config;
    fs.writeFileSync(configFilePath, JSON.stringify(allConfigs, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error(chalk.red("[AutoSpamScheduler] Lỗi save config:"), error.message);
    return false;
  }
}

/**
 * Config mặc định
 */
function getDefaultSpamConfig() {
  return {
    enable: true,
    schedules: [
      { cron: "37 9 * * *", text: "Chào buổi sáng!", images: ["assets/resources/image/good_morning.jpg"] }
    ]
  };
}

/**
 * Cấu hình auto spam scheduler
 * Format: { cron: "cron expression", text: "nội dung", images: ["path/to/image1.jpg", ...] }
 */
let autoSpamConfig = loadSpamConfig();

// Lưu trữ các job đã tạo để có thể cancel khi restart
let scheduledJobs = [];

/**
 * Khởi động scheduler tự động spam tin nhắn cho tất cả nhóm
 */
export function startAutoSpamScheduler(api) {
  // Hủy các job cũ nếu có
  scheduledJobs.forEach(job => {
    if (job) {
      schedule.cancelJob(job);
    }
  });
  scheduledJobs = [];

  if (!autoSpamConfig.enable || autoSpamConfig.schedules.length === 0) {
    console.log(chalk.yellow("[AutoSpamScheduler] Tính năng chưa được kích hoạt"));
    return;
  }

  // Tạo job cho mỗi schedule
  autoSpamConfig.schedules.forEach((scheduleItem, index) => {
    const jobName = `autoSpamSchedule_${index}`;

    const job = schedule.scheduleJob(jobName, scheduleItem.cron, async () => {
      await sendSpamToAllGroups(api, scheduleItem.text, scheduleItem.images || []);
    });

    scheduledJobs.push(job);

    console.log(chalk.green(
      `[AutoSpamScheduler] Đã lên lịch spam lúc ${scheduleItem.cron} với ${scheduleItem.images?.length || 0} ảnh`
    ));
  });

  console.log(chalk.cyan(`[AutoSpamScheduler] Đã khởi động ${autoSpamConfig.schedules.length} lịch spam`));
}

/**
 * Gửi spam tin nhắn (text + hình) cho tất cả nhóm
 */
async function sendSpamToAllGroups(api, text, imagePaths) {
  try {
    console.log(chalk.blue(`[AutoSpamScheduler] Bắt đầu gửi spam cho tất cả nhóm...`));

    const groupSettings = readGroupSettings();
    const allGroups = await getDataAllGroup(api);
    let successCount = 0;
    let failCount = 0;

    // Kiểm tra và chuẩn bị đường dẫn ảnh
    const validImagePaths = [];
    for (const imgPath of imagePaths) {
      const fullPath = path.resolve(imgPath);
      if (fs.existsSync(fullPath)) {
        validImagePaths.push(fullPath);
      } else {
        console.warn(chalk.yellow(`[AutoSpamScheduler] Không tìm thấy file ảnh: ${imgPath}`));
      }
    }

    for (const group of allGroups) {
      const threadId = group.groupId;

      try {
        // Chỉ gửi nếu nhóm có activeBot = true hoặc không có cấu hình
        if (groupSettings[threadId]?.activeBot === false) {
          continue;
        }

        // Gửi tin nhắn với text và hình ảnh
        if (validImagePaths.length > 0) {
          // Gửi với hình ảnh
          await api.sendMessage(
            {
              msg: text || "",
              attachments: validImagePaths,
              ttl: 300000 // 5 phút
            },
            threadId,
            MessageType.GroupMessage
          );
        } else if (text) {
          // Chỉ gửi text
          await api.sendMessage(
            {
              msg: text,
              ttl: 300000
            },
            threadId,
            MessageType.GroupMessage
          );
        }

        successCount++;

        logManagerBot(
          `[AutoSpamScheduler] Đã gửi spam cho nhóm: ${group.name} (${threadId})`
        );

        // Delay nhỏ giữa các lần gửi để tránh spam API
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        failCount++;
        console.error(
          chalk.red(`[AutoSpamScheduler] Lỗi khi gửi spam cho nhóm ${group.groupId}:`),
          error.message
        );
        logManagerBot(`[AutoSpamScheduler] Lỗi nhóm ${group.groupId}: ${error.message}`);
      }
    }

    const logMessage = `[AutoSpamScheduler] Hoàn thành: ${successCount} nhóm thành công, ${failCount} nhóm lỗi`;
    console.log(chalk.green(logMessage));
    logManagerBot(logMessage);

  } catch (error) {
    console.error(chalk.red("[AutoSpamScheduler] Lỗi khi gửi spam:"), error);
    logManagerBot(`[AutoSpamScheduler] Lỗi: ${error.message}`);
  }
}

/**
 * Cấu hình auto spam scheduler
 */
export function configureAutoSpamScheduler(config, api = null) {
  autoSpamConfig = { ...autoSpamConfig, ...config };
  saveSpamConfig(autoSpamConfig);
  console.log(chalk.cyan("[AutoSpamScheduler] Đã cập nhật cấu hình"));

  // Restart scheduler nếu có API
  if (api) {
    startAutoSpamScheduler(api);
  }
}

/**
 * Gửi spam ngay lập tức (không cần chờ cron) - dùng để test
 */
export async function sendSpamNow(api, text, images = []) {
  console.log(chalk.blue("[AutoSpamScheduler] Gửi spam ngay lập tức..."));
  await sendSpamToAllGroups(api, text, images);
}

/**
 * Lấy cấu hình hiện tại
 */
export function getAutoSpamConfig() {
  return { ...autoSpamConfig };
}

/**
 * Thêm schedule mới
 */
export function addSpamSchedule(cron, text, images = [], api = null) {
  autoSpamConfig.schedules.push({ cron, text, images });
  saveSpamConfig(autoSpamConfig);
  console.log(chalk.green(`[AutoSpamScheduler] Đã thêm schedule: ${cron}`));
  if (api) {
    startAutoSpamScheduler(api);
  }
}

/**
 * Xóa schedule
 */
export function removeSpamSchedule(index, api = null) {
  if (index >= 0 && index < autoSpamConfig.schedules.length) {
    autoSpamConfig.schedules.splice(index, 1);
    saveSpamConfig(autoSpamConfig);
    console.log(chalk.yellow(`[AutoSpamScheduler] Đã xóa schedule tại index ${index}`));
    if (api) {
      startAutoSpamScheduler(api);
    }
  }
}

