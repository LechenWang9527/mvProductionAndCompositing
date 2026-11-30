const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { chromium } = require('../ref_mv/node_modules/playwright-core');

const repoFfmpeg = path.resolve(__dirname, '../ref_mv/node_modules/ffmpeg-static/ffmpeg.exe');
const ffmpeg = fs.existsSync(repoFfmpeg) ? repoFfmpeg : 'ffmpeg';
const repoLogo = path.resolve(__dirname, 'assets/continental_logo.png');
const logoPath = fs.existsSync(repoLogo) ? repoLogo : 'C:/Users/WangLC/.gemini/antigravity/brain/5e6aeb2c-a8e3-4f15-99b0-ab40c6653083/.user_uploaded/media_1795999212755_febaee1d.png';
const outDir = path.resolve(__dirname, '../out');
const tempDir = path.join(outDir, '_temp_full');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

const W = 4608;
const H = 1152;
const PW = 768; // 768 * 6 = 4608 exact integer scaling
const PH = 192; // 192 * 6 = 1152
const FPS = 24;
const DUR = 5.0;
const FRAMES = Math.round(FPS * DUR); // 120 frames

function writeIntroAudioWav(wavPath) {
  const sr = 48000;
  const nSamples = Math.round(sr * DUR);
  const buf = Buffer.alloc(44 + nSamples * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + nSamples * 4, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(nSamples * 4, 40);

  const notes = [
    { f: 146.83, start: 0.05, atk: 0.55, rel: 4.3, amp: 0.14 },
    { f: 220.00, start: 0.15, atk: 0.65, rel: 4.2, amp: 0.10 },
    { f: 293.66, start: 0.50, atk: 0.02, rel: 1.6, amp: 0.12, chime: true },
    { f: 440.00, start: 0.85, atk: 0.02, rel: 1.8, amp: 0.11, chime: true },
    { f: 587.33, start: 1.40, atk: 0.02, rel: 2.1, amp: 0.12, chime: true },
    { f: 659.25, start: 1.75, atk: 0.02, rel: 2.2, amp: 0.10, chime: true },
    { f: 880.00, start: 3.92, atk: 0.01, rel: 1.0, amp: 0.09, chime: true } // subtle 100% pulse chime
  ];

  for (let i = 0; i < nSamples; i++) {
    const t = i / sr;
    let l = 0, r = 0;
    for (const n of notes) {
      if (t < n.start) continue;
      const dt = t - n.start;
      const envAtk = Math.min(1, dt / n.atk);
      const envRel = n.chime ? Math.exp(-dt * 2.1) : Math.max(0, 1 - Math.max(0, t - 3.7) / 1.2);
      const wave = n.chime
        ? (Math.sin(2 * Math.PI * n.f * dt) * 0.78 + Math.sin(2 * Math.PI * n.f * 2 * dt) * 0.22 * Math.exp(-dt * 4))
        : (Math.sin(2 * Math.PI * n.f * dt) * 0.8 + Math.sin(2 * Math.PI * n.f * 0.5 * dt) * 0.2);
      const val = wave * envAtk * envRel * n.amp;
      l += val * (n.chime ? 0.92 : 1.0);
      r += val * (n.chime ? 1.08 : 1.0);
    }
    const master = Math.min(1, t / 0.08) * (t > 4.4 ? Math.max(0, (DUR - t) / 0.6) : 1);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l * master)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r * master)) * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(wavPath, buf);
}

