import schedule from "node-schedule";
import { MessageMention, MessageType } from "zlbotdqt";

import { getIO } from "../web-service/web-server.js";

import { getBotId, isAdmin, admins, checkDisableProphylacticConfig } from "../index.js";

// Chỉ giữ lại các anti-service cần thiết
import { antiLink } from "../service-hahuyhoang/anti-service/anti-link.js";
import { antiSpam } from "../service-hahuyhoang/anti-service/anti-spam.js";
import { antiSticker } from "../service-hahuyhoang/anti-service/anti-sticker.js";
import { handleAutoJoin } from "../service-hahuyhoang/anti-service/auto-join.js";

// Thêm auto reply
import { handleAutoReplyInbox } from "../service-hahuyhoang/auto-reply/auto-reply-inbox.js";


import { Reactions } from "../api-zalo/index.js";
import { handleOnChatUser, handleOnReplyFromUser } from "../service-hahuyhoang/service.js";

import { getGroupAdmins, getGroupInfoData } from "../service-hahuyhoang/info-service/group-info.js";
import { getUserInfoData } from "../service-hahuyhoang/info-service/user-info.js";

import { handleAdminHighLevelCommands } from "../commands/bot-manager/admin-manager.js";

import { pushMessageToWebLog } from "../utils/io-json.js";
import { handleCommand, initGroupSettings, handleCommandPrivate } from "../commands/command.js";
import { logMessageToFile, readGroupSettings } from "../utils/io-json.js";

import { isUserBlocked } from "../commands/bot-manager/group-manage.js";

import { checkGroupHealth } from "../core/group-state/group-state.check.js";

const userLastMessageTime = new Map();
const COOLDOWN_TIME = 1000;

const lastBusinessCardTime = new Map();
const BUSINESS_CARD_COOLDOWN = 60 * 60 * 1000;

async function canReplyToUser(senderId) {
  const currentTime = Date.now();
  const lastMessageTime = userLastMessageTime.get(senderId);

  if (!lastMessageTime || currentTime - lastMessageTime >= COOLDOWN_TIME) {
    userLastMessageTime.set(senderId, currentTime);
    return true;
  }
  return false;
}


schedule.scheduleJob("*/1 * * * *", () => {
  const currentTime = Date.now();
  for (const [userId, lastTime] of userLastMessageTime.entries()) {
    if (currentTime - lastTime > 60000) {
      userLastMessageTime.delete(userId);
    }
  }
  for (const [userId, lastTime] of lastBusinessCardTime.entries()) {
    if (currentTime - lastTime > BUSINESS_CARD_COOLDOWN) {
      lastBusinessCardTime.delete(userId);
    }
  }
  checkDisableProphylacticConfig();
});

export async function messagesUser(api, message) {
  const senderId = message.data.uidFrom;
  const threadId = message.threadId;
  let content = message.data.content;
  const isPlainText = typeof message.data.content === "string";
  const senderName = message.data.dName;
  let isAdminLevelHighest = false;
  let isAdminBot = false;
  isAdminLevelHighest = isAdmin(senderId);
  isAdminBot = isAdmin(senderId, threadId);
  const idBot = getBotId();
  const io = getIO();
  let isSelf = idBot === senderId;

  switch (message.type) {
    case MessageType.DirectMessage: {
      const userInfo = await getUserInfoData(api, senderId);
      pushMessageToWebLog(io, "Tin Nhắn Riêng Tư", senderName, content, userInfo.avatar);
      
      // Xử lý auto reply trước
      if (await handleAutoReplyInbox(api, message)) {
        break; // Đã reply tự động, không cần xử lý tiếp
      }
      
      if (isPlainText) {
        content = content.trim();
        const logMessage = `Có Mesage Riêng tư mới:
      - Sender Name: [ ${senderName} ] | ID: ${threadId}
      - Content: ${content}\n`;
        logMessageToFile(logMessage);
        let continueProcessingChat = true;
        continueProcessingChat = !isUserBlocked(senderId);
        continueProcessingChat = continueProcessingChat && (await canReplyToUser(senderId));
        continueProcessingChat = continueProcessingChat && !(await handleOnReplyFromUser(api, message));
        if (continueProcessingChat) {
          const commandResult = await handleCommandPrivate(api, message);
          continueProcessingChat = continueProcessingChat && commandResult === 1 && !isSelf;
        }
      }
      break; 
    } 
    case MessageType.GroupMessage: {
      let groupAdmins = [];
      let nameGroup = "";
      let isAdminBox = false;
      let botIsAdminBox = false;
      let groupInfo = {};

      if (threadId) {
        groupInfo = await getGroupInfoData(api, threadId);
        groupAdmins = await getGroupAdmins(groupInfo);
        botIsAdminBox = groupAdmins.includes(idBot.toString());
        nameGroup = groupInfo.name;
        isAdminBox = isAdmin(senderId, threadId, groupAdmins);
      }

      if (isPlainText) {
        content = content.trim();
        const logMessage = `Có Mesage nhóm mới:
              - Tên Nhóm: ${nameGroup} | Group ID: ${threadId}
              - Người Gửi: ${senderName} | Sender ID: ${senderId}
              - Nội Dung: ${content}\n`;
        logMessageToFile(logMessage);
      }

      const groupSettings = readGroupSettings();
      initGroupSettings(groupSettings, threadId, nameGroup);
      pushMessageToWebLog(io, nameGroup, senderName, content, groupInfo.avt);

      // Bỏ qua tin nhắn [bot-check] từ bot để tránh vòng lặp vô hạn
      if (isSelf && isPlainText && content === "[bot-check]") {
        return;
      }

      // Đã có group-health-monitor chạy định kỳ (mỗi 30 phút) để check group health
      // Không cần check mỗi khi có tin nhắn mới để tránh spam [bot-check]
      // Nếu cần check ngay, có thể bật lại đoạn code dưới:
      // if (!isSelf) {
      //   const isHealthy = await checkGroupHealth(api, threadId, groupInfo, getBotId());
      //   if (!isHealthy) return;
      // }
      
      let handleChat = true;
      
      // Chỉ giữ lại các anti-service cần thiết
      handleChat = handleChat && !(await antiSpam(api, message, groupInfo, isAdminBox, groupSettings, botIsAdminBox, isSelf));
      handleChat = handleChat && !(await antiSticker(api, message, groupSettings, isAdminBox, botIsAdminBox, isSelf));
      handleChat = handleChat && !isUserBlocked(senderId);
      const numberHandleCommand = await handleCommand(
        api,
        message,
        groupInfo,
        groupAdmins,
        groupSettings,
        isAdminLevelHighest,
        isAdminBot,
        isAdminBox,
        handleChat
      );
      if (isPlainText) {
        handleChat = handleChat && groupSettings[threadId].activeBot === true;
        handleChat = handleChat && !isSelf;
        if (handleChat || (!isSelf && isAdminBot)) {
          await handleOnChatUser(api, message, false, groupSettings);
        }
        if (handleChat || isAdminBot) {
          handleChat = await handleOnReplyFromUser(
            api,
            message,
            groupInfo,
            groupAdmins,
            groupSettings,
            isAdminLevelHighest,
            isAdminBot,
            isAdminBox,
            handleChat || isAdminBot
          );
        }
      }

      // Chỉ giữ lại anti-link và auto-join
      await Promise.all([
        antiLink(api, message, isAdminBox, groupSettings, botIsAdminBox, isSelf),
        handleAutoJoin(api, message, groupSettings, botIsAdminBox, isSelf),
      ]);
      break;
    }
  }
}
