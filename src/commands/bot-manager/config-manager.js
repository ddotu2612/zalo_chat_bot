// src/commands/bot-manager/config-manager.js
import { 
  configureAutoSpamScheduler, 
  getAutoSpamConfig,
  addSpamSchedule,
  removeSpamSchedule
} from "../../service-hahuyhoang/scheduler/auto-spam-scheduler.js";
import { 
  configureAutoBotScheduler, 
  getAutoBotConfig 
} from "../../service-hahuyhoang/scheduler/auto-bot-scheduler.js";
import { 
  configureAutoAntiScheduler, 
  getAutoAntiConfig 
} from "../../service-hahuyhoang/scheduler/auto-anti-scheduler.js";
import { 
  configureAutoReply, 
  addReplyMessage, 
  removeReplyMessage,
  getAutoReplyConfig 
} from "../../service-hahuyhoang/auto-reply/auto-reply-inbox.js";
import { sendMessageComplete, sendMessageWarning, sendMessageQuery } from "../../service-hahuyhoang/chat-zalo/chat-style/chat-style.js";
import { getGlobalPrefix } from "../../service-hahuyhoang/service.js";
import { removeMention } from "../../utils/format-util.js";

/**
 * Handler chính cho config manager commands
 */
export async function handleConfigManager(api, message, isAdminLevelHighest) {
  if (!isAdminLevelHighest) {
    await sendMessageWarning(api, message, "❌ Chỉ admin cấp cao mới được sử dụng lệnh này!");
    return false;
  }

  const content = removeMention(message);
  const prefix = getGlobalPrefix();
  const parts = content.trim().split(/\s+/);
  
  if (parts.length < 2) {
    await showConfigHelp(api, message);
    return true;
  }

  const command = parts[1].toLowerCase();
  
  switch (command) {
    case "spam":
      return await handleSpamConfig(api, message, parts.slice(2));
    case "bot":
      return await handleBotConfig(api, message, parts.slice(2));
    case "anti":
      return await handleAntiConfig(api, message, parts.slice(2));
    case "reply":
      return await handleReplyConfig(api, message, parts.slice(2));
    case "list":
      return await handleListConfigs(api, message, parts[2]);
    default:
      await showConfigHelp(api, message);
      return true;
  }
}

async function showConfigHelp(api, message) {
  const prefix = getGlobalPrefix();
  const helpText = `📋 **Hướng dẫn Config Manager**

**Cú pháp chung:** \`${prefix}config <type> <action> [params]\`

**Các loại config:**
• \`${prefix}config spam\` - Quản lý auto spam scheduler
• \`${prefix}config bot\` - Quản lý auto bot on/off scheduler  
• \`${prefix}config anti\` - Quản lý auto anti-service scheduler
• \`${prefix}config reply\` - Quản lý auto reply inbox
• \`${prefix}config list <type>\` - Xem config hiện tại

**Ví dụ:**
\`${prefix}config spam add "0 9 * * *" "Chào buổi sáng" "assets/image.jpg"\`
\`${prefix}config reply add hello "Xin chào!" "assets/hello.jpg"\`
\`${prefix}config list spam\`

Nhập \`${prefix}config <type> help\` để xem hướng dẫn chi tiết từng loại.`;

  await sendMessageComplete(api, message, helpText, 60000);
}

// ========== SPAM CONFIG ==========
async function handleSpamConfig(api, message, parts) {
  const action = parts[0]?.toLowerCase();
  
  if (!action || action === "help") {
    const prefix = getGlobalPrefix();
    const helpText = `📨 **Config Auto Spam**

**Thêm lịch spam:**
\`${prefix}config spam add "<cron>" "<text>" "[image1,image2]"\`

**Xóa lịch:**
\`${prefix}config spam remove <index>\`

**Danh sách:**
\`${prefix}config list spam\`

**Bật/tắt:**
\`${prefix}config spam enable\`
\`${prefix}config spam disable\`

**Ví dụ cron:** \`0 9 * * *\` (9h sáng mỗi ngày), \`0 */2 * * *\` (mỗi 2 giờ)`;
    await sendMessageComplete(api, message, helpText, 60000);
    return true;
  }

  switch (action) {
    case "add":
      return await handleSpamAdd(api, message, parts.slice(1));
    case "remove":
      return await handleSpamRemove(api, message, parts[1]);
    case "list":
      return await handleSpamList(api, message);
    case "enable":
      return await handleSpamEnable(api, message, true);
    case "disable":
      return await handleSpamEnable(api, message, false);
    default:
      await sendMessageWarning(api, message, "❌ Action không hợp lệ! Dùng `help` để xem hướng dẫn.");
      return true;
  }
}

