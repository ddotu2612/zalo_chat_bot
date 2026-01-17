    // src/utils/canvas/user-card.js
    import { createCanvas, loadImage } from "canvas";
    import fs from "fs";
    import path from "path";

    /* ========= helpers ========= */
    const toStr = (v, def = "N/A") => (v ?? def);
    const px = (n) => Math.round(n);
    const formatVND = (n) =>
    (Number.isFinite(+n) ? (+n).toLocaleString("vi-VN") : "0") + " VNĐ";


    // --- Vẽ thanh tiến độ, bảo đảm không vượt chiều rộng ---
    function drawProgress(ctx, x, y, w, h, pct) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));

    // Track (nền xám nhạt)
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, h / 2);
        ctx.fill();
    } else {
        ctx.fillRect(x, y, w, h);
    }

    // Phần giá trị (gradient xanh)
    const valW = Math.max(0, Math.min(w, (w * p) / 100));
    if (valW > 0) {
        const g = ctx.createLinearGradient(x, y, x + w, y);
        g.addColorStop(0, "#22D3EE");
        g.addColorStop(1, "#34D399");
        ctx.fillStyle = g;

        if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x, y, valW, h, h / 2);
        ctx.fill();
        } else {
        ctx.fillRect(x, y, valW, h);
        }
    }
    }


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
    // glass fill
    ctx.fillStyle = `rgba(0,0,0,${fillAlpha})`;
    roundedRect(ctx, x, y, w, h, radius, true, false);

    // bright border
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
    g.addColorStop(0, "#3B1E78");   // violet top
    g.addColorStop(0.55, "#243443"); // deep blue
    g.addColorStop(1, "#0F6A7C");   // teal bottom
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // star dust
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    for (let i = 0; i < 150; i++) {
        const r = Math.random() * 2 + 0.5;
        ctx.beginPath();
        ctx.arc(Math.random() * W, Math.random() * H, r, 0, Math.PI * 2);
        ctx.fill();
    }
    }

    function titleGrad(ctx, x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "#A0F0FF");
    g.addColorStop(1, "#81E6D9");
    return g;
    }

    function wrapText(ctx, text, maxWidth) {
    const words = String(text).split(/\s+/);
    let line = "", lines = [];
    for (const w of words) {
        const test = (line ? line + " " : "") + w;
        if (ctx.measureText(test).width <= maxWidth) line = test;
        else { if (line) lines.push(line); line = w; }
    }
    if (line) lines.push(line);
    return lines;
    }


    
    export async function createUserCardV3(player = {}) {
    const W = 1080, H = 560, PAD = 28;

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");

    drawBG(ctx, W, H);

    /* ===== Header ===== */
    const HEADER_H = 110;
    drawPanel(ctx, PAD, PAD, W - PAD * 2, HEADER_H, { stroke: "#A58CF7" });

    // avatar
    const AV_R = 44, AV_X = PAD + 30 + AV_R, AV_Y = PAD + HEADER_H / 2;
    try {
        if (player.avatar) {
        const av = await loadImage(player.avatar);
        ctx.save();
        ctx.beginPath();
        ctx.arc(AV_X, AV_Y, AV_R, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(av, AV_X - AV_R, AV_Y - AV_R, AV_R * 2, AV_R * 2);
        ctx.restore();
        } else {
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.beginPath();
        ctx.arc(AV_X, AV_Y, AV_R, 0, Math.PI * 2);
        ctx.fill();
        }
    } catch {}

    // name + device line
    ctx.textAlign = "left";
    ctx.fillStyle = titleGrad(ctx, PAD, PAD, W - PAD, PAD + HEADER_H);
    ctx.font = "bold 40px Tahoma";
    ctx.fillText(toStr(player.name, "Người chơi"), AV_X + AV_R + 20, PAD + 58);

    ctx.fillStyle = "#E7F5FF";
    ctx.font = "600 22px Tahoma";
    const dev = player.device || {};
    const devIcons = [
        dev.mobile ? "📱" : "",
        dev.pc ? "💻" : "",
        dev.web ? "🌐" : "",
    ].filter(Boolean).join("  ");
    if (devIcons) {
        ctx.fillText(devIcons, AV_X + AV_R + 20, PAD + 92);
    }

    /* ===== Left Panel: Info ===== */
    const L_X = PAD, L_Y = PAD + HEADER_H + 20;
    const L_W = px((W - PAD * 3) * 0.50); // nửa trái
    const L_H = 320;
    drawPanel(ctx, L_X, L_Y, L_W, L_H, { stroke: "#53E0E6" });

    ctx.textAlign = "left";
    ctx.fillStyle = "#9AE6FF";
    ctx.font = "bold 26px Tahoma";
    ctx.fillText("Thông Tin Tài Khoản", L_X + 20, L_Y + 38);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "22px Tahoma";
    let y = L_Y + 78;

    const row = (label, value) => {
        ctx.fillStyle = "#9AE6FF";
        ctx.fillText(label + ":", L_X + 22, y);
        const w = ctx.measureText(label + ":").width + 12;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(value, L_X + 22 + w, y);
        y += 34;
    };

    row("🆔  Tên đăng nhập", toStr(player.account, "N/A"));
    row("💰  Số dư hiện tại", formatVND(player.balance));
    row("🏆  Tổng thắng", formatVND(player.totalWinnings));
    row("💸  Tổng thua", formatVND(player.totalLosses));
    row("📈  Lợi nhuận ròng", formatVND(player.netProfit));

    /* ===== Right Panel: Stats & Progress ===== */
    const R_X = L_X + L_W + PAD, R_Y = L_Y;
    const R_W = W - R_X - PAD, R_H = L_H;
    drawPanel(ctx, R_X, R_Y, R_W, R_H, { stroke: "#34D399" });

    ctx.textAlign = "left";
    ctx.fillStyle = "#A6FFBE";
    ctx.font = "bold 26px Tahoma";
    ctx.fillText("Thống Kê Trận", R_X + 20, R_Y + 38);

    // stats rows
    let sy = R_Y + 78;
    ctx.fillStyle = "#9AE6FF";
    ctx.font = "22px Tahoma";
    const sRow = (label, value) => {
        ctx.fillStyle = "#9AE6FF";
        ctx.fillText(label + ":", R_X + 22, sy);
        const w = ctx.measureText(label + ":").width + 12;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(value, R_X + 22 + w, sy);
        sy += 34;
    };

    const total = Number(player.totalGames) || 0;
    const wins = Number(player.totalWinGames) || 0;
    const losses = Math.max(0, total - wins);

    sRow("🎮  Số lượt chơi", `${total} Games (${wins}W/${losses}L)`);

    // Progress bar WinRate
      // Progress bar WinRate
  {
    const label = "📊  Tỉ lệ thắng";
    ctx.fillStyle = "#9AE6FF";
    ctx.font = "22px Tahoma";
    ctx.fillText(label + ":", R_X + 22, sy);

    const labelW = ctx.measureText(label + ":").width + 12;

    // Toạ độ & kích thước thanh
    const barX  = R_X + 22 + labelW;
    const barH  = 22;
    // Giới hạn chiều rộng để không quá dài (bạn có thể chỉnh 380–460 tuỳ ý)
    const barW  = Math.min(420, R_W - (barX - R_X) - 20);

    const pct = Math.max(0, Math.min(100, Number(player.winRate) || 0));

    // Track
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(barX, sy - barH + 4, barW, barH, barH / 2);
      ctx.fill();
    } else {
      ctx.fillRect(barX, sy - barH + 4, barW, barH);
    }

    // Value
    const valW = (barW * pct) / 100;
    if (valW > 0) {
      const g = ctx.createLinearGradient(barX, sy, barX + barW, sy);
      g.addColorStop(0, "#22D3EE");
      g.addColorStop(1, "#34D399");
      ctx.fillStyle = g;

      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(barX, sy - barH + 4, valW, barH, barH / 2);
        ctx.fill();
      } else {
        ctx.fillRect(barX, sy - barH + 4, valW, barH);
      }
    }

    // % nằm BÊN TRONG thanh, căn phải, chừa padding 10px
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 18px Tahoma";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`${Math.round(pct)}%`, barX + barW - 10, sy - barH / 2 + 4);
    ctx.restore();

    sy += 36;
  }


    // Created & Daily
    sRow("📅  Created time", toStr(player.createdAt, "N/A"));
    sRow("🎁  Nhận quà Daily", toStr(player.lastDaily, "N/A"));

 /* ===== Footer line ===== */