async function main() {
  const logoDataUri = 'data:image/png;base64,' + fs.readFileSync(logoPath).toString('base64');
  const wavPath = path.join(tempDir, 'intro_5s_audio.wav');
  writeIntroAudioWav(wavPath);

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; padding: 0; background: #000; overflow: hidden; }
  canvas { display: block; width: ${W}px; height: ${H}px; }
</style>
</head>
<body>
<canvas id="c" width="${W}" height="${H}"></canvas>
<script>
const W = ${W}, H = ${H};
const PW = ${PW}, PH = ${PH};
const CX = W / 2; // 2304
const CENTER_L = 1280, CENTER_R = 3328, CENTER_W = 2048;

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const pxCan = document.createElement('canvas');
pxCan.width = PW;
pxCan.height = PH;
const pctx = pxCan.getContext('2d');

const logoImg = new Image();
let cleanLogoCanvas = null;

function prepareCleanLogo() {
  const lc = document.createElement('canvas');
  lc.width = logoImg.naturalWidth;
  lc.height = logoImg.naturalHeight;
  const lctx = lc.getContext('2d');
  lctx.drawImage(logoImg, 0, 0);
  const id = lctx.getImageData(0, 0, lc.width, lc.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], origAlpha = d[i + 3] / 255;
    if (origAlpha <= 0.02) { d[i + 3] = 0; continue; }
    const alphaF = Math.max(0, Math.min(1, (242 - b) / 185));
    if (alphaF <= 0.02) {
      d[i + 3] = 0;
    } else {
      const bg = 250;
      d[i]     = Math.max(0, Math.min(255, Math.round((r - (1 - alphaF) * bg) / alphaF)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - alphaF) * bg) / alphaF)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - alphaF) * bg) / alphaF)));
      d[i + 3] = Math.round(origAlpha * Math.min(1, alphaF * 1.15) * 255);
    }
  }
  lctx.putImageData(id, 0, 0);
  cleanLogoCanvas = lc;
}

window.__ready = new Promise(res => {
  logoImg.onload = () => { prepareCleanLogo(); res(); };
  logoImg.src = ${JSON.stringify(logoDataUri)};
});

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeOutCubic(x) { const t = clamp01(x); return 1 - Math.pow(1 - t, 3); }
function easeInOut(x) { const t = clamp01(x); return t * t * (3 - 2 * t); }

// 220 deterministic stars across full 4608px sky
const stars = [];
for (let i = 0; i < 220; i++) {
  const s1 = Math.sin(i * 127.1) * 43758.5453;
  const s2 = Math.sin(i * 269.5) * 24634.6345;
  const s3 = Math.sin(i * 419.2) * 19283.7465;
  stars.push({
    x: Math.floor((s1 - Math.floor(s1)) * PW),
    y: Math.floor((s2 - Math.floor(s2)) * (PH * 0.64)),
    phase: (s3 - Math.floor(s3)) * Math.PI * 2,
    big: i % 14 === 0
  });
}

// Rising ember sparks across full panorama
const embers = [];
for (let i = 0; i < 58; i++) {
  const s1 = Math.sin(i * 91.7) * 43758.5453;
  const s2 = Math.sin(i * 313.3) * 19283.7465;
  embers.push({
    x: 16 + Math.floor((s1 - Math.floor(s1)) * (PW - 32)),
    y0: PH * (0.40 + 0.55 * (s2 - Math.floor(s2))),
    speed: 6 + (i % 6) * 2.2,
    phase: i * 0.45
  });
}

// Wing converging pixel data-pulses (shooting horizontally from outer walls toward center stage)
const beams = [];
for (let i = 0; i < 26; i++) {
  const s1 = Math.sin(i * 57.3) * 43758.5453;
  const s2 = Math.sin(i * 173.9) * 24634.6345;
  beams.push({
    row: 18 + Math.floor((s1 - Math.floor(s1)) * (PH - 48)),
    offset: (s2 - Math.floor(s2)),
    speed: 0.75 + (i % 5) * 0.28,
    len: 10 + (i % 4) * 7,
    orange: i % 3 !== 0
  });
}

function drawPixelMountain(yBase, amp, freq, phase, color) {
  pctx.fillStyle = color;
  for (let x = 0; x < PW; x++) {
    const h = Math.sin(x * freq + phase) * amp
            + Math.sin(x * freq * 2.3 + phase * 1.7) * (amp * 0.42)
            + Math.cos(x * freq * 5.1) * (amp * 0.14);
    const y = Math.round(yBase - h);
    pctx.fillRect(x, y, 1, PH - y);
  }
}