async function handleSpamAdd(api, message, parts) {
  if (parts.length < 2) {
    await sendMessageWarning(api, message, "❌ Thiếu tham số! Cần: cron, text, [images]\n\nVí dụ: `config spam add \"0 9 * * *\" \"Chào buổi sáng\" \"assets/image.jpg\"`");
    return true;
  }

  try {
    const config = getAutoSpamConfig();
    const cron = parts[0];
    const text = parts[1];
    
    // Parse images (có thể là string hoặc JSON array)
    let images = [];
    if (parts[2]) {
      try {
        images = JSON.parse(parts[2]);
      } catch {
        // Nếu không parse được JSON, coi như là 1 string đường dẫn
        images = [parts[2]];
      }
    }

    addSpamSchedule(cron, text, images, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã thêm lịch spam:\n• Thời gian: ${cron}\n• Text: ${text}\n• Hình ảnh: ${images.length} file`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleSpamRemove(api, message, indexStr) {
  const index = parseInt(indexStr);
  if (isNaN(index)) {
    await sendMessageWarning(api, message, "❌ Index phải là số!");
    return true;
  }

  try {
    const config = getAutoSpamConfig();
    if (index < 0 || index >= config.schedules.length) {
      await sendMessageWarning(api, message, `❌ Index không hợp lệ! (0-${config.schedules.length - 1})`);
      return true;
    }

    const removed = config.schedules[index];
    removeSpamSchedule(index, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã xóa lịch spam #${index}:\n• ${removed.cron} - ${removed.text}`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleSpamList(api, message) {
  const config = getAutoSpamConfig();
  if (config.schedules.length === 0) {
    await sendMessageComplete(api, message, "📭 Chưa có lịch spam nào được cấu hình.", 60000);
    return true;
  }

  const list = config.schedules.map((s, i) => 
    `${i}. ${s.cron}\n   Text: ${s.text.substring(0, 50)}${s.text.length > 50 ? "..." : ""}\n   Images: ${s.images?.length || 0}`
  ).join("\n\n");

  await sendMessageComplete(
    api, 
    message, 
    `📋 **Danh sách lịch spam** (${config.schedules.length})\n\n${list}\n\n**Trạng thái:** ${config.enable ? "✅ Bật" : "❌ Tắt"}`,
    120000
  );
  return true;
}

async function handleSpamEnable(api, message, enable) {
  try {
    const config = getAutoSpamConfig();
    config.enable = enable;
    configureAutoSpamScheduler(config, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã ${enable ? "bật" : "tắt"} auto spam scheduler!`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

// ========== REPLY CONFIG ==========
async function handleReplyConfig(api, message, parts) {
  const action = parts[0]?.toLowerCase();
  
  if (!action || action === "help") {
    const prefix = getGlobalPrefix();
    const helpText = `💬 **Config Auto Reply Inbox**

**Thêm reply:**
\`${prefix}config reply add <keyword> "<reply>" "[image]"\`

**Xóa reply:**
\`${prefix}config reply remove <keyword>\`

**Set default:**
\`${prefix}config reply default "<reply>" "[image]"\`

**Danh sách:**
\`${prefix}config list reply\`

**Bật/tắt:**
\`${prefix}config reply enable\`
\`${prefix}config reply disable\`

**Ví dụ:**
\`${prefix}config reply add hello "Xin chào! Tôi là bot."\`
\`${prefix}config reply add help "Bạn cần giúp gì?" "assets/help.jpg"\``;
    await sendMessageComplete(api, message, helpText, 60000);
    return true;
  }

  switch (action) {
    case "add":
      return await handleReplyAdd(api, message, parts.slice(1));
    case "remove":
      return await handleReplyRemove(api, message, parts[1]);
    case "default":
      return await handleReplyDefault(api, message, parts.slice(1));
    case "list":
      return await handleReplyList(api, message);
    case "enable":
      return await handleReplyEnable(api, message, true);
    case "disable":
      return await handleReplyEnable(api, message, false);
    default:
      await sendMessageWarning(api, message, "❌ Action không hợp lệ!");
      return true;
  }
}

async function handleReplyAdd(api, message, parts) {
  if (parts.length < 2) {
    await sendMessageWarning(api, message, "❌ Cần: keyword, reply, [image]\n\nVí dụ: `config reply add hello \"Xin chào!\"`");
    return true;
  }

  try {
    const config = getAutoReplyConfig();
    const keyword = parts[0].toLowerCase();
    const reply = parts[1];
    const image = parts[2] || null;

    // Kiểm tra keyword đã tồn tại chưa
    const exists = config.replyMessages.find(r => r.keyword === keyword);
    if (exists) {
      await sendMessageWarning(api, message, `❌ Keyword "${keyword}" đã tồn tại! Dùng "remove" để xóa trước.`);
      return true;
    }

    addReplyMessage(keyword, reply, image);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã thêm auto reply:\n• Keyword: ${keyword}\n• Reply: ${reply.substring(0, 100)}${reply.length > 100 ? "..." : ""}\n• Image: ${image || "Không có"}`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleReplyRemove(api, message, keyword) {
  if (!keyword) {
    await sendMessageWarning(api, message, "❌ Cần keyword để xóa!");
    return true;
  }

  try {
    const config = getAutoReplyConfig();
    const exists = config.replyMessages.find(r => r.keyword === keyword.toLowerCase());
    
    if (!exists) {
      await sendMessageWarning(api, message, `❌ Không tìm thấy keyword "${keyword}"!`);
      return true;
    }

    removeReplyMessage(keyword.toLowerCase());

    await sendMessageComplete(api, message, `✅ Đã xóa auto reply cho keyword: ${keyword}`, 60000);
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleReplyDefault(api, message, parts) {
  if (parts.length < 1) {
    await sendMessageWarning(api, message, "❌ Cần: reply, [image]\n\nVí dụ: `config reply default \"Xin chào! Tôi sẽ phản hồi sớm.\"`");
    return true;
  }

  try {
    const config = getAutoReplyConfig();
    config.defaultReply = parts[0];
    config.defaultImage = parts[1] || null;
    configureAutoReply(config);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã cập nhật default reply:\n• Reply: ${config.defaultReply.substring(0, 100)}\n• Image: ${config.defaultImage || "Không có"}`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleReplyList(api, message) {
  const config = getAutoReplyConfig();
  const replyList = config.replyMessages.map(r => 
    `• "${r.keyword}" → ${r.reply.substring(0, 50)}${r.reply.length > 50 ? "..." : ""}${r.image ? " (có ảnh)" : ""}`
  ).join("\n") || "Chưa có";

  await sendMessageComplete(
    api, 
    message, 
    `📋 **Auto Reply Config**\n\n**Keywords:**\n${replyList}\n\n**Default Reply:**\n${config.defaultReply}\n**Default Image:** ${config.defaultImage || "Không có"}\n\n**Trạng thái:** ${config.enable ? "✅ Bật" : "❌ Tắt"}`,
    120000
  );
  return true;
}

async function handleReplyEnable(api, message, enable) {
  try {
    const config = getAutoReplyConfig();
    config.enable = enable;
    configureAutoReply(config);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã ${enable ? "bật" : "tắt"} auto reply inbox!`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

// ========== BOT CONFIG ==========
async function handleBotConfig(api, message, parts) {
  const action = parts[0]?.toLowerCase();
  
  if (!action || action === "help") {
    const prefix = getGlobalPrefix();
    const helpText = `🤖 **Config Auto Bot On/Off**

**Thêm lịch:**
\`${prefix}config bot add <hour>:<minute> <on|off>\`

**Xóa lịch:**
\`${prefix}config bot remove <index>\`

**Danh sách:**
\`${prefix}config list bot\`

**Bật/tắt:**
\`${prefix}config bot enable\`
\`${prefix}config bot disable\`

**Ví dụ:** 
\`${prefix}config bot add 8:0 on\` (Bật bot lúc 8:00)
\`${prefix}config bot add 22:0 off\` (Tắt bot lúc 22:00)`;
    await sendMessageComplete(api, message, helpText, 60000);
    return true;
  }

  switch (action) {
    case "add":
      return await handleBotAdd(api, message, parts.slice(1));
    case "remove":
      return await handleBotRemove(api, message, parts[1]);
    case "list":
      return await handleBotList(api, message);
    case "enable":
      return await handleBotEnable(api, message, true);
    case "disable":
      return await handleBotEnable(api, message, false);
    default:
      await sendMessageWarning(api, message, "❌ Action không hợp lệ!");
      return true;
  }
}

async function handleBotAdd(api, message, parts) {
  if (parts.length < 2) {
    await sendMessageWarning(api, message, "❌ Cần: hour:minute, action (on/off)\n\nVí dụ: `config bot add 8:0 on`");
    return true;
  }

  try {
    const config = getAutoBotConfig();
    const timeStr = parts[0];
    const action = parts[1].toLowerCase();

    if (action !== "on" && action !== "off") {
      await sendMessageWarning(api, message, "❌ Action phải là 'on' hoặc 'off'!");
      return true;
    }

    const [hour, minute] = timeStr.split(":").map(n => parseInt(n));
    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      await sendMessageWarning(api, message, "❌ Thời gian không hợp lệ! Format: hour:minute (ví dụ: 8:0)");
      return true;
    }

    config.schedules.push({ hour, minute, action });
    configureAutoBotScheduler(config, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã thêm lịch bot:\n• Thời gian: ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}\n• Hành động: ${action === "on" ? "BẬT" : "TẮT"} bot`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleBotRemove(api, message, indexStr) {
  const index = parseInt(indexStr);
  if (isNaN(index)) {
    await sendMessageWarning(api, message, "❌ Index phải là số!");
    return true;
  }

  try {
    const config = getAutoBotConfig();
    if (index < 0 || index >= config.schedules.length) {
      await sendMessageWarning(api, message, `❌ Index không hợp lệ! (0-${config.schedules.length - 1})`);
      return true;
    }

    const removed = config.schedules[index];
    config.schedules.splice(index, 1);
    configureAutoBotScheduler(config, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã xóa lịch bot #${index}:\n• ${String(removed.hour).padStart(2, "0")}:${String(removed.minute).padStart(2, "0")} - ${removed.action}`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleBotList(api, message) {
  const config = getAutoBotConfig();
  if (config.schedules.length === 0) {
    await sendMessageComplete(api, message, "📭 Chưa có lịch bot nào được cấu hình.", 60000);
    return true;
  }

  const list = config.schedules.map((s, i) => 
    `${i}. ${String(s.hour).padStart(2, "0")}:${String(s.minute).padStart(2, "0")} - ${s.action === "on" ? "BẬT" : "TẮT"} bot`
  ).join("\n");

  await sendMessageComplete(
    api, 
    message, 
    `📋 **Danh sách lịch bot** (${config.schedules.length})\n\n${list}\n\n**Trạng thái:** ${config.enable ? "✅ Bật" : "❌ Tắt"}`,
    120000
  );
  return true;
}

async function handleBotEnable(api, message, enable) {
  try {
    const config = getAutoBotConfig();
    config.enable = enable;
    configureAutoBotScheduler(config, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã ${enable ? "bật" : "tắt"} auto bot scheduler!`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

// ========== ANTI CONFIG ==========
async function handleAntiConfig(api, message, parts) {
  const action = parts[0]?.toLowerCase();
  
  if (!action || action === "help") {
    const prefix = getGlobalPrefix();
    const helpText = `🛡️ **Config Auto Anti Service**

**Thêm lịch:**
\`${prefix}config anti add <hour>:<minute> <antilink> <antisticker> <antispam>\`

**Xóa lịch:**
\`${prefix}config anti remove <index>\`

**Danh sách:**
\`${prefix}config list anti\`

**Bật/tắt:**
\`${prefix}config anti enable\`
\`${prefix}config anti disable\`

**Ví dụ:** 
\`${prefix}config anti add 8:0 on on on\` (Bật tất cả lúc 8:00)
\`${prefix}config anti add 22:0 off off off\` (Tắt tất cả lúc 22:00)`;
    await sendMessageComplete(api, message, helpText, 60000);
    return true;
  }

  switch (action) {
    case "add":
      return await handleAntiAdd(api, message, parts.slice(1));
    case "remove":
      return await handleAntiRemove(api, message, parts[1]);
    case "list":
      return await handleAntiList(api, message);
    case "enable":
      return await handleAntiEnable(api, message, true);
    case "disable":
      return await handleAntiEnable(api, message, false);
    default:
      await sendMessageWarning(api, message, "❌ Action không hợp lệ!");
      return true;
  }
}

async function handleAntiAdd(api, message, parts) {
  if (parts.length < 4) {
    await sendMessageWarning(api, message, "❌ Cần: hour:minute, antilink, antisticker, antispam (on/off)\n\nVí dụ: `config anti add 8:0 on on on`");
    return true;
  }

  try {
    const config = getAutoAntiConfig();
    const timeStr = parts[0];
    const antiLink = parts[1].toLowerCase();
    const antiSticker = parts[2].toLowerCase();
    const antiSpam = parts[3].toLowerCase();

    const validActions = ["on", "off"];
    if (!validActions.includes(antiLink) || !validActions.includes(antiSticker) || !validActions.includes(antiSpam)) {
      await sendMessageWarning(api, message, "❌ Các action phải là 'on' hoặc 'off'!");
      return true;
    }

    const [hour, minute] = timeStr.split(":").map(n => parseInt(n));
    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      await sendMessageWarning(api, message, "❌ Thời gian không hợp lệ!");
      return true;
    }

    config.schedules.push({ hour, minute, antiLink, antiSticker, antiSpam });
    configureAutoAntiScheduler(config, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã thêm lịch anti:\n• Thời gian: ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}\n• AntiLink: ${antiLink}\n• AntiSticker: ${antiSticker}\n• AntiSpam: ${antiSpam}`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleAntiRemove(api, message, indexStr) {
  const index = parseInt(indexStr);
  if (isNaN(index)) {
    await sendMessageWarning(api, message, "❌ Index phải là số!");
    return true;
  }

  try {
    const config = getAutoAntiConfig();
    if (index < 0 || index >= config.schedules.length) {
      await sendMessageWarning(api, message, `❌ Index không hợp lệ! (0-${config.schedules.length - 1})`);
      return true;
    }

    const removed = config.schedules[index];
    config.schedules.splice(index, 1);
    configureAutoAntiScheduler(config, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã xóa lịch anti #${index}:\n• ${String(removed.hour).padStart(2, "0")}:${String(removed.minute).padStart(2, "0")}`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

async function handleAntiList(api, message) {
  const config = getAutoAntiConfig();
  if (config.schedules.length === 0) {
    await sendMessageComplete(api, message, "📭 Chưa có lịch anti nào được cấu hình.", 60000);
    return true;
  }

  const list = config.schedules.map((s, i) => 
    `${i}. ${String(s.hour).padStart(2, "0")}:${String(s.minute).padStart(2, "0")} - Link:${s.antiLink} Sticker:${s.antiSticker} Spam:${s.antiSpam}`
  ).join("\n");

  await sendMessageComplete(
    api, 
    message, 
    `📋 **Danh sách lịch anti** (${config.schedules.length})\n\n${list}\n\n**Trạng thái:** ${config.enable ? "✅ Bật" : "❌ Tắt"}`,
    120000
  );
  return true;
}

async function handleAntiEnable(api, message, enable) {
  try {
    const config = getAutoAntiConfig();
    config.enable = enable;
    configureAutoAntiScheduler(config, api);

    await sendMessageComplete(
      api, 
      message, 
      `✅ Đã ${enable ? "bật" : "tắt"} auto anti scheduler!`,
      60000
    );
  } catch (error) {
    await sendMessageWarning(api, message, `❌ Lỗi: ${error.message}`);
  }
  return true;
}

// ========== LIST ALL CONFIGS ==========
async function handleListConfigs(api, message, type) {
  if (!type) {
    const prefix = getGlobalPrefix();
    await sendMessageComplete(api, message, 
      `📋 **Danh sách config types:**\n• spam\n• bot\n• anti\n• reply\n\nDùng: ${prefix}config list <type>`,
      60000
    );
    return true;
  }

  switch (type.toLowerCase()) {
    case "spam":
      return await handleSpamList(api, message);
    case "reply":
      return await handleReplyList(api, message);
    case "bot":
      return await handleBotList(api, message);
    case "anti":
      return await handleAntiList(api, message);
    default:
      await sendMessageWarning(api, message, `❌ Type "${type}" không hợp lệ!`);
      return true;
  }
}
