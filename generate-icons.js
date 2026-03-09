// ═══════════════════════════════════════════
//   AUTO SOCIAL AI — ICON GENERATOR
//   Zentic Studio
//   Generates all required PNG icons
// ═══════════════════════════════════════════

const { createCanvas } = require('canvas');
const fs               = require('fs');
const path             = require('path');

const SIZES = [16, 32, 48, 128];

function drawIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx    = canvas.getContext('2d');
  const cx     = size / 2;
  const cy     = size / 2;
  const r      = size / 2;

  // ── Background circle ──
  const bgGrad = ctx.createRadialGradient(cx, cy * 0.8, 0, cx, cy, r);
  bgGrad.addColorStop(0, '#7c74ff');
  bgGrad.addColorStop(1, '#4a42cc');

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // ── Robot face ──
  if (size >= 48) {
    // Head outline
    const headW = size * 0.55;
    const headH = size * 0.48;
    const headX = cx - headW / 2;
    const headY = cy - headH / 2 - size * 0.04;

    ctx.fillStyle   = 'rgba(255,255,255,0.15)';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth   = size * 0.045;

    roundRect(ctx, headX, headY, headW, headH, size * 0.1);
    ctx.fill();
    ctx.stroke();

    // Eyes
    const eyeY  = headY + headH * 0.38;
    const eyeR  = size * 0.075;
    const eyeOff = headW * 0.22;

    // Left eye
    ctx.beginPath();
    ctx.arc(cx - eyeOff, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = '#00d4aa';
    ctx.fill();

    // Right eye
    ctx.beginPath();
    ctx.arc(cx + eyeOff, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = '#00d4aa';
    ctx.fill();

    // Eye glow
    ctx.beginPath();
    ctx.arc(cx - eyeOff, eyeY, eyeR * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'white';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx + eyeOff, eyeY, eyeR * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'white';
    ctx.fill();

    // Mouth (smile)
    const mouthY = headY + headH * 0.7;
    ctx.beginPath();
    ctx.arc(cx, mouthY, headW * 0.22, 0, Math.PI);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth   = size * 0.04;
    ctx.lineCap     = 'round';
    ctx.stroke();

    // Antenna
    const antennaX = cx;
    const antennaY = headY - size * 0.05;

    ctx.beginPath();
    ctx.moveTo(antennaX, antennaY);
    ctx.lineTo(antennaX, antennaY - size * 0.13);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth   = size * 0.04;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(antennaX, antennaY - size * 0.16, size * 0.055, 0, Math.PI * 2);
    ctx.fillStyle = '#00d4aa';
    ctx.fill();

    // Bottom bar (signal bars)
    const barY = headY + headH + size * 0.06;
    const barW = size * 0.08;
    const barGap = size * 0.06;
    const heights = [0.08, 0.13, 0.18];
    const startX  = cx - (barW * 3 + barGap * 2) / 2;

    heights.forEach((h, i) => {
      const bh = size * h;
      const bx = startX + i * (barW + barGap);
      const by = barY + size * 0.18 - bh;

      ctx.fillStyle = i === 2 ? '#00d4aa' : 'rgba(255,255,255,0.7)';
      roundRect(ctx, bx, by, barW, bh, size * 0.02);
      ctx.fill();
    });

  } else if (size >= 32) {
    // Simplified for 32px
    // Eyes
    ctx.beginPath();
    ctx.arc(cx - size * 0.18, cy - size * 0.05, size * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#00d4aa';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx + size * 0.18, cy - size * 0.05, size * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#00d4aa';
    ctx.fill();

    // Smile
    ctx.beginPath();
    ctx.arc(cx, cy + size * 0.1, size * 0.15, 0, Math.PI);
    ctx.strokeStyle = 'white';
    ctx.lineWidth   = size * 0.07;
    ctx.lineCap     = 'round';
    ctx.stroke();

  } else {
    // Minimal for 16px — just eyes
    ctx.beginPath();
    ctx.arc(cx - size * 0.2, cy, size * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = 'white';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx + size * 0.2, cy, size * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = 'white';
    ctx.fill();
  }

  return canvas;
}

// ── Helper: Rounded Rectangle ──
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ── Generate all sizes ──
const iconsDir = path.join(__dirname, 'extension', 'icons');

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

SIZES.forEach(size => {
  const canvas   = drawIcon(size);
  const buffer   = canvas.toBuffer('image/png');
  const filePath = path.join(iconsDir, `icon${size}.png`);

  fs.writeFileSync(filePath, buffer);
  console.log(`✅ Generated icon${size}.png`);
});

console.log('');
console.log('🎨 All icons generated successfully!');
console.log(`📁 Location: ${iconsDir}`);