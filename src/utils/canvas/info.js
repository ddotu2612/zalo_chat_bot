// src/utils/canvas/info.js
import { createCanvas, loadImage } from "canvas";
import fs from "fs";
import path from "path";
import os from "os";
import { execSync } from "child_process";
import * as cv from "./index.js";
import { formatCurrency } from "../format-util.js";
import { fileURLToPath } from "url";



const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* ========== Helpers ========== */
function formatNumber(num) {
  if (num === null || num === undefined || isNaN(num)) return "N/A";
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
function hasFinite(n) { return Number.isFinite(n) && n > 0; }
// ---- Rainbow ring without createConicGradient (node-canvas compatible) ----
// Rainbow ring compatible với node-canvas (KHÔNG dùng createConicGradient)
// Rainbow ring compatible với node-canvas (KHÔNG dùng createConicGradient)
function drawRainbowRing(ctx, cx, cy, r, w = 10) {
  // Vòng nền nhạt + glow nhẹ cho đẹp
  ctx.save();
  ctx.lineWidth = w;
  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.shadowColor = "rgba(255,255,255,0.35)";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r - w / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Vẽ nhiều cung nhỏ HSL để giả lập "cầu vồng"
  ctx.save();
  ctx.lineWidth = w;
  ctx.lineCap = "butt";
  const steps = 360;            // 1°/cung; tăng thành 180 để nhanh hơn
  const start = -Math.PI / 2;   // bắt đầu từ đỉnh

  for (let i = 0; i < steps; i++) {
    const a1 = start + (i    ) * (Math.PI * 2 / steps);
    const a2 = start + (i + 1) * (Math.PI * 2 / steps);
    ctx.strokeStyle = `hsl(${i}, 100%, 60%)`;
    ctx.beginPath();
    ctx.arc(cx, cy, r - w / 2, a1, a2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNewThemeBackground(ctx, width, height) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0.00, "#0E2030");
  g.addColorStop(0.55, "#0B1826");
  g.addColorStop(1.00, "#0A1320");   
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 5; i++) {
    const r = 180 + Math.random() * 220;
    const x = Math.random() * width;
    const y = Math.random() * height;
    const radial = ctx.createRadialGradient(x, y, 0, x, y, r);
    radial.addColorStop(0, "rgba(120,200,255,0.22)"); // cyan nhạt
    radial.addColorStop(1, "rgba(120,200,255,0)");
    ctx.fillStyle = radial;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  const starCount = Math.round((width * height) / 9000);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < starCount; i++) {
    const r = Math.random() * 1.8 + 0.4;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < Math.max(6, Math.floor(starCount * 0.02)); i++) {
    const r = Math.random() * 2.6 + 1.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function newThemeTextGradient(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.00, "#9AE6FF"); 
  g.addColorStop(0.60, "#8B9CFD"); 
  g.addColorStop(1.00, "#7FE7D1"); 
  return g;
}



export function hanldeNameUser(name) {
  const words = (name || "").split(" ");
  let line1 = "", line2 = "";
  if ((name || "").length <= 16) return [name || "", ""];
  if (words.length === 1) {
    line1 = name.substring(0, 16);
    line2 = name.substring(16);
  } else {
    for (let i = 0; i < words.length; i++) {
      if ((line1 + " " + words[i]).trim().length <= 16) {
        line1 += (line1 ? " " : "") + words[i];
      } else { line2 = words.slice(i).join(" "); break; }
    }
  }
  return [line1.trim(), line2.trim()];
}
export function handleNameLong(text, lengthLine = 16) {
  const words = (text || "").split(" ");
  const lines = []; let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= lengthLine) current += (current ? " " : "") + w;
    else { if (current) lines.push(current.trim()); current = w; }
  }
  if (current) lines.push(current.trim());
  if (lines.length === 0) lines.push(text || "");
  return { lines, totalLines: lines.length };
}

