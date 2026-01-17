// src/service-hahuyhoang/auto-reply/auto-reply-inbox.js
import { MessageType } from "../../api-zalo/index.js";
import { readGroupSettings, logManagerBot } from "../../utils/io-json.js";
import { sendMessageComplete } from "../chat-zalo/chat-style/chat-style.js";
import { isAdmin } from "../../index.js";
import chalk from "chalk";
import fs from "fs";
import path from "path";

const configFilePath = path.resolve("./assets/config/scheduler-config.json");
const configDir = path.dirname(configFilePath);
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

function loadReplyConfig() {
  try {
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      const allConfigs = JSON.parse(data);
      return allConfigs.reply || getDefaultReplyConfig();
    }
  } catch (error) {
    console.error(chalk.red("[AutoReplyInbox] Lỗi load config:"), error.message);
  }
  return getDefaultReplyConfig();
}

function saveReplyConfig(config) {
  try {
    let allConfigs = {};
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, "utf-8");
      allConfigs = JSON.parse(data);
    }
    allConfigs.reply = config;
    fs.writeFileSync(configFilePath, JSON.stringify(allConfigs, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error(chalk.red("[AutoReplyInbox] Lỗi save config:"), error.message);
    return false;
  }
}

function getDefaultReplyConfig() {
  return {
    enable: true,
    replyMessages: [],
    defaultReply: "Xin chào! Tôi sẽ phản hồi bạn sớm nhất có thể.",
    defaultImage: null,
    ignoreAdmins: true,
    cooldown: 5000
  };
}

/**
 * Cấu hình auto reply inbox
 */
let autoReplyConfig = loadReplyConfig();

// Map lưu thời gian reply cuối cùng của mỗi user
const lastReplyTime = new Map();

/**
 * Xử lý auto reply cho tin nhắn inbox
 */
export async function handleAutoReplyInbox(api, message) {
  if (!autoReplyConfig.enable) {
    console.log(chalk.yellow(`[AutoReplyInbox] Tính năng chưa được bật`));
    return false;
  }

  const senderId = message.data.uidFrom;
  const threadId = message.threadId;
  const content = typeof message.data.content === "string"
    ? message.data.content.trim().toLowerCase()
    : "";

  // Kiểm tra cooldown
  const now = Date.now();
  const lastTime = lastReplyTime.get(senderId) || 0;
  if (now - lastTime < autoReplyConfig.cooldown) {
    console.log(chalk.yellow(`[AutoReplyInbox] Đang trong cooldown cho ${senderId}`));
    return false;
  }

  // Bỏ qua admin nếu cấu hình
  if (autoReplyConfig.ignoreAdmins && isAdmin(senderId)) {
    console.log(chalk.yellow(`[AutoReplyInbox] Bỏ qua admin ${senderId} (ignoreAdmins = true)`));
    return false;
  }

  // Tìm reply phù hợp
  let replyMessage = null;
  let replyImage = null;

  // Tìm theo keyword
  for (const config of autoReplyConfig.replyMessages) {
    if (content.includes(config.keyword.toLowerCase())) {
      replyMessage = config.reply;
      replyImage = config.image || null;
      break;
    }
  }

  // Nếu không tìm thấy, dùng default reply
  if (!replyMessage) {
    replyMessage = autoReplyConfig.defaultReply;
    replyImage = autoReplyConfig.defaultImage;
  }

  // Gửi reply
  try {
    console.log(chalk.blue(`[AutoReplyInbox] Đang gửi reply cho ${message.data.dName} (${senderId}): ${replyMessage.substring(0, 50)}...`));

    // Kiểm tra file ảnh có tồn tại không
    let imagePath = null;
    if (replyImage) {
      const fullPath = path.resolve(replyImage);
      if (fs.existsSync(fullPath)) {
        imagePath = fullPath;
      } else {
        console.warn(chalk.yellow(`[AutoReplyInbox] Không tìm thấy file ảnh: ${replyImage}`));
      }
    }

    // Gửi tin nhắn với hoặc không có ảnh
    // Dùng api.sendMessage trực tiếp để tránh lỗi quote với DirectMessage
    if (imagePath) {
      await api.sendMessage(
        {
          msg: replyMessage,
          attachments: [imagePath],
          ttl: 300000
        },
        threadId,
        MessageType.DirectMessage
      );
    } else {
      // Gửi tin nhắn text trực tiếp, không quote để tránh lỗi
      await api.sendMessage(
        {
          msg: replyMessage,
          ttl: 300000
        },
        threadId,
        MessageType.DirectMessage
      );
    }

    // Cập nhật thời gian reply
    lastReplyTime.set(senderId, now);

    console.log(chalk.green(`[AutoReplyInbox] ✅ Đã reply thành công cho ${message.data.dName} (${senderId})`));
    logManagerBot(
      `[AutoReplyInbox] Đã reply cho ${message.data.dName} (${senderId}): ${replyMessage.substring(0, 50)}...`
    );

    return true;
  } catch (error) {
    console.error(chalk.red("[AutoReplyInbox] ❌ Lỗi khi gửi reply:"), error);
    logManagerBot(`[AutoReplyInbox] Lỗi: ${error.message}`);
    return false;
  }
}

/**
 * Dọn dẹp lastReplyTime map định kỳ
 */
setInterval(() => {
  const now = Date.now();
  const COOLDOWN_CLEANUP = 60000; // 1 phút

  for (const [userId, lastTime] of lastReplyTime.entries()) {
    if (now - lastTime > COOLDOWN_CLEANUP) {
      lastReplyTime.delete(userId);
    }
  }
}, 300000); // Mỗi 5 phút

/**
 * Cấu hình auto reply
 */
export function configureAutoReply(config) {
  autoReplyConfig = { ...autoReplyConfig, ...config };
  saveReplyConfig(autoReplyConfig);
  console.log(chalk.cyan("[AutoReplyInbox] Đã cập nhật cấu hình"));
}

/**
 * Lấy cấu hình hiện tại
 */
export function getAutoReplyConfig() {
  return { ...autoReplyConfig };
}

/**
 * Thêm reply message mới
 */
export function addReplyMessage(keyword, reply, image = null) {
  autoReplyConfig.replyMessages.push({ keyword, reply, image });
  saveReplyConfig(autoReplyConfig);
  console.log(chalk.green(`[AutoReplyInbox] Đã thêm reply cho keyword: ${keyword}`));
}

/**
 * Xóa reply message
 */
export function removeReplyMessage(keyword) {
  autoReplyConfig.replyMessages = autoReplyConfig.replyMessages.filter(
    item => item.keyword !== keyword
  );
  saveReplyConfig(autoReplyConfig);
  console.log(chalk.yellow(`[AutoReplyInbox] Đã xóa reply cho keyword: ${keyword}`));
}