function drawPixelLanternIcon(cx, cy, glowAlpha) {
  pctx.fillStyle = \`rgba(255, 165, 0, \${glowAlpha * 0.24})\`;
  pctx.fillRect(cx - 6, cy - 6, 13, 13);
  pctx.fillStyle = \`rgba(255, 200, 90, \${glowAlpha * 0.48})\`;
  pctx.fillRect(cx - 3, cy - 3, 7, 7);
  pctx.fillStyle = '#382210';
  pctx.fillRect(cx - 2, cy - 4, 5, 1);
  pctx.fillRect(cx - 2, cy + 3, 5, 1);
  pctx.fillStyle = '#FF9F0A';
  pctx.fillRect(cx - 2, cy - 3, 5, 6);
  pctx.fillStyle = '#FFE48F';
  pctx.fillRect(cx - 1, cy - 2, 3, 4);
}

// Draw simple, atmospheric flowing light & soft shimmer across the left/right 1280px wings (zero HUD clutter)
function drawSideWings(t, sparkReveal, loadPct, wingExit) {
  const flowIn = easeOutCubic(t / 0.85);
  if (flowIn <= 0) return;

  ctx.save();
  ctx.globalAlpha = flowIn * wingExit;

  // Soft outer vignette so the center stage naturally takes focus
  const vigL = ctx.createLinearGradient(0, 0, CENTER_L + 180, 0);
  vigL.addColorStop(0, 'rgba(5, 8, 15, 0.62)');
  vigL.addColorStop(0.65, 'rgba(7, 11, 20, 0.24)');
  vigL.addColorStop(1, 'rgba(7, 11, 20, 0)');
  ctx.fillStyle = vigL;
  ctx.fillRect(0, 0, CENTER_L + 180, H);

  const vigR = ctx.createLinearGradient(W, 0, CENTER_R - 180, 0);
  vigR.addColorStop(0, 'rgba(5, 8, 15, 0.62)');
  vigR.addColorStop(0.65, 'rgba(7, 11, 20, 0.24)');
  vigR.addColorStop(1, 'rgba(7, 11, 20, 0)');
  ctx.fillStyle = vigR;
  ctx.fillRect(CENTER_R - 180, 0, CENTER_L + 180, H);

  function drawFlowRibbon(isRight) {
    ctx.save();
    if (isRight) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }

    // 1. Drifting soft warm-gold & cool steel-blue ambient radial washes
    const drift1 = Math.sin(t * 1.05) * 110;
    const drift2 = Math.cos(t * 0.85) * 75;
    const g1 = ctx.createRadialGradient(460 + drift1, H * 0.44 + drift2 * 0.45, 24, 460 + drift1, H * 0.44 + drift2 * 0.45, 620);
    g1.addColorStop(0, 'rgba(255, 165, 0, 0.20)');
    g1.addColorStop(0.45, 'rgba(255, 140, 20, 0.08)');
    g1.addColorStop(1, 'rgba(255, 140, 20, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, CENTER_L + 220, H);

    const g2 = ctx.createRadialGradient(840 - drift2, H * 0.62 - drift1 * 0.35, 24, 840 - drift2, H * 0.62 - drift1 * 0.35, 520);
    g2.addColorStop(0, 'rgba(72, 150, 245, 0.16)');
    g2.addColorStop(0.55, 'rgba(56, 120, 210, 0.06)');
    g2.addColorStop(1, 'rgba(56, 120, 210, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, CENTER_L + 220, H);

    // 2. Smooth diagonal sweeping light beam moving gracefully inward toward center stage
    const sweepPos = (t * 0.34) % 1.0;
    const beamX = -260 + sweepPos * (CENTER_L + 520);
    const beamAlpha = 0.13 * Math.sin(sweepPos * Math.PI);
    const beamGrad = ctx.createLinearGradient(beamX - 280, 0, beamX + 280, 0);
    beamGrad.addColorStop(0, 'rgba(255, 185, 72, 0)');
    beamGrad.addColorStop(0.5, \`rgba(255, 185, 72, \${beamAlpha})\`);
    beamGrad.addColorStop(1, 'rgba(255, 185, 72, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(beamX - 180, 0);
    ctx.lineTo(beamX + 360, 0);
    ctx.lineTo(beamX + 120, H);
    ctx.lineTo(beamX - 420, H);
    ctx.closePath();
    ctx.fill();

    // 3. Silky layered glowing wave ribbons undulating calmly across each wing with zero hard inner edge
    for (let layer = 0; layer < 2; layer++) {
      const baseY = H * (0.52 + layer * 0.10);
      const maxX = CENTER_L + 220;
      const waveGrad = ctx.createLinearGradient(0, baseY, maxX, baseY);
      if (layer === 0) {
        waveGrad.addColorStop(0, 'rgba(255, 165, 0, 0.02)');
        waveGrad.addColorStop(0.45, 'rgba(255, 175, 45, 0.14)');
        waveGrad.addColorStop(0.82, 'rgba(255, 175, 45, 0.03)');
        waveGrad.addColorStop(1, 'rgba(255, 175, 45, 0)');
      } else {
        waveGrad.addColorStop(0, 'rgba(86, 162, 255, 0.02)');
        waveGrad.addColorStop(0.45, 'rgba(86, 162, 255, 0.11)');
        waveGrad.addColorStop(0.82, 'rgba(86, 162, 255, 0.02)');
        waveGrad.addColorStop(1, 'rgba(86, 162, 255, 0)');
      }
      ctx.fillStyle = waveGrad;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= maxX; x += 28) {
        const y = baseY
          + Math.sin(x * 0.0040 - t * (1.6 + layer * 0.5) + layer * 1.3) * (46 - layer * 10)
          + Math.cos(x * 0.0020 + t * 0.85) * 20;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(maxX, H);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  drawFlowRibbon(false);
  drawFlowRibbon(true);
  ctx.restore();
}

window.renderFrame = function(frameIdx) {
  const t = frameIdx / ${FPS};
  const bgAlphaIn = clamp01(t / 0.35);
  const contentExit = t > 4.20 ? 1 - easeInOut((t - 4.20) / 0.60) : 1;
  const exitLift = t > 4.20 ? easeInOut((t - 4.20) / 0.60) * 28 : 0;
  const loadPct = clamp01((t - 1.85) / 2.05);

  // --- 1. Full 768x192 coarse pixel-art starry night sky panorama (x6 -> 4608x1152) ---
  const grad = pctx.createLinearGradient(0, 0, 0, PH);
  grad.addColorStop(0, '#070B13');
  grad.addColorStop(0.55, '#101A2B');
  grad.addColorStop(1, '#19253B');
  pctx.fillStyle = grad;
  pctx.fillRect(0, 0, PW, PH);

  // Pixel clouds drifting across full 4:1 horizon
  pctx.fillStyle = 'rgba(42, 58, 86, 0.34)';
  for (let i = 0; i < 14; i++) {
    const cx = Math.round(((i * 68 + t * 2.8) % (PW + 64)) - 32);
    const cy = 38 + (i % 4) * 14;
    pctx.fillRect(cx, cy, 36, 6);
    pctx.fillRect(cx + 8, cy - 4, 20, 4);
  }

  // Twinkling pixel stars
  stars.forEach(s => {
    const tw = 0.45 + 0.55 * Math.sin(t * 2.8 + s.phase);
    pctx.fillStyle = \`rgba(225, 236, 255, \${tw * 0.85})\`;
    pctx.fillRect(s.x, s.y, 1, 1);
    if (s.big && tw > 0.72) {
      pctx.fillStyle = \`rgba(255, 238, 196, \${(tw - 0.5) * 0.9})\`;
      pctx.fillRect(s.x - 1, s.y, 3, 1);
      pctx.fillRect(s.x, s.y - 1, 1, 3);
    }
  });

  const sparkReveal = easeOutCubic(t / 1.0);

  // Center warm horizon glow
  const glowR = 34 + sparkReveal * 72;
  const rg = pctx.createRadialGradient(PW / 2, 126, 2, PW / 2, 126, glowR);
  rg.addColorStop(0, \`rgba(255, 168, 36, \${0.30 * sparkReveal})\`);
  rg.addColorStop(0.55, \`rgba(255, 130, 15, \${0.11 * sparkReveal})\`);
  rg.addColorStop(1, 'rgba(255, 130, 15, 0)');
  pctx.fillStyle = rg;
  pctx.fillRect(0, 0, PW, PH);

  // Continuous pixel mountain silhouettes across full 4608px
  drawPixelMountain(142, 19, 0.018, 0.4, '#141E30');
  drawPixelMountain(153, 14, 0.030, 2.1, '#0F1624');
  drawPixelMountain(166, 9,  0.044, 4.0, '#090D16');

  pctx.fillStyle = '#0D0E14';
  pctx.fillRect(0, 166, PW, 26);
  pctx.fillStyle = '#1E1D26';
  pctx.fillRect(0, 166, PW, 1);

  // Embers across full sky
  embers.forEach(e => {
    const age = (t + e.phase) % 5.5;
    const py = Math.round(e.y0 - age * e.speed);
    if (py > 8 && py < 164) {
      const a = Math.sin(clamp01(age / 5.5) * Math.PI) * 0.78 * sparkReveal;
      pctx.fillStyle = \`rgba(255, 180, 56, \${a})\`;
      pctx.fillRect(e.x, py, 1, 1);
    }
  });

  // Initial spark
  if (t < 1.30) {
    const sp = t < 0.75 ? easeOutCubic(t / 0.75) : 1 - easeInOut((t - 0.75) / 0.55);
    drawPixelLanternIcon(Math.round(PW / 2), 72, sp);
  }

  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pxCan, 0, 0, W, H);

  // --- 2. Cool Symmetric Side-Wing Telemetry HUD & Effects (4:1 Exclusive!) ---
  drawSideWings(t, sparkReveal, loadPct, contentExit);

  // --- 3. Center Hero Stage (x = 1280..3328, center = 2304): Official Logo + Upgraded Title ---
  ctx.save();
  ctx.globalAlpha = contentExit;

  const logoIn = easeOutCubic((t - 0.70) / 0.75);
  if (logoIn > 0 && cleanLogoCanvas) {
    const cy = Math.round(375 - exitLift);
    const scale = 2.18 * (0.93 + 0.07 * logoIn); // crisp ~610x229
    const lw = cleanLogoCanvas.width * scale;
    const lh = cleanLogoCanvas.height * scale;

    const padX = 62, padY = 28;
    const bx = CX - lw / 2 - padX;
    const by = cy - lh / 2 - padY;
    const bw = lw + padX * 2;
    const bh = lh + padY * 2;

    ctx.save();
    ctx.globalAlpha = logoIn * contentExit;
    ctx.fillStyle = 'rgba(10, 15, 26, 0.76)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(255, 165, 0, 0.30)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    const arm = 24;
    const spread = (1 - logoIn) * 30;
    ctx.fillStyle = '#FFA500';
    ctx.fillRect(bx - spread - 3, by - spread - 3, arm, 5);
    ctx.fillRect(bx - spread - 3, by - spread - 3, 5, arm);
    ctx.fillRect(bx + bw + spread + 3 - arm, by - spread - 3, arm, 5);
    ctx.fillRect(bx + bw + spread - 2, by - spread - 3, 5, arm);
    ctx.fillRect(bx - spread - 3, by + bh + spread - 2, arm, 5);
    ctx.fillRect(bx - spread - 3, by + bh + spread + 3 - arm, 5, arm);
    ctx.fillRect(bx + bw + spread + 3 - arm, by + bh + spread - 2, arm, 5);
    ctx.fillRect(bx + bw + spread - 2, by + bh + spread + 3 - arm, 5, arm);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cleanLogoCanvas, CX - lw / 2, cy - lh / 2, lw, lh);
    ctx.restore();
  }

  const divIn = easeOutCubic((t - 1.18) / 0.55);
  if (divIn > 0) {
    const dy = Math.round(558 - exitLift);
    const halfSpan = Math.round(430 * divIn);
    ctx.save();
    ctx.globalAlpha = divIn * contentExit;
    const lg = ctx.createLinearGradient(CX - halfSpan, dy, CX + halfSpan, dy);
    lg.addColorStop(0, 'rgba(255,165,0,0)');
    lg.addColorStop(0.25, 'rgba(255,165,0,0.88)');
    lg.addColorStop(0.5, '#FFD268');
    lg.addColorStop(0.75, 'rgba(255,165,0,0.88)');
    lg.addColorStop(1, 'rgba(255,165,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(CX - halfSpan, dy, halfSpan * 2, 3);
    ctx.fillStyle = '#FFA500';
    ctx.fillRect(CX - 6, dy - 5, 12, 12);
    ctx.fillStyle = '#FFF4C8';
    ctx.fillRect(CX - 3, dy - 2, 6, 6);
    ctx.restore();
  }

  // UPGRADED TITLE: "THE OGs · 过来人"
  const titleIn = easeOutCubic((t - 1.40) / 0.65);
  if (titleIn > 0) {
    const ty = Math.round(662 + (1 - titleIn) * 20 - exitLift);
    ctx.save();
    ctx.globalAlpha = titleIn * contentExit;
    ctx.textBaseline = 'middle';

    const leftTxt = 'THE OGs';
    const midTxt = '  ·  ';
    const rightTxt = '过来人';

    ctx.font = '800 84px "Consolas", "Bahnschrift", "Microsoft YaHei UI", sans-serif';
    const wLeft = ctx.measureText(leftTxt).width;
    ctx.font = '700 66px "Microsoft YaHei UI", sans-serif';
    const wMid = ctx.measureText(midTxt).width;
    const wRight = ctx.measureText(rightTxt).width;
    let xCur = CX - (wLeft + wMid + wRight) / 2;

    ctx.textAlign = 'left';
    ctx.font = '800 84px "Consolas", "Bahnschrift", "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#070A12'; ctx.fillText(leftTxt, xCur + 4, ty + 4);
    ctx.fillStyle = '#FAF6EE'; ctx.fillText(leftTxt, xCur, ty);
    xCur += wLeft;

    ctx.font = '700 66px "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#070A12'; ctx.fillText(midTxt, xCur + 3, ty + 3);
    ctx.fillStyle = '#FFA500'; ctx.fillText(midTxt, xCur, ty);
    xCur += wMid;

    ctx.fillStyle = '#070A12'; ctx.fillText(rightTxt, xCur + 4, ty + 4);
    ctx.fillStyle = '#FFB020'; ctx.fillText(rightTxt, xCur, ty);
    ctx.restore();
  }

  // UPGRADED SUBTITLE GROUNDED IN SONG SOUL
  const subIn = easeOutCubic((t - 1.72) / 0.60);
  if (subIn > 0) {
    const sy = Math.round(744 + (1 - subIn) * 14 - exitLift);
    ctx.save();
    ctx.globalAlpha = subIn * contentExit;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 28px "Consolas", "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#9FB3D1';
    ctx.fillText('CONTINENTAL  ·  PROCESS ENGINEERING  ·  ANNUAL PARTY', CX, sy);

    ctx.font = '500 28px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillStyle = '#EADFC8';
    ctx.fillText('致每一位执着坚守的工艺人   ·   与你一起创造可能', CX, sy + 56);
    ctx.restore();
  }

  // Retro Pixel Loading Bar
  const loadAlpha = easeOutCubic((t - 1.85) / 0.45);
  if (loadAlpha > 0) {
    const barW = 500, barH = 20;
    const bx = CX - barW / 2;
    const by = Math.round(912 - exitLift);

    ctx.save();
    ctx.globalAlpha = loadAlpha * contentExit;
    ctx.font = '700 19px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFA500';
    const pctNum = Math.min(100, Math.round(loadPct * 100));
    const blink = (Math.floor(t * 4) % 2 === 0) ? '▸ ' : '  ';
    ctx.fillText(\`\${blink}LOADING STORY ... \${String(pctNum).padStart(3, '0')}%\`, CX, by - 18);

    ctx.fillStyle = '#090D16';
    ctx.fillRect(bx - 4, by - 4, barW + 8, barH + 8);
    ctx.strokeStyle = '#53688A';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - 4, by - 4, barW + 8, barH + 8);

    const blocks = 20;
    const step = barW / blocks;
    const filled = Math.round(loadPct * blocks);
    for (let k = 0; k < blocks; k++) {
      ctx.fillStyle = k < filled ? (k === filled - 1 ? '#FFD268' : '#FFA500') : 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx + k * step + 2, by + 2, step - 4, barH - 4);
    }
    ctx.restore();
  }

  ctx.restore();

  if (bgAlphaIn < 1) {
    ctx.fillStyle = \`rgba(0, 0, 0, \${1 - bgAlphaIn})\`;
    ctx.fillRect(0, 0, W, H);
  }
  if (t > 4.65) {
    const dip = easeInOut((t - 4.65) / 0.35) * 0.35;
    ctx.fillStyle = \`rgba(7, 10, 18, \${dip})\`;
    ctx.fillRect(0, 0, W, H);
  }
};
</script>
</body>
</html>`;

  const htmlPath = path.join(tempDir, 'intro_5s_4x1.html');
  const out4x1 = path.join(outDir, 'intro_5s_4x1_preview.mp4');
  const out16x9 = path.join(outDir, 'intro_5s_preview.mp4');
  fs.writeFileSync(htmlPath, html, 'utf8');

  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--headless=new', '--disable-gpu', '--no-sandbox']
  });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto('file:///' + htmlPath.replace(/\\/g, '/'));
  await page.evaluate(() => window.__ready);

  console.log(`Rendering ${FRAMES} frames (${DUR}s @ ${FPS}fps, ${W}x${H}) via Playwright -> FFmpeg...`);
  const frameDir = path.join(tempDir, 'intro_4x1_frames');
  if (!fs.existsSync(frameDir)) fs.mkdirSync(frameDir, { recursive: true });

  for (let i = 0; i < FRAMES; i++) {
    const dataUrl = await page.evaluate((idx) => {
      window.renderFrame(idx);
      return document.getElementById('c').toDataURL('image/png');
    }, i);
    const b64 = dataUrl.slice('data:image/png;base64,'.length);
    fs.writeFileSync(path.join(frameDir, `f_${String(i).padStart(4, '0')}.png`), Buffer.from(b64, 'base64'));
  }
  await browser.close();

  console.log('Encoding 4608x1152 (4:1) ultra-wide intro preview...');
  execSync(
    `"${ffmpeg}" -y -framerate ${FPS} -i "${path.join(frameDir, 'f_%04d.png')}" -i "${wavPath}" ` +
    `-c:v libx264 -profile:v high -preset fast -crf 17 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv ` +
    `-c:a aac -b:a 320k -ar 48000 -movflags +faststart -shortest "${out4x1}"`,
    { stdio: 'ignore' }
  );

  console.log('Extracting matched 1920x1080 (16:9) center cut...');
  execSync(
    `"${ffmpeg}" -y -i "${out4x1}" -vf "crop=2048:1152:1280:0,scale=1920:1080:flags=lanczos" ` +
    `-c:v libx264 -profile:v high -preset fast -crf 17 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv ` +
    `-c:a copy -movflags +faststart "${out16x9}"`,
    { stdio: 'ignore' }
  );

  // Extract 4:1 sheet for inspection
  execSync(
    `"${ffmpeg}" -y -i "${out4x1}" -vf "select='eq(n,12)+eq(n,40)+eq(n,75)+eq(n,95)',scale=1536:-1,tile=1x4" -vsync vfr -frames:v 1 "${path.join(tempDir, 'intro_4x1_sheet.png')}"`,
    { stdio: 'ignore' }
  );

  console.log(`Done! 4:1=${(fs.statSync(out4x1).size / 1048576).toFixed(2)} MB | 16:9=${(fs.statSync(out16x9).size / 1048576).toFixed(2)} MB`);
}

main().catch(err => { console.error(err); process.exit(1); });