/* -------- Disk fetch (Ubuntu/Windows) -------- */
function fetchDiskStats() {
  try {
    if (process.platform === "win32") {
      try {
        const psCmd =
          `powershell -NoProfile -Command "$d=(Get-CimInstance Win32_LogicalDisk | Where-Object {$_.DriveType -eq 3});` +
          `$o=@{total=($d|Measure-Object -Property Size -Sum).Sum; free=($d|Measure-Object -Property FreeSpace -Sum).Sum};` +
          `$o|ConvertTo-Json -Compress"`;
        const raw = execSync(psCmd, { encoding: "utf8" }).trim();
        const obj = JSON.parse(raw);
        const total = Number(obj.total);
        const free = Number(obj.free);
        if (Number.isFinite(total) && total > 0) {
          const used = total - free;
          return { totalGB: total / (1024 ** 3), usedGB: used / (1024 ** 3) };
        }
      } catch {}
      try {
        const out = execSync("wmic logicaldisk get size,freespace,drivetype", { encoding: "utf8" });
        const lines = out.split(/\r?\n/).slice(1).filter(Boolean);
        let total = 0, free = 0;
        for (const line of lines) {
          const parts = line.trim().split(/\s+/);
          if (parts.length >= 3) {
            const [freeStr, sizeStr, typeStr] = parts;
            if (Number(typeStr) === 3) {
              const f = Number(freeStr), s = Number(sizeStr);
              if (Number.isFinite(f)) free += f;
              if (Number.isFinite(s)) total += s;
            }
          }
        }
        if (total > 0) {
          return { totalGB: total / (1024 ** 3), usedGB: (total - free) / (1024 ** 3) };
        }
      } catch {}
    } else {
      const out = execSync("df -kP /", { encoding: "utf8" }).trim();
      const line = out.split(/\r?\n/)[1];
      if (line) {
        const parts = line.trim().split(/\s+/);
        const blocks = Number(parts[1]);
        const used = Number(parts[2]);
        if (Number.isFinite(blocks) && blocks > 0) {
          const totalGB = (blocks * 1024) / (1024 ** 3);
          const usedGB  = (used * 1024) / (1024 ** 3);
          return { totalGB, usedGB };
        }
      }
      const out2 = execSync("df -k --output=size,used,fstype | tail -n +2", { encoding: "utf8" }).trim();
      let totalK = 0, usedK = 0;
      out2.split(/\r?\n/).forEach(l => {
        const p = l.trim().split(/\s+/);
        if (p.length >= 3) {
          const size = Number(p[0]);
          const used = Number(p[1]);
          const type = p[2];
          if (!["tmpfs", "devtmpfs", "squashfs"].includes(type) && Number.isFinite(size) && Number.isFinite(used)) {
            totalK += size; usedK += used;
          }
        }
      });
      if (totalK > 0) {
        return { totalGB: (totalK * 1024) / (1024 ** 3), usedGB: (usedK * 1024) / (1024 ** 3) };
      }
    }
  } catch {}
  return { totalGB: NaN, usedGB: NaN };
}

