// src/utils/canvas/group-card.js
import { createCanvas, loadImage, registerFont } from "canvas";
import fs from "fs";
import path from "path";

const toStr  = (v, def = "N/A") => (v ?? def);

// toBool chuẩn mọi kiểu: boolean/number/string("true"/"false"/"1"/"0"/"yes"/"no"/"on"/"off")
const toBool = (v) => {
  if (typeof v === "boolean") return v;
  if (typeof v === "number")  return v !== 0;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (["1","true","yes","on"].includes(s))  return true;
    if (["0","false","no","off",""].includes(s)) return false;
  }
  return !!v;
};

/* ===== Basic drawing ===== */
function roundedRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function drawBG(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1F3141");
  g.addColorStop(1, "#192733");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  const stars = Math.round((W * H) / 9000);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  for (let i = 0; i < stars; i++) {
    const r = Math.random() * 1.8 + 0.4;
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPanel(ctx, x, y, w, h, {
  radius = 22, stroke = "#53E0E6",
  fillAlpha = 0.09, strokeAlpha = 0.95, shadowAlpha = 0.35, lineWidth = 3.5
} = {}) {
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${fillAlpha})`;
  roundedRect(ctx, x, y, w, h, radius, true, false);
  ctx.shadowBlur = 18;
  ctx.shadowColor = `rgba(255,255,255,${shadowAlpha})`;
  ctx.strokeStyle = stroke;
  ctx.globalAlpha = strokeAlpha;
  ctx.lineWidth = lineWidth;
  roundedRect(ctx, x, y, w, h, radius, false, true);
  ctx.restore();
}

function titleGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#9AE6FF");
  g.addColorStop(1, "#7FE7D1");
  return g;
}

/* ===== Text helpers ===== */
function drawWrappedText({ ctx, text, x, y, maxWidth, lineHeight, maxHeight, color = "#FFFFFF" }) {
  ctx.fillStyle = color;
  const words = String(text).split(/\s+/);
  let line = ""; let currY = y;
  const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));
  const lines = [];
  for (const w of words) {
    const t = (line ? line + " " : "") + w;
    if (ctx.measureText(t).width <= maxWidth) line = t;
    else { lines.push(line); line = w; if (lines.length >= maxLines - 1) break; }
  }
  if (lines.length < maxLines && line) lines.push(line);

  const out = [];
  for (let i = 0; i < lines.length; i++) {
    let L = lines[i];
    if (i === maxLines - 1) {
      while (ctx.measureText(L + "…").width > maxWidth && L.length > 0) L = L.slice(0, -1);
      if (L !== lines[i]) L += "…";
    }
    out.push(L);
  }
  for (const s of out) { ctx.fillText(s, x, currY); currY += lineHeight; }
  return currY;
}

function drawOneLine({ ctx, text, x, y, maxWidth }) {
  let s = text ?? "";
  while (ctx.measureText(s).width > maxWidth && s.length > 0) s = s.slice(0, -1);
  if (s !== text) s += "…";
  ctx.fillText(s, x, y);
}

/* ===== Icons ===== */
function drawTickIcon(ctx, x, y, size = 24, color = "#38D373") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 4;
  roundedRect(ctx, x, y - size + 4, size, size, 6, true, false);
  ctx.strokeStyle = "#0B2A17";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 5, y - 6);
  ctx.lineTo(x + 10, y - 2);
  ctx.lineTo(x + 18, y - 12);
  ctx.stroke();
  ctx.restore();
}

function drawSquareIcon(ctx, x, y, size = 24, color = "#2EB0FF") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 4;
  roundedRect(ctx, x, y - size + 4, size, size, 6, true, false);
  ctx.restore();
}

function drawWarnIcon(ctx, x, y, size = 24, color = "#F6C350") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 4;
  roundedRect(ctx, x, y - size + 4, size, size, 6, true, false);
  ctx.fillStyle = "#3A2A00";
  ctx.font = "bold 18px Arial";
  ctx.fillText("!", x + 8, y - 3);
  ctx.restore();
}

/* Chuẩn hoá mô tả */
function normalizeBoxDesc(raw = "") {
  let t = String(raw)
    .replace(/ *([✅☑⚠])/g, "\n$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n").trim();
  if (!t.includes("\n")) t = t.replace(/(?: - |• )/g, "\n✅ ");
  return t;
}

/* ===== Map Zalo setting -> configs cho panel ===== */
export function mapGroupSettings(setting = {}) {
  return [
    { label: "Chặn đổi tên & ảnh đại diện",        enabled: toBool(setting.blockNameAvatar ?? setting.preventUpdateAvtName) },
    { label: "Ký tên quản trị viên",                enabled: toBool(setting.signAdminMsg) },
    { label: "Chỉ quản trị viên thêm thành viên",   enabled: toBool(setting.onlyAdminAddMember) },
    { label: "Chỉ quản trị viên đặt chủ đề",        enabled: toBool(setting.onlyAdminSetTopic) },
    { label: "Lịch sử tin nhắn",                    enabled: toBool(setting.enableMsgHistory) },
    { label: "Khóa tạo bài viết",                   enabled: toBool(setting.lockCreatePost) },
    { label: "Khóa tạo bình chọn",                  enabled: toBool(setting.lockCreatePoll) },
    { label: "Phê duyệt tham gia",                  enabled: toBool(setting.joinAppr) },
    { label: "Khóa gửi tin nhắn",                   enabled: toBool(setting.lockSendMsg) },
    { label: "Khóa xem thành viên",                 enabled: toBool(setting.lockViewMember) },
  ];
}

/* --- giữ thứ tự style mặc định, chỉ ghi đè enabled khi có setting thật --- */
function mergeByLabelOrder(defaultItems, fromSetting = []) {
  const map = new Map(fromSetting.map(i => [i.label, i.enabled]));
  return defaultItems.map(it => ({
    ...it,
    enabled: map.has(it.label) ? map.get(it.label) : it.enabled,
  }));
}

/* ========== MAIN ========== */
export async function createGroupCardV2(groupInfo = {}, configs = []) {
  const W = 1590, H = 1250, PAD = 48, TOP_GAP = 36, BOTTOM_GAP = 24;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  drawBG(ctx, W, H);

  /* Header */
  const HEADER_H = 160;
  drawPanel(ctx, PAD, PAD, W - PAD * 2, HEADER_H, { stroke: "#A58CF7" });

  const AV_R = 60, AV_X = PAD + 36 + AV_R, AV_Y = PAD + HEADER_H / 2;
  try {
    if (groupInfo.avatar) {
      const av = await loadImage(groupInfo.avatar);
      ctx.save();
      ctx.beginPath();
      ctx.arc(AV_X, AV_Y, AV_R, 0, Math.PI * 2);
      ctx.clip(); ctx.drawImage(av, AV_X - AV_R, AV_Y - AV_R, AV_R * 2, AV_R * 2);
      ctx.restore();
    }
  } catch { /* ignore */ }

  ctx.textAlign = "left";
  ctx.fillStyle = titleGrad(ctx, PAD, PAD, W - PAD, PAD + HEADER_H);
  ctx.font = "bold 56px 'Roboto','Segoe UI',Arial,sans-serif";
  ctx.fillText(toStr(groupInfo.name, "Tên cộng đồng"), AV_X + AV_R + 32, PAD + 80);

  ctx.fillStyle = "#E7F5FF";
  ctx.font = "600 34px 'Roboto','Segoe UI',Arial,sans-serif";
  ctx.fillText(`Trưởng Cộng Đồng: ${toStr(groupInfo.ownerName, "Unknown")}`, AV_X + AV_R + 32, PAD + 126);

  /* Layout */
  const L_X = PAD, L_Y = PAD + HEADER_H + TOP_GAP;
  const L_W = Math.round((W - PAD * 3) * 0.44);
  const L_H = 360;

  // Group Info
  drawPanel(ctx, L_X, L_Y, L_W, L_H, { stroke: "#53E0E6" });
  ctx.fillStyle = "#9AE6FF";
  ctx.font = "bold 34px 'Roboto','Segoe UI',Arial,sans-serif";
  ctx.fillText("Group Info", L_X + 24, L_Y + 46);

  let infoY = L_Y + 96; ctx.font = "bold 28px 'Roboto','Segoe UI',Arial,sans-serif";
  const infoLine = (icon, label, value) => {
    const left = `${icon}  ${label}:`;
    ctx.fillStyle = "#E6F1FF"; ctx.fillText(left, L_X + 28, infoY);
    const w = ctx.measureText(left).width + 16;
    ctx.fillStyle = "#FFFFFF";
    drawWrappedText({ ctx, text: String(value ?? "N/A"), x: L_X + 28 + w, y: infoY, maxWidth: L_W - (28 + w) - 20, lineHeight: 34, maxHeight: 34 });
    infoY += 46;
  };

  const memberCount =
    groupInfo.memberCount ??
    groupInfo.totalMember ??
    (Array.isArray(groupInfo.members) ? groupInfo.members.length : groupInfo.members) ??
    (Array.isArray(groupInfo.memVerList) ? groupInfo.memVerList.length : "N/A");

  const adminCount =
    (Array.isArray(groupInfo.adminIds) ? groupInfo.adminIds.length : null) ??
    (Array.isArray(groupInfo.admins) ? groupInfo.admins.length : null) ??
    groupInfo.admins ?? "N/A";

  infoLine("🆔", "ID", toStr(groupInfo.groupId || groupInfo.id));
  infoLine("👑", "Trưởng nhóm", toStr(groupInfo.ownerName, "Unknown"));
  infoLine("👥", "Thành viên", String(memberCount));
  infoLine("🛡️", "Admin", String(adminCount));
  infoLine("📅", "Ngày tạo", toStr(groupInfo.createdAt || groupInfo.createdTime, "N/A"));

  const R_BOTTOM = H - PAD - BOTTOM_GAP;

  // Group Settings
  const S_X = L_X, S_Y = L_Y + L_H + 36, S_W = L_W, S_H = R_BOTTOM - S_Y;
  drawPanel(ctx, S_X, S_Y, S_W, S_H, { stroke: "#53E0E6" });
  ctx.fillStyle = "#9AE6FF";
  ctx.font = "bold 34px 'Roboto','Segoe UI',Arial,sans-serif";
  ctx.fillText("Group Settings", S_X + 24, S_Y + 46);

  const defaultItems = [
    { label: "Chặn đổi tên & ảnh đại diện", enabled: true },
    { label: "Ký tên quản trị viên", enabled: false },
    { label: "Chỉ quản trị viên thêm thành viên", enabled: true },
    { label: "Chỉ quản trị viên đặt chủ đề", enabled: true },
    { label: "Lịch sử tin nhắn", enabled: true },
    { label: "Khóa tạo bài viết", enabled: true },
    { label: "Khóa tạo bình chọn", enabled: false },
    { label: "Phê duyệt tham gia", enabled: true },
    { label: "Khóa gửi tin nhắn", enabled: false },
    { label: "Khóa xem thành viên", enabled: false },
  ];

  // Ưu tiên: configs truyền vào -> merge settings thực (giữ thứ tự) -> mặc định
  const settingObj = groupInfo?.setting || groupInfo?.settings || groupInfo?.mgSetting || {};
  const mapped = Object.keys(settingObj).length ? mapGroupSettings(settingObj) : [];
  const items = (configs && configs.length)
    ? configs
    : (mapped.length ? mergeByLabelOrder(defaultItems, mapped) : defaultItems);

  ctx.textAlign = "left"; ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 28px 'Roboto','Segoe UI',Arial,sans-serif";
  const bullet = ok => ok ? "☑" : "☒";
  let sy = S_Y + 96;
  for (const it of items) {
    drawOneLine({ ctx, text: `${bullet(it.enabled)}  ${it.label}`, x: S_X + 24, y: sy, maxWidth: S_W - 48 });
    sy += 42; if (sy > S_Y + S_H - 12) break;
  }

  // Group Description
  const R_X = L_X + L_W + PAD, R_Y = L_Y, R_W = W - R_X - PAD, R_H = R_BOTTOM - R_Y;
  drawPanel(ctx, R_X, R_Y, R_W, R_H, { stroke: "#A58CF7" });
  ctx.fillStyle = "#69D2DF";
  ctx.font = "bold 27px 'Roboto','Segoe UI',Arial,sans-serif";
  ctx.fillText("Group Description", R_X + 24, R_Y + 46);

  const descColor = "rgba(255,255,255,0.9)";
  const desc = normalizeBoxDesc(toStr(groupInfo.desc, ""));
  const lines = desc.split("\n");

  let yCur = R_Y + 96;
  const lineH = 28;
  const maxW = R_W - 60;

  for (let line of lines) {
    if (!line.trim()) { yCur += lineH; continue; }

    const isHeader = /^⚡/.test(line);
    const isCheck  = /^✅/.test(line);
    const isBlue   = /^☑/.test(line);
    const isWarn   = /^⚠/.test(line);

    let xStart = R_X + 24;
    ctx.fillStyle = descColor;

    if (isCheck || isBlue || isWarn) {
      if (isCheck) drawTickIcon(ctx, xStart, yCur, 22, "#35D07F");
      else if (isBlue) drawSquareIcon(ctx, xStart, yCur, 22, "#43B0FF");
      else drawWarnIcon(ctx, xStart, yCur, 22, "#F6C350");
      xStart += 30;
      ctx.font = "bold 24px 'Roboto','Segoe UI',Arial,sans-serif";
      drawOneLine({ ctx, text: line.replace(/^[✅☑⚠]\s*/, ""), x: xStart, y: yCur, maxWidth: maxW - 30 });
    } else if (isHeader) {
      ctx.fillStyle = "#FFE38C";
      ctx.font = "600 24px 'Roboto','Segoe UI',Arial,sans-serif";
      drawOneLine({ ctx, text: line, x: xStart, y: yCur, maxWidth: maxW });
    } else {
      ctx.font = "bold 24px 'Roboto','Segoe UI',Arial,sans-serif";
      drawOneLine({ ctx, text: line, x: xStart, y: yCur, maxWidth: maxW });
    }

    yCur += lineH;
    if (yCur > R_Y + R_H - 12) break;
  }

  // Export
  const outPath = path.resolve(`./assets/temp/group_card_${Date.now()}.png`);
  await new Promise((res, rej) => {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const out = fs.createWriteStream(outPath);
    canvas.createPNGStream().pipe(out);
    out.on("finish", res); out.on("error", rej);
  });
  return outPath;
}
