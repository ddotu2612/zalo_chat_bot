import { startWebServer } from "../web-service/web-server.js";
import { readCommandConfig } from "../utils/io-json.js";
import { initializeScheduler } from "./scheduler/scheduler.js";
import { startAntiConfigCheck } from "./anti-service/index.js";
import { initializeCacheService } from "../utils/link-platform-cache.js";
import { startAutoLockChatScheduler } from "../commands/bot-manager/group-autolock.js";
import { notifyResetGroup } from "../commands/bot-manager/active-bot.js";
// Thêm các service mới
import { startAutoBotScheduler } from "./scheduler/auto-bot-scheduler.js";
import { startAutoAntiScheduler } from "./scheduler/auto-anti-scheduler.js";
import { startAutoSpamScheduler } from "./scheduler/auto-spam-scheduler.js";
import { startGroupHealthMonitor } from "./monitor/group-health-monitor.js";
import { startGroupLimitMonitor } from "./monitor/group-limit-monitor.js";


let globalPrefix = "@";

export function getGlobalPrefix() {
  return globalPrefix;
}

export function setGlobalPrefix(newPrefix) {
  globalPrefix = newPrefix;
}

export async function initService(api) {
  const commandConfig = readCommandConfig();
  globalPrefix = commandConfig.prefix || "";

  await Promise.all([
    initializeCacheService(),
    initializeScheduler(api),
    startAutoLockChatScheduler(api),
    startWebServer(api),
    startAntiConfigCheck(),
    notifyResetGroup(api),
    // Các service mới
    startAutoBotScheduler(api),
    startAutoAntiScheduler(api),
    startAutoSpamScheduler(api),
    startGroupHealthMonitor(api),
    startGroupLimitMonitor(api),
  ]);
}

export async function handleOnChatUser(
  api,
  message,
  isCallGame,
  groupSettings
) {
  // Không cần xử lý gì
}

export async function handleOnReplyFromUser(
  api,
  message,
  groupInfo,
  groupAdmins,
  groupSettings,
  isAdminLevelHighest,
  isAdminBot,
  isAdminBox,
  handleChat
) {
  // Chỉ giữ lại handleActionGroupReply nếu cần
  const { handleActionGroupReply } = await import("../commands/bot-manager/remote-action-group.js");
  
  if (
    await handleActionGroupReply(
      api,
      message,
      groupInfo,
      groupAdmins,
      groupSettings,
      isAdminLevelHighest,
      isAdminBot,
      isAdminBox,
      handleChat
    )
  )
    return true;
  return false;
}