function drawCard(
  ctx, x, y, w, h,
  {
    fillAlpha = 0.15,                
    strokeAlpha = 0.35,
    borderRadius = 18,
    strokeColor = null,               
    glowAlpha = 0.45,
    glowBlur  = 16,
    screenAlpha = 0.06
  } = {}
) {
  ctx.save();

  // Nền mờ (glass)
  ctx.fillStyle = `rgba(0,0,0,${fillAlpha})`;
  cv.roundRect(ctx, x, y, w, h, borderRadius, true, false);

  // Lớp brighten dùng SCREEN để đồng nhất độ sáng
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(255,255,255,${screenAlpha})`;
  cv.roundRect(ctx, x, y, w, h, borderRadius, true, false);

  // Trở lại chế độ normal để vẽ viền
  ctx.globalCompositeOperation = "source-over";

  // Viền trắng mờ cơ bản
  ctx.strokeStyle = `rgba(255,255,255,${strokeAlpha})`;
  ctx.lineWidth  = 2;
  cv.roundRect(ctx, x, y, w, h, borderRadius, false, true);

  // Nếu có màu viền riêng -> vẽ thêm viền màu + glow
  if (strokeColor) {
    ctx.save();
    ctx.shadowColor = `rgba(255,255,255,${glowAlpha})`;
    ctx.shadowBlur  = glowBlur;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth   = 3;
    cv.roundRect(ctx, x, y, w, h, borderRadius, false, true);
    ctx.restore();
  }

  ctx.restore();
}


function drawTitle(ctx, text, cx, y) {
  ctx.textAlign = "center";
  ctx.font = "bold 34px Tahoma";
  ctx.fillStyle = newThemeTextGradient(ctx, cx - 200, y - 24, cx + 200, y + 24);
  ctx.fillText(text, cx, y);

  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 160, y + 12);
  ctx.lineTo(cx + 160, y + 12);
  ctx.stroke();
}

function drawKV(ctx, icon, label, value, x, y, minLeftWidth = 210) {
  ctx.textAlign = "left";

  // Nhãn (trái)
  ctx.font = "600 20px Tahoma";
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  const left = `${icon} ${label}`;
  ctx.fillText(left, x, y);
  const leftW = ctx.measureText(left).width;

  // Giá trị (phải)
  ctx.font = "20px Tahoma";
  ctx.fillStyle = "#E6F1FF";
  const startValueX = x + Math.max(minLeftWidth, leftW) + 16;
  ctx.fillText(String(value ?? "N/A"), startValueX, y);
}

function drawDonut(ctx, cx, cy, r, percent, labelTop, labelBottom) {
  const p = Math.max(0, Math.min(1, Number(percent) || 0));

  const trackWidth = Math.max(10, Math.round(r * 0.28));

  // nền mờ nhẹ
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // vòng track
  ctx.lineWidth = trackWidth;
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.beginPath();
  ctx.arc(cx, cy, r - trackWidth / 2, 0, Math.PI * 2);
  ctx.stroke();

  // vòng progress
  const start = -Math.PI / 2;
  const end = start + p * Math.PI * 2;
  ctx.strokeStyle = "#FF7F7F";
  ctx.beginPath();
  ctx.arc(cx, cy, r - trackWidth / 2, start, end);
  ctx.stroke();

  // % ở giữa vòng
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${Math.round(r * 0.34)}px Tahoma`; // co chữ nhỏ lại theo bán kính
  ctx.fillText(`${(p * 100).toFixed(1)}%`, cx, cy);

  // nhãn dưới
  const baseY = cy + r + 10;
  ctx.font = "600 18px Tahoma";
  ctx.fillText(labelTop, cx, baseY);
  ctx.font = "16px Tahoma";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(labelBottom, cx, baseY + 20);
}


