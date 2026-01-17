// src/utils/canvas/info-card.js
import { createCanvas, loadImage } from "canvas";
import fs from "fs";
import path from "path";

/* ===== helpers dùng chung với .gr / .mycard ===== */
const toStr = (v, def="N/A") => (v ?? def);
const px = (n) => Math.round(n);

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

function drawPanel(ctx, x, y, w, h, {
  radius = 16,
  stroke = "#53E0E6",
  fillAlpha = 0.08,
  strokeAlpha = 0.9,
  shadowAlpha = 0.35,
  lineWidth = 3,
} = {}) {
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${fillAlpha})`;
  roundedRect(ctx, x, y, w, h, radius, true, false);

  ctx.shadowBlur = 16;
  ctx.shadowColor = `rgba(255,255,255,${shadowAlpha})`;
  ctx.strokeStyle = stroke;
  ctx.globalAlpha = strokeAlpha;
  ctx.lineWidth = lineWidth;
  roundedRect(ctx, x, y, w, h, radius, false, true);
  ctx.restore();
}

function drawBG(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#3B1E78");   // violet
  g.addColorStop(0.55, "#243443"); // deep blue
  g.addColorStop(1, "#0F6A7C");   // teal
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255,255,255,0.65)";
  for (let i = 0; i < 150; i++) {
    const r = Math.random()*2 + 0.5;
    ctx.beginPath();
    ctx.arc(Math.random()*W, Math.random()*H, r, 0, Math.PI*2);
    ctx.fill();
  }
}

function titleGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#A0F0FF");
  g.addColorStop(1, "#81E6D9");
  return g;
}

function rainbowRing(ctx, cx, cy, r, w = 12) {
  ctx.save();
  ctx.lineWidth = w;
  const steps = 180, start = -Math.PI/2;
  for (let i=0;i<steps;i++){
    const a1 = start + i*(2*Math.PI/steps);
    const a2 = start + (i+1)*(2*Math.PI/steps);
    ctx.strokeStyle = `hsl(${i*(360/steps)}, 100%, 60%)`;
    ctx.beginPath();
    ctx.arc(cx, cy, r - w/2, a1, a2);
    ctx.stroke();
  }
  ctx.restore();
}

/* ======== MAIN: .info cùng style .gr / .mycard ======== */
export async function createUserInfoCardV2(user = {}) {
  const W = 1080, H = 560, PAD = 28;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  drawBG(ctx, W, H);

  // Header (giống .mycard/.gr)
  const HEADER_H = 110;
  drawPanel(ctx, PAD, PAD, W - PAD*2, HEADER_H, { stroke: "#A58CF7" });

  // avatar + ring
  const AV_R = 44, AV_X = PAD + 30 + AV_R, AV_Y = PAD + HEADER_H/2;
  try {
    if (user.avatar) {
      const av = await loadImage(user.avatar);
      ctx.save();
      ctx.beginPath();
      ctx.arc(AV_X, AV_Y, AV_R-8, 0, Math.PI*2);
      ctx.clip();
      ctx.drawImage(av, AV_X-(AV_R-8), AV_Y-(AV_R-8), (AV_R-8)*2, (AV_R-8)*2);
      ctx.restore();
    }
  } catch {}
  rainbowRing(ctx, AV_X, AV_Y, AV_R - 4, 6);

  // tên + device
  ctx.textAlign = "left";
  ctx.fillStyle = titleGrad(ctx, PAD, PAD, W-PAD, PAD+HEADER_H);
  ctx.font = "bold 40px Tahoma";
  ctx.fillText(toStr(user.name, "Người dùng"), AV_X + AV_R + 20, PAD + 58);

  const devIcons = [
    user.isActive ? "📱" : "",
    user.isActivePC ? "💻" : "",
    user.isActiveWeb ? "🌐" : "",
  ].filter(Boolean).join("  ");
  if (devIcons) {
    ctx.fillStyle = "#E7F5FF";
    ctx.font = "600 22px Tahoma";
    ctx.fillText(devIcons, AV_X + AV_R + 20, PAD + 92);
  }

  // Left panel: Hồ sơ
  const L_X = PAD, L_Y = PAD + HEADER_H + 20;
  const L_W = px((W - PAD*3) * 0.50);
  const L_H = 320;
  drawPanel(ctx, L_X, L_Y, L_W, L_H, { stroke: "#53E0E6" });

  ctx.textAlign = "left";
  ctx.fillStyle = "#9AE6FF";
  ctx.font = "bold 26px Tahoma";
  ctx.fillText("Hồ Sơ", L_X + 20, L_Y + 38);

  let y = L_Y + 78;

  const row = (label, value) => {
    // Label: đậm + xanh
    ctx.fillStyle = "#9AE6FF";
    ctx.font = "bold 22px Tahoma";
    ctx.fillText(label + ":", L_X + 22, y);

    // Value: trắng + thường
    const w = ctx.measureText(label + ":").width + 12;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "22px Tahoma";
    ctx.fillText(value, L_X + 22 + w, y);

    y += 34;
  };

  row("🆔  Username", toStr(user.username || user.uid, "N/A"));
  row("🎂  Ngày sinh", toStr(user.birthday, "Ẩn"));
  row("👫  Giới tính", toStr(user.gender, "Ẩn"));
  row("💼  Tài khoản Business", toStr(user.businessType, "Không"));
  row("📅  Ngày tạo tài khoản", toStr(user.createdDate, "Ẩn"));
  row("⏱️  Lần cuối hoạt động", toStr(user.lastActive, "Ẩn"));

  // Right panel: trạng thái
  const R_X = L_X + L_W + PAD, R_Y = L_Y;
  const R_W = W - R_X - PAD, R_H = L_H;
  drawPanel(ctx, R_X, R_Y, R_W, R_H, { stroke: "#34D399" });

  ctx.fillStyle = "#A6FFBE";
  ctx.font = "bold 26px Tahoma";
  ctx.fillText("Trạng Thái & Bio", R_X + 20, R_Y + 38);

  // Label trạng thái đậm
  ctx.font = "bold 22px Tahoma";
  ctx.fillStyle = "#9AE6FF";
  ctx.fillText("• Trạng thái:", R_X + 22, R_Y + 78);

  const w1 = ctx.measureText("• Trạng thái:").width + 12;
  ctx.fillStyle = user.isOnline ? "#7CFF9C" : "#FFD47E";
  ctx.font = "22px Tahoma"; // value thường
  ctx.fillText(user.isOnline ? "Online" : "Offline", R_X + 22 + w1, R_Y + 78);

  // Bio
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "22px Tahoma";
  const bio = toStr(user.bio, "Không có thông tin bio");
  const maxW = R_W - 40;
  let by = R_Y + 116;
  for (const line of wrapText(ctx, bio, maxW)) {
    ctx.fillText(line, R_X + 22, by);
    by += 30;
  }

  // Footer
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.05, H - 70);
  ctx.lineTo(W * 0.95, H - 70);
  ctx.stroke();

// === Footer: Version===

const now = new Date();
const vnTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
const hh = String(vnTime.getHours()).padStart(2, "0");
const mm = String(vnTime.getMinutes()).padStart(2, "0");
const ss = String(vnTime.getSeconds()).padStart(2, "0");

const footerY = H - 30;
const midX = L_X + L_W + PAD / 2;  

ctx.font = "bold 30px Tahoma";

ctx.textAlign = "center";
ctx.fillStyle = "#FFFFFF";  
ctx.fillText("|", midX, footerY);

ctx.textAlign = "right";
ctx.fillStyle = "#00E5FF";  // xanh cyan
ctx.fillText("Version: 1.6.1", midX - 15, footerY);

ctx.textAlign = "left";
ctx.fillStyle = "#7CFF9C";  // xanh lá
ctx.fillText(`${hh}:${mm}:${ss}`, midX + 15, footerY);




  const fp = path.resolve(`./assets/temp/user_info_${Date.now()}.png`);
  await new Promise((res, rej) => {
    const out = fs.createWriteStream(fp);
    canvas.createPNGStream().pipe(out);
    out.on("finish", res);
    out.on("error", rej);
  });
  return fp;
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  let line = "", lines = [];
  for (const w of words) {
    const t = (line ? line + " " : "") + w;
    if (ctx.measureText(t).width <= maxWidth) line = t;
    else { if (line) lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}