ctx.strokeStyle = "rgba(255,255,255,0.85)";
ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(W * 0.05, H - 70);
ctx.lineTo(W * 0.95, H - 70);
ctx.stroke();

const footerBaseline = H - 30;              // baseline chữ
const midX = L_X + L_W + PAD / 2;           // giữa 2 ô

const leftText  = "Chúc bạn 8386";
const rightText = "Mãi đỉnh mãi đỉnh";

// style chữ
ctx.font = "bold 28px Tahoma";
ctx.fillStyle = titleGrad(ctx, 0, H - 60, W, H - 20);

// vế trái
ctx.textAlign = "right";
ctx.fillText(leftText, midX - 20, footerBaseline);

// === TÍNH TÂM CHỮ CHO CHUẨN MẮT ===
const m = ctx.measureText("AÁgjy"); // mẫu có cả phần trên/dưới
const ascent  = m.actualBoundingBoxAscent || 20;
const descent = m.actualBoundingBoxDescent || 6;
// tâm hình học của chữ
const centerY = footerBaseline - (ascent - descent) / 2;

// vạch dọc – mảnh hơn, căn đúng tâm chữ
ctx.save();
const lineH = 24;                 // cao vạch
const lineW = 4;                  // dày vạch
const rx = lineW / 2;
const yTop = centerY - lineH / 2;

const vg = ctx.createLinearGradient(0, yTop, 0, yTop + lineH);
vg.addColorStop(0, "#00E5FF");
vg.addColorStop(1, "#34D399");

// glow nhẹ
ctx.fillStyle = "rgba(0, 229, 255, 0.35)";
ctx.filter = "blur(1px)";
if (ctx.roundRect) {
  ctx.beginPath();
  ctx.roundRect(midX - lineW/2, yTop, lineW, lineH, rx);
  ctx.fill();
}
ctx.filter = "none";

// vạch chính
ctx.fillStyle = vg;
if (ctx.roundRect) {
  ctx.beginPath();
  ctx.roundRect(midX - lineW/2, yTop, lineW, lineH, rx);
  ctx.fill();
} else {
  ctx.lineWidth = lineW;
  ctx.lineCap = "round";
  ctx.strokeStyle = vg;
  ctx.beginPath();
  ctx.moveTo(midX, centerY - lineH/2);
  ctx.lineTo(midX, centerY + lineH/2);
  ctx.stroke();
}
ctx.restore();

// vế phải
ctx.textAlign = "left";
ctx.fillText(rightText, midX + 20, footerBaseline);


    /* ===== export ===== */
    const fp = path.resolve(`./assets/temp/user_card_${Date.now()}.png`);
    await new Promise((res, rej) => {
        const out = fs.createWriteStream(fp);
        canvas.createPNGStream().pipe(out);
        out.on("finish", res);
        out.on("error", rej);
    });
    return fp;
    }