/* ========== BOT DETAIL 1700×1050 (giống ảnh #2) ========== */
export async function createBotInfoImage(
  botInfo,
  uptime,
  botStats,
  onConfigs = [],
  offConfigs = []
) {
  const W = 1700, H = 1050, PAD = 36;

  // ==== RAM ====
  const totalMemGB = os.totalmem() / (1024 ** 3);
  const freeMemGB  = os.freemem() / (1024 ** 3);
  const usedMemGB  = Math.max(totalMemGB - freeMemGB, 0);

  // ==== Disk (auto) + fallback ====
  let diskFetched = fetchDiskStats();
  if (!hasFinite(diskFetched.totalGB) || !hasFinite(diskFetched.usedGB)) {
    if (hasFinite(Number(botStats?.diskTotalGB)) && hasFinite(Number(botStats?.diskUsedGB))) {
      diskFetched = { totalGB: Number(botStats.diskTotalGB), usedGB: Number(botStats.diskUsedGB) };
    }
  }
  const hasDisk = hasFinite(diskFetched.totalGB) && hasFinite(diskFetched.usedGB);

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

// Background: ép dùng ảnh local
drawNewThemeBackground(ctx, W, H);

// ==== Header gọn: avatar tròn + viền cầu vồng + tên nhỏ ====
// Bạn có thể chỉnh 3 tham số này để “nhỏ/gọn” hơn nữa
const AV_R = 42;                 // bán kính avatar (gợi ý 38–48)
const AV_X = PAD + AV_R;
const AV_Y = PAD + AV_R;

// Vẽ avatar + viền cầu vồng
try {
  if (botInfo?.avatar && cv.isValidUrl(botInfo.avatar)) {
    const av = await loadImage(botInfo.avatar);

    // Ảnh tròn
    ctx.save();
    ctx.beginPath();
    ctx.arc(AV_X, AV_Y, AV_R - 5, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      av,
      AV_X - (AV_R - 5),
      AV_Y - (AV_R - 5),
      (AV_R - 5) * 2,
      (AV_R - 5) * 2
    );
    ctx.restore();

    // Viền cầu vồng mảnh
    drawRainbowRing(ctx, AV_X, AV_Y, AV_R, 6);
  } else {
    // Fallback khi không có avatar
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.beginPath();
    ctx.arc(AV_X, AV_Y, AV_R - 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawRainbowRing(ctx, AV_X, AV_Y, AV_R, 6);
  }
} catch {
  // Nếu load lỗi vẫn vẽ viền
  drawRainbowRing(ctx, AV_X, AV_Y, AV_R, 6);
}

// Tên + Uptime (nhỏ gọn)
const displayName = "Van Trung"; // cố định theo yêu cầu
ctx.fillStyle = "#fff";
ctx.textAlign = "left";

// Tên nhỏ gọn (đẩy xuống thấp hơn 10px)
ctx.font = "bold 28px Tahoma";
ctx.fillStyle = "#fff";
ctx.fillText(displayName, AV_X + AV_R + 14, PAD + 36); // từ 26 → 36

// Uptime (đẩy xuống và tô màu đỏ cam)
ctx.font = "18px Tahoma";
ctx.fillStyle = "#fff"; // đỏ (bạn có thể dùng "#fff" hoặc gradient)
ctx.fillText(`Uptime: ${uptime || "N/A"}`, AV_X + AV_R + 14, PAD + 64); // từ 50 → 64



// ==== Bố cục 2 cột (cột trái hẹp hơn, cột phải rộng hơn) ====
// 52% cho cột trái, còn lại cho cột phải
const COL_W = Math.round((W - PAD * 3) * 0.48);  
const LEFT_X  = PAD;
const RIGHT_X = LEFT_X + COL_W + PAD;
let leftY = PAD + 110;

// ---- System Info ----
const SYS_H = 260;
drawCard(ctx, LEFT_X, leftY, COL_W, SYS_H, {
  fillAlpha: 0.16, screenAlpha: 0.07,
  strokeAlpha: 0.35, strokeColor: "#22D3EE", // cyan
  glowAlpha: 0.45, glowBlur: 16
});
drawTitle(ctx, "System Info", LEFT_X + COL_W/2, leftY + 56);

let y = leftY + 102;
const x = LEFT_X + 34;
drawKV(ctx, "🧩", "Phiên bản",      botStats?.version ?? "N/A",                       x, y); y += 36;
drawKV(ctx, "💾", "Bộ nhớ bot",     botStats?.memoryUsage ?? "N/A",                   x, y); y += 36;
drawKV(ctx, "🖥️", "Hệ điều hành",   botStats?.os ?? `${os.type()} ${os.release()}`,   x, y); y += 36;
drawKV(ctx, "🧠", "CPU Model",      botStats?.cpuModel ?? (os.cpus()?.[0]?.model || "N/A"), x, y);

// ---- Resource Usage ----
leftY += SYS_H + 24;                         // dịch xuống dưới System
const RES_H = 240;

drawCard(ctx, LEFT_X, leftY, COL_W, RES_H, { // vẽ card ngay tại leftY
  fillAlpha: 0.16,
  screenAlpha: 0.07,
  strokeAlpha: 0.48,                          // viền rõ hơn
  strokeColor: "#00e836ff",                     // cyan (cùng tông System)
  glowAlpha: 0.45,
  glowBlur: 16,
});

drawTitle(ctx, "Resource Usage", LEFT_X + COL_W/2, leftY + 54);

y = leftY + 100;
drawKV(ctx, "🔥", "CPU Usage",
  `${botStats?.cpuCores || os.cpus().length} cores – Util ${botStats?.cpuUtilPercent ?? "N/A"}`,
  LEFT_X + 34, y
); y += 36;

const ramLine =
  `${formatNumber(usedMemGB.toFixed(1))} GB / ${formatNumber(totalMemGB.toFixed(1))} GB (Free ${formatNumber((totalMemGB - usedMemGB).toFixed(1))} GB)`;
drawKV(ctx, "📗", "RAM Usage", ramLine, LEFT_X + 34, y); y += 36;

const diskLine = hasDisk
  ? `${formatNumber(diskFetched.usedGB.toFixed(1))} GB / ${formatNumber(diskFetched.totalGB.toFixed(1))} GB (Free ${formatNumber((diskFetched.totalGB - diskFetched.usedGB).toFixed(1))} GB)`
  : "N/A";
drawKV(ctx, "💽", "Disk Usage", diskLine, LEFT_X + 34, y); y += 36;

drawKV(ctx, "🌐", "Network", botStats?.network ?? "N/A", LEFT_X + 34, y);


// ================= RAM & Disk donuts =================
const DONUT_H = 260;
const donutsY = leftY + RES_H + 34;

drawCard(ctx, LEFT_X, donutsY, COL_W, DONUT_H, {
  fillAlpha: 0.16,
  screenAlpha: 0.07,
  strokeAlpha: 0.48,        // hoặc để 0.25 nếu muốn viền trắng mờ rất nhẹ
  strokeColor: "#e8ef02ff",       // <- bỏ màu viền (không còn viền tím)
  glowAlpha: 0.45,
  glowBlur: 16,
});

drawTitle(ctx, "RAM & Disk Usage", LEFT_X + COL_W/2, donutsY + 52);

// căn vòng tròn nhỏ và nhích lên 1 tí
const innerTop = donutsY + 68;              // khoảng dưới tiêu đề
const dCy  = innerTop + 64;                 // tâm vòng tròn
const dRad = 58;                            // nhỏ hơn (trước 72)

// Vẽ RAM
drawDonut(
  ctx,
  LEFT_X + COL_W * 0.30, dCy, dRad,
  hasFinite(totalMemGB) ? (usedMemGB / totalMemGB) : 0,
  "RAM",
  hasFinite(totalMemGB)
    ? `${usedMemGB.toFixed(1)} / ${totalMemGB.toFixed(1)} GB`
    : "N/A"
);

// Vẽ Disk
drawDonut(
  ctx,
  LEFT_X + COL_W * 0.70, dCy, dRad,
  hasDisk ? (diskFetched.usedGB / diskFetched.totalGB) : 0,
  "Disk",
  hasDisk
    ? `${diskFetched.usedGB.toFixed(1)} / ${diskFetched.totalGB.toFixed(1)} GB`
    : "N/A"
);


/* =======================
   GROUP CONFIGS (RIGHT)
   ======================= */

const GC_TOP   = PAD + 110;
const GCARD_W  = W - RIGHT_X - PAD;

// đo chiều cao trước (mỗi item 1 dòng)
const headingY        = GC_TOP + 118;
const LIST_TOP_OFFSET = 54;
const listStartY      = headingY + LIST_TOP_OFFSET;
const lineH           = 34;

// giữ nguyên tính chiều cao (vì ta sẽ ellipsis 1 dòng)
const measureList = (items, startY) => startY + (items?.length || 0) * lineH;
const leftMeasuredEndY  = measureList(offConfigs, listStartY);
const rightMeasuredEndY = measureList(onConfigs,  listStartY);

const contentBottom  = Math.max(leftMeasuredEndY, rightMeasuredEndY);
const contentNeededH = (contentBottom - GC_TOP) + 36;
const MAX_GC_BOTTOM  = donutsY + DONUT_H + 12;
const GC_BOTTOM      = Math.min(MAX_GC_BOTTOM, GC_TOP + contentNeededH);
const GCARD_H        = GC_BOTTOM - GC_TOP;

// nền card
drawCard(ctx, RIGHT_X, GC_TOP, GCARD_W, GCARD_H, {
  fillAlpha: 0.16, screenAlpha: 0.07,
  strokeAlpha: 0.35, strokeColor: "#f10707ff",
  glowAlpha: 0.45, glowBlur: 16,
});

// title
drawTitle(ctx, "Group Configs", RIGHT_X + GCARD_W / 2, GC_TOP + 54);

// headings (bỏ icon ✓/✗ ở đây)
ctx.textAlign = "left";
ctx.font = "bold 28px Tahoma";
ctx.fillStyle = "#FF9999";  ctx.fillText("Đang tắt:", RIGHT_X + 30,                headingY);
ctx.fillStyle = "#A6FFBE";  ctx.fillText("Đang bật:", RIGHT_X + GCARD_W/2 + 10,   headingY);

// chuẩn hoá text: bỏ các kí hiệu ✓, ✗, ✅, ❌, ☑, ☒, ☐ ở đầu/cuối
function sanitizeConfigLabel(s = "") {
  return String(s)
    .replace(/^[•\-\s]*(?:[✓✔✅☑]|[✗✘❌☒]|☐|\[\s?\])\s*/u, "")
    .replace(/\s*[:：]?\s*(?:[✓✔✅☑]|[✗✘❌☒]|☐|\[\s?\])\s*$/u, "")
    .trim();
}

// vẽ 1 dòng có bullet tròn nhỏ + ellipsis để không tràn viền
function drawEllipsis(ctx, text, x, y, maxW) {
  let s = text;
  while (ctx.measureText(s).width > maxW && s.length) s = s.slice(0, -1);
  if (s.length < text.length) s += "…";
  ctx.fillText(s, x, y);
}

// cột & chiều rộng tối đa mỗi cột
ctx.font = "22px Tahoma";
ctx.fillStyle = "rgba(255,255,255,0.92)";

const leftColX   = RIGHT_X + 30;
const rightColX  = RIGHT_X + GCARD_W/2 + 10;
const colMaxW    = GCARD_W/2 - 40;  // chừa padding 2 bên

function renderList(items, startX, startY) {
  let y = startY;
  for (const raw of (items || [])) {
    const label = sanitizeConfigLabel(raw);

    // bullet tròn cố định (không chiếm width của text)
    ctx.beginPath();
    ctx.arc(startX, y - 7, 3, 0, Math.PI * 2);
    ctx.fill();

    drawEllipsis(ctx, label, startX + 10, y, colMaxW - 14);
    y += lineH;
  }
}

renderList(offConfigs, leftColX,  listStartY);
renderList(onConfigs,  rightColX, listStartY);


// ==== Xuất ảnh ====
const filePath = path.resolve(`./assets/temp/bot_info_${Date.now()}.png`);
const out = fs.createWriteStream(filePath);
canvas.createPNGStream().pipe(out);
return new Promise((resolve, reject) => {
  out.on("finish", () => resolve(filePath));
  out.on("error", reject);
});
}

/* ========== GROUP CARD (gọn) ========== */
export async function createGroupInfoImage(groupInfo, owner) {
  const width = 1200, height = 800;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  try {
    const bg = await loadImage("assets/images/bg-group.jpg");
    ctx.drawImage(bg, 0, 0, width, height);
  } catch { ctx.fillStyle = "#1c1c1c"; ctx.fillRect(0,0,width,height); }

  try {
    if (groupInfo?.fullAvt) {
      const avt = await loadImage(groupInfo.fullAvt);
      ctx.save(); ctx.beginPath(); ctx.arc(90, 90, 60, 0, Math.PI*2); ctx.clip();
      ctx.drawImage(avt, 30, 30, 120, 120); ctx.restore();
    }
  } catch {}

  ctx.fillStyle = "#fff";
  ctx.font = "bold 36px Arial";
  ctx.fillText(groupInfo?.name || "Tên nhóm", 180, 80);
  ctx.font = "20px Arial";
  ctx.fillStyle = "#ccc";
  ctx.fillText(`Owner: ${owner?.name || "Unknown"}`, 180, 120);
  ctx.fillText(`Group ID: ${groupInfo?.groupId || "N/A"}`, 180, 150);

  let yStart = 220;
  drawCard(ctx, 40, yStart-60, width-80, 420);
  drawTitle(ctx, "System Info", width/2, yStart-20);

  ctx.font = "20px Arial"; ctx.fillStyle = "#fff";
  ctx.fillText(`📦 Phiên bản: ${"2.5.0"}`, 80, yStart + 10);
  ctx.fillText(`💾 Bộ nhớ bot: ${formatNumber(process.memoryUsage().rss/1024/1024)} MB`, 80, yStart + 40);
  ctx.fillText(`🖥️ Hệ điều hành: ${os.type()} ${os.release()}`, 80, yStart + 70);
  ctx.fillText(`💻 CPU: ${os.cpus()?.[0]?.model || "N/A"}`, 80, yStart + 100);

  const cfgY = yStart + 160;
  drawTitle(ctx, "Group Configs", width/2, cfgY);
  const cfgs = [
    { name: "Tương tác với thành viên", enabled: true },
    { name: "Chào thành viên mới", enabled: true },
    { name: "Báo thành viên rời nhóm", enabled: false },
    { name: "Chống spam", enabled: true },
    { name: "Chặn link", enabled: true },
    { name: "Chặn ảnh nhạy cảm", enabled: true },
    { name: "Tự động reply", enabled: false },
    { name: "Chặn gửi file", enabled: false },
  ];
  ctx.font = "20px Arial";
  let i = 0;
  cfgs.forEach(c=>{
    const col = (i % 2); const row = Math.floor(i/2);
    ctx.fillStyle = "#00ff88"; // luôn luôn xanh
    ctx.fillText(`${c.enabled ? "✔️" : "❌"} ${c.name}`, 80 + col*480, cfgY + 30 + row*30);
    i++;
  });

  if (groupInfo.desc) {
    let yy = cfgY + 120;
    ctx.font = "bold 22px Tahoma"; ctx.fillStyle = "#fff";
    ctx.fillText("📜 Mô tả:", 80, yy); yy += 30;
    ctx.font = "20px Tahoma";
    const lines = groupInfo.desc.split("\n");
    for (const ln of lines) {
      const { lines: wrap } = handleNameLong(ln, 64);
      wrap.forEach(wl => { ctx.fillText(wl, 80, yy); yy += 28; });
    }
  }

  const fp = path.resolve(`./assets/temp/group_info_${Date.now()}.png`);
  const out = fs.createWriteStream(fp);
  canvas.createPNGStream().pipe(out);
  return new Promise((resolve, reject) => {
    out.on("finish", () => resolve(fp));
    out.on("error", reject);
  });
}
