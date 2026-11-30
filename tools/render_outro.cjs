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
const PW = 768; // 768 * 6 = 4608
const PH = 192; // 192 * 6 = 1152
const FPS = 24;
const DUR = 15.0;
const FRAMES = Math.round(FPS * DUR); // 360 frames

function writeOutroAudioWav(wavPath) {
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

  // Warm resolving 15s pad + delicate bell notes matching credit crawl & graceful final lantern fade
  const notes = [
    { f: 146.83, start: 0.00, atk: 0.65, rel: 14.2, amp: 0.13 }, // D3 warm sustain
    { f: 220.00, start: 0.15, atk: 0.80, rel: 13.8, amp: 0.09 }, // A3
    { f: 369.99, start: 0.30, atk: 0.95, rel: 12.8, amp: 0.06 }, // F#4 warm resolve
    { f: 587.33, start: 0.55, atk: 0.02, rel: 2.6, amp: 0.11, chime: true }, // STAGE CLEAR chime
    { f: 440.00, start: 3.60, atk: 0.02, rel: 2.4, amp: 0.08, chime: true },
    { f: 523.25, start: 7.20, atk: 0.02, rel: 2.4, amp: 0.07, chime: true },
    { f: 440.00, start: 10.90, atk: 0.02, rel: 2.8, amp: 0.09, chime: true }, // lantern blooms
    { f: 293.66, start: 12.60, atk: 0.03, rel: 2.3, amp: 0.08, chime: true }  // final warm bell as lamp fades
  ];

  for (let i = 0; i < nSamples; i++) {
    const t = i / sr;
    let l = 0, r = 0;
    for (const n of notes) {
      if (t < n.start) continue;
      const dt = t - n.start;
      const envAtk = Math.min(1, dt / n.atk);
      const envRel = n.chime ? Math.exp(-dt * 1.40) : Math.max(0, 1 - Math.max(0, t - 11.2) / 3.5);
      const wave = n.chime
        ? (Math.sin(2 * Math.PI * n.f * dt) * 0.80 + Math.sin(2 * Math.PI * n.f * 2 * dt) * 0.20 * Math.exp(-dt * 3.2))
        : (Math.sin(2 * Math.PI * n.f * dt) * 0.82 + Math.sin(2 * Math.PI * n.f * 0.5 * dt) * 0.18);
      const val = wave * envAtk * envRel * n.amp;
      l += val * (n.chime ? 0.94 : 1.0);
      r += val * (n.chime ? 1.06 : 1.0);
    }
    const master = Math.min(1, t / 0.15) * (t > 13.0 ? Math.max(0, (DUR - t) / 2.0) : 1);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l * master)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r * master)) * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(wavPath, buf);
}

async function main() {
  const logoDataUri = 'data:image/png;base64,' + fs.readFileSync(logoPath).toString('base64');
  const wavPath = path.join(tempDir, 'outro_audio.wav');
  writeOutroAudioWav(wavPath);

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
const CENTER_L = 1280, CENTER_R = 3328;

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const pxCan = document.createElement('canvas');
pxCan.width = PW;
pxCan.height = PH;
const pctx = pxCan.getContext('2d');

const creditCan = document.createElement('canvas');
creditCan.width = 1600;
creditCan.height = H;
const cctx = creditCan.getContext('2d');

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

const stars = [];
for (let i = 0; i < 200; i++) {
  const s1 = Math.sin(i * 127.1) * 43758.5453;
  const s2 = Math.sin(i * 269.5) * 24634.6345;
  const s3 = Math.sin(i * 419.2) * 19283.7465;
  stars.push({
    x: Math.floor((s1 - Math.floor(s1)) * PW),
    y: Math.floor((s2 - Math.floor(s2)) * (PH * 0.65)),
    phase: (s3 - Math.floor(s3)) * Math.PI * 2,
    big: i % 15 === 0
  });
}

// Gentle floating warm lanterns drifting up into night sky (echoing finale_04!)
const skyLanterns = [];
for (let i = 0; i < 26; i++) {
  const s1 = Math.sin(i * 73.1) * 43758.5453;
  const s2 = Math.sin(i * 199.7) * 24634.6345;
  skyLanterns.push({
    x: 24 + Math.floor((s1 - Math.floor(s1)) * (PW - 48)),
    y0: PH * (0.25 + 0.60 * (s2 - Math.floor(s2))),
    speed: 3.2 + (i % 4) * 1.1,
    phase: i * 0.8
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

// Ornate multi-layer pixel lantern with breathing flame, shimmering cross-star rays, and golden orbiting dust motes
const lampMotes = [];
for (let i = 0; i < 28; i++) {
  const s1 = Math.sin(i * 151.3) * 43758.5453;
  const s2 = Math.sin(i * 293.7) * 19283.7465;
  lampMotes.push({
    angle0: (s1 - Math.floor(s1)) * Math.PI * 2,
    radius: 16 + (s2 - Math.floor(s2)) * 46,
    speed: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 5) * 0.18),
    rise: (s2 - Math.floor(s2)) * 22,
    phase: i * 0.65
  });
}

function drawPixelLamp(cx, cy, intensity, t) {
  if (intensity <= 0.01) return;
  const breath = 0.90 + 0.10 * Math.sin(t * 5.2) + 0.05 * Math.cos(t * 9.3);
  const glow = intensity * breath;

  // 1. Wide multi-stop golden radial bloom on main 4K canvas so glow is silky-smooth
  const hr = (180 + glow * 340);
  const hg = ctx.createRadialGradient(CX + 3, cy * 6, 8, CX + 3, cy * 6, hr);
  hg.addColorStop(0.00, \`rgba(255, 245, 200, \${0.42 * glow})\`);
  hg.addColorStop(0.22, \`rgba(255, 192, 66, \${0.28 * glow})\`);
  hg.addColorStop(0.55, \`rgba(255, 145, 18, \${0.11 * glow})\`);
  hg.addColorStop(1.00, 'rgba(255, 120, 0, 0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(CX + 3, cy * 6, hr, 0, Math.PI * 2);
  ctx.fill();

  // 2. Shimmering 4-point cross-star rays around core (gracefully contract as lamp dims)
  if (glow > 0.12) {
    const lx = CX + 3, ly = cy * 6;
    const armH = 110 + glow * 210;
    const armV = 85 + glow * 155;
    const rayA = Math.pow(glow, 1.3) * 0.55;
    const gH = ctx.createLinearGradient(lx - armH, ly, lx + armH, ly);
    gH.addColorStop(0, 'rgba(255,230,150,0)');
    gH.addColorStop(0.5, \`rgba(255,244,204,\${rayA})\`);
    gH.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = gH;
    ctx.fillRect(lx - armH, ly - 2, armH * 2, 4);

    const gV = ctx.createLinearGradient(lx, ly - armV, lx, ly + armV);
    gV.addColorStop(0, 'rgba(255,230,150,0)');
    gV.addColorStop(0.5, \`rgba(255,244,204,\${rayA})\`);
    gV.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = gV;
    ctx.fillRect(lx - 2, ly - armV, 4, armV * 2);
  }

  // 3. Orbiting & gently rising golden stardust motes around the lantern
  lampMotes.forEach((m, idx) => {
    const ang = m.angle0 + t * m.speed;
    const rad = m.radius * (0.45 + 0.55 * intensity) * 4.2;
    const mx = CX + 3 + Math.cos(ang) * rad;
    const my = cy * 6 + Math.sin(ang) * (rad * 0.62) - m.rise * 2.5 - Math.sin(t * 2 + m.phase) * 18;
    const tw = 0.4 + 0.6 * Math.sin(t * 4.5 + m.phase);
    const ma = Math.max(0, Math.min(1, tw * Math.pow(intensity, 1.15) * 0.88));
    if (ma > 0.03) {
      const sz = idx % 4 === 0 ? 6 : 4;
      ctx.fillStyle = idx % 3 === 0 ? \`rgba(255,244,196,\${ma})\` : \`rgba(255,175,45,\${ma})\`;
      ctx.fillRect(Math.round(mx - sz / 2), Math.round(my - sz / 2), sz, sz);
    }
  });

  // 4. Ornate Pixel Lantern Body drawn crisp on 6x grid (centered at CX, cy*6)
  const sc = 6;
  const ox = Math.round((PW / 2 - 4) * sc);
  const oy = Math.round((cy - 7) * sc);
  function pxRect(px, py, pw, ph, col) {
    ctx.fillStyle = col;
    ctx.fillRect(ox + px * sc, oy + py * sc, pw * sc, ph * sc);
  }

  const frameA = Math.min(1, intensity * 1.6);
  const ironDark = \`rgba(28, 34, 48, \${frameA})\`;
  const ironEdge = \`rgba(68, 80, 108, \${frameA})\`;
  const amberOuter = \`rgba(255, 145, 16, \${Math.min(1, glow * 1.1)})\`;
  const goldMid = \`rgba(255, 204, 72, \${glow})\`;
  const coreWhite = \`rgba(255, 248, 214, \${Math.pow(glow, 0.85)})\`;

  // Hanging ring + top finial cap
  pxRect(3, 0, 3, 1, ironEdge);
  pxRect(4, 1, 1, 1, ironDark);
  pxRect(2, 2, 5, 1, ironEdge);
  pxRect(1, 3, 7, 1, ironDark);
  // Glass body frame (rows 4..10)
  pxRect(1, 4, 1, 7, ironDark);
  pxRect(7, 4, 1, 7, ironDark);
  pxRect(2, 4, 5, 7, amberOuter);
  // Side lattice ribs
  pxRect(2, 4, 1, 7, \`rgba(96, 52, 16, \${frameA * 0.55})\`);
  pxRect(6, 4, 1, 7, \`rgba(96, 52, 16, \${frameA * 0.55})\`);
  // Inner warm flame (breathes subtly when lit, contracts to tiny ember on dim-out)
  if (glow > 0.25) {
    pxRect(3, 5, 3, 5, goldMid);
    pxRect(4, 6, 1, 3, coreWhite);
    if (breath > 0.94) pxRect(4, 5, 1, 1, coreWhite);
  } else if (glow > 0.04) {
    pxRect(4, 7, 1, 2, goldMid);
    pxRect(4, 7, 1, 1, coreWhite);
  }
  // Bottom wrought-iron base + dangling pixel tassel
  pxRect(1, 11, 7, 1, ironDark);
  pxRect(2, 12, 5, 1, ironEdge);
  pxRect(4, 13, 1, 2, \`rgba(214, 134, 42, \${frameA * 0.85})\`);
}

// Matching ultra-clean flowing aurora light on 4:1 wings (zero clutter)
function drawSideWings(t, wingAlpha) {
  if (wingAlpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = wingAlpha;

  const vigL = ctx.createLinearGradient(0, 0, CENTER_L + 180, 0);
  vigL.addColorStop(0, 'rgba(4, 6, 12, 0.66)');
  vigL.addColorStop(0.65, 'rgba(7, 11, 20, 0.25)');
  vigL.addColorStop(1, 'rgba(7, 11, 20, 0)');
  ctx.fillStyle = vigL;
  ctx.fillRect(0, 0, CENTER_L + 180, H);

  const vigR = ctx.createLinearGradient(W, 0, CENTER_R - 180, 0);
  vigR.addColorStop(0, 'rgba(4, 6, 12, 0.66)');
  vigR.addColorStop(0.65, 'rgba(7, 11, 20, 0.25)');
  vigR.addColorStop(1, 'rgba(7, 11, 20, 0)');
  ctx.fillStyle = vigR;
  ctx.fillRect(CENTER_R - 180, 0, CENTER_L + 180, H);

  function drawWingRibbon(isRight) {
    ctx.save();
    if (isRight) { ctx.translate(W, 0); ctx.scale(-1, 1); }

    const d1 = Math.sin(t * 0.72) * 90;
    const d2 = Math.cos(t * 0.62) * 65;
    const g1 = ctx.createRadialGradient(460 + d1, H * 0.45 + d2 * 0.4, 24, 460 + d1, H * 0.45 + d2 * 0.4, 580);
    g1.addColorStop(0, 'rgba(255, 165, 0, 0.16)');
    g1.addColorStop(0.5, 'rgba(255, 140, 20, 0.06)');
    g1.addColorStop(1, 'rgba(255, 140, 20, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, CENTER_L + 220, H);

    const g2 = ctx.createRadialGradient(820 - d2, H * 0.62 - d1 * 0.3, 24, 820 - d2, H * 0.62 - d1 * 0.3, 500);
    g2.addColorStop(0, 'rgba(72, 150, 245, 0.13)');
    g2.addColorStop(0.55, 'rgba(56, 120, 210, 0.05)');
    g2.addColorStop(1, 'rgba(56, 120, 210, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, CENTER_L + 220, H);

    for (let layer = 0; layer < 2; layer++) {
      const baseY = H * (0.54 + layer * 0.10);
      const maxX = CENTER_L + 220;
      const wg = ctx.createLinearGradient(0, baseY, maxX, baseY);
      if (layer === 0) {
        wg.addColorStop(0, 'rgba(255, 165, 0, 0.02)');
        wg.addColorStop(0.45, 'rgba(255, 175, 45, 0.12)');
        wg.addColorStop(0.82, 'rgba(255, 175, 45, 0.02)');
        wg.addColorStop(1, 'rgba(255, 175, 45, 0)');
      } else {
        wg.addColorStop(0, 'rgba(86, 162, 255, 0.02)');
        wg.addColorStop(0.45, 'rgba(86, 162, 255, 0.09)');
        wg.addColorStop(0.82, 'rgba(86, 162, 255, 0.02)');
        wg.addColorStop(1, 'rgba(86, 162, 255, 0)');
      }
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= maxX; x += 28) {
        const y = baseY
          + Math.sin(x * 0.0040 - t * (1.3 + layer * 0.4) + layer * 1.3) * (42 - layer * 10)
          + Math.cos(x * 0.0020 + t * 0.7) * 18;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(maxX, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawWingRibbon(false);
  drawWingRibbon(true);
  ctx.restore();
}

window.renderFrame = function(frameIdx) {
  const t = frameIdx / ${FPS};

  // Global world dim-down for the calm final lantern farewell (11.1s -> 15.0s)
  const worldDim = t > 11.1 ? 1 - easeInOut((t - 11.1) / 3.4) : 1;
  // Lantern blooms warmly as credits settle (10.6s -> 11.7s), shines in splendor, then gracefully fades (12.2s -> 14.75s)
  const lampIntensity = t < 10.6 ? 0 : (t < 11.7 ? easeOutCubic((t - 10.6) / 1.05) : (1 - easeInOut((t - 12.15) / 2.65)));

  // --- 1. Pixel Night Backdrop echoing Finale's fading warm sunset & sky lanterns ---
  const sunsetWarmth = Math.max(0, 1 - t / 4.8);
  const grad = pctx.createLinearGradient(0, 0, 0, PH);
  grad.addColorStop(0, '#070B13');
  grad.addColorStop(0.60, sunsetWarmth > 0.01 ? '#141D30' : '#0E1626');
  grad.addColorStop(1, sunsetWarmth > 0.01 ? \`rgba(\${Math.round(25 + 32 * sunsetWarmth)}, \${Math.round(37 + 16 * sunsetWarmth)}, 59, 1)\` : '#172236');
  pctx.fillStyle = grad;
  pctx.fillRect(0, 0, PW, PH);

  // Drifting pixel clouds
  pctx.fillStyle = \`rgba(42, 58, 86, \${0.32 * worldDim})\`;
  for (let i = 0; i < 14; i++) {
    const cx = Math.round(((i * 68 + t * 1.8) % (PW + 64)) - 32);
    const cy = 38 + (i % 4) * 14;
    pctx.fillRect(cx, cy, 36, 6);
    pctx.fillRect(cx + 8, cy - 4, 20, 4);
  }

  // Stars fade gently near the final black
  stars.forEach(s => {
    const tw = 0.45 + 0.55 * Math.sin(t * 2.4 + s.phase);
    pctx.fillStyle = \`rgba(225, 236, 255, \${tw * 0.80 * worldDim})\`;
    pctx.fillRect(s.x, s.y, 1, 1);
    if (s.big && tw > 0.72) {
      pctx.fillStyle = \`rgba(255, 238, 196, \${(tw - 0.5) * 0.85 * worldDim})\`;
      pctx.fillRect(s.x - 1, s.y, 3, 1);
      pctx.fillRect(s.x, s.y - 1, 1, 3);
    }
  });

  // Floating background lanterns from Finale slowly thinning out before final centerpiece lantern
  const lanternPopFade = t > 9.4 ? 1 - easeInOut((t - 9.4) / 2.0) : 1;
  if (lanternPopFade > 0.01) {
    skyLanterns.forEach(l => {
      const py = Math.round(l.y0 - t * l.speed * 0.75);
      if (py > 4 && py < 156) {
        const a = 0.75 * lanternPopFade * Math.sin(clamp01(py / 156) * Math.PI);
        pctx.fillStyle = \`rgba(255, 170, 40, \${a * 0.35})\`;
        pctx.fillRect(l.x - 1, py - 1, 4, 4);
        pctx.fillStyle = \`rgba(255, 210, 100, \${a})\`;
        pctx.fillRect(l.x, py, 2, 2);
      }
    });
  }

  // Warm radial sunset remnant fading into calm night
  if (worldDim > 0.01) {
    const glowR = 54 + sunsetWarmth * 44;
    const rg = pctx.createRadialGradient(PW / 2, 134, 2, PW / 2, 134, glowR);
    rg.addColorStop(0, \`rgba(255, 168, 42, \${(0.18 + 0.16 * sunsetWarmth) * worldDim})\`);
    rg.addColorStop(0.6, \`rgba(255, 130, 15, \${0.08 * worldDim})\`);
    rg.addColorStop(1, 'rgba(255, 130, 15, 0)');
    pctx.fillStyle = rg;
    pctx.fillRect(0, 0, PW, PH);
  }

  // Pixel mountains fade smoothly as final lantern holds the frame
  drawPixelMountain(142, 19, 0.018, 0.4, \`rgba(20, 30, 48, \${worldDim})\`);
  drawPixelMountain(153, 14, 0.030, 2.1, \`rgba(15, 22, 36, \${worldDim})\`);
  drawPixelMountain(166, 9,  0.044, 4.0, \`rgba(9, 13, 22, \${worldDim})\`);

  pctx.fillStyle = \`rgba(13, 14, 20, \${worldDim})\`;
  pctx.fillRect(0, 166, PW, 26);

  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pxCan, 0, 0, W, H);

  // Simple flowing light wings fading calmly before final lantern farewell
  const wingAlpha = easeOutCubic(t / 0.70) * (t > 10.0 ? 1 - easeInOut((t - 10.0) / 1.8) : 1);
  drawSideWings(t, wingAlpha);

  // Draw ornate multi-layered pixel lantern & golden stardust on full-res canvas after pixel backdrop
  if (lampIntensity > 0) {
    drawPixelLamp(Math.round(PW / 2), 92, lampIntensity, t);
  }

  // --- 2. STAGE CLEAR Header Beat (0.30s -> 3.10s) ---
  const scIn = easeOutCubic((t - 0.30) / 0.60);
  const scOut = t > 2.65 ? 1 - easeInOut((t - 2.65) / 0.55) : 1;
  const scAlpha = scIn * scOut;
  if (scAlpha > 0.01) {
    const lift = (1 - scIn) * 18 - (1 - scOut) * 28;
    ctx.save();
    ctx.globalAlpha = scAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const pillW = 460, pillH = 62;
    const px = CX - pillW / 2, py = Math.round(405 + lift) - pillH / 2;
    ctx.fillStyle = 'rgba(10, 15, 26, 0.80)';
    ctx.fillRect(px, py, pillW, pillH);
    ctx.strokeStyle = '#FFA500';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pillW, pillH);

    ctx.font = '800 34px "Consolas", "Bahnschrift", monospace';
    ctx.fillStyle = '#FFD268';
    ctx.fillText('▸   S T A G E   C L E A R   ◂', CX, py + pillH / 2 + 2);

    const dy = Math.round(528 + lift);
    ctx.font = '700 54px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillStyle = '#070A12';
    ctx.fillText('致每一位坚守岗位、并肩前行的 PE 人', CX + 4, dy + 4);
    ctx.fillStyle = '#FAF6EE';
    ctx.fillText('致每一位坚守岗位、并肩前行的 PE 人', CX, dy);

    const bw = Math.round(520 * scIn);
    const lg = ctx.createLinearGradient(CX - bw / 2, dy + 64, CX + bw / 2, dy + 64);
    lg.addColorStop(0, 'rgba(255,165,0,0)');
    lg.addColorStop(0.5, '#FFA500');
    lg.addColorStop(1, 'rgba(255,165,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(CX - bw / 2, dy + 64, bw, 3);
    ctx.restore();
  }

  // --- 3. Slower, Unhurried Movie-Style End Credits (2.75s -> 11.45s: full 8.7s calm crawl) ---
  if (t >= 2.65 && t <= 11.65) {
    const rollStart = 2.75;
    const rollEnd = 11.35;
    const prog = clamp01((t - rollStart) / (rollEnd - rollStart));
    const totalScrollDist = 1520;
    const baseScrollY = 990 - prog * totalScrollDist;

    cctx.clearRect(0, 0, creditCan.width, creditCan.height);
    const mcX = creditCan.width / 2;
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';

    function drawHeading(label, sub, y) {
      cctx.font = '700 22px "Consolas", monospace';
      cctx.fillStyle = '#FFA500';
      cctx.fillText(sub, mcX, y);
      cctx.font = '700 34px "Microsoft YaHei UI", sans-serif';
      cctx.fillStyle = '#E8EEF7';
      cctx.fillText(label, mcX, y + 40);
    }

    // Block 1: Starring / Story Cast
    let y = baseScrollY;
    drawHeading('故事原型与参演', 'STARRING  ·  THE OGs CAST', y);
    cctx.font = '700 42px "Microsoft YaHei UI", sans-serif';
    cctx.fillStyle = '#FAF6EE';
    cctx.fillText('涂必武   ·   老曹   ·   吴晗   ·   高小凡', mcX, y + 104);
    cctx.fillText('Gary   ·   传勇   ·   Allen', mcX, y + 162);

    // Block 2: Video Production Team (spacious balanced two-column movie credit)
    y += 285;
    drawHeading('视频制作团队', 'PRODUCTION TEAM', y);
    cctx.font = '600 28px "Microsoft YaHei UI", sans-serif';
    cctx.fillStyle = '#9FB3D1';
    cctx.fillText('策划监制  ·  PRODUCER', mcX - 270, y + 98);
    cctx.fillText('制作与后期  ·  DIRECTOR & EDITOR', mcX + 270, y + 98);

    cctx.font = '700 44px "Microsoft YaHei UI", sans-serif';
    cctx.fillStyle = '#FFD268';
    cctx.fillText('马宇翔', mcX - 270, y + 152);
    cctx.fillStyle = '#FAF6EE';
    cctx.fillText('汪乐宸', mcX + 270, y + 152);

    // Block 3: Verified Official Tool & Model Credits
    y += 280;
    drawHeading('技术与工具支持', 'POWERED BY', y);
    cctx.font = '600 25px "Consolas", "Microsoft YaHei UI", sans-serif';
    cctx.fillStyle = '#C7D6EA';
    cctx.fillText('工作流与提示词工程   ·   Google Antigravity & Google Gemini', mcX, y + 96);
    cctx.fillText('AI 视频影像生成   ·   Google Flow (Veo) & 即梦 Seedance', mcX, y + 142);
    cctx.fillText('片头片尾程序化渲染   ·   Canvas 2D · Playwright · FFmpeg', mcX, y + 188);

    // Block 4: Brand Sign-Off Logo
    y += 305;
    if (cleanLogoCanvas) {
      const sc = 1.68;
      const lw = cleanLogoCanvas.width * sc;
      const lh = cleanLogoCanvas.height * sc;
      cctx.imageSmoothingEnabled = true;
      cctx.imageSmoothingQuality = 'high';
      cctx.drawImage(cleanLogoCanvas, mcX - lw / 2, y - lh / 2, lw, lh);
    }
    cctx.font = '600 26px "Microsoft YaHei UI", sans-serif';
    cctx.fillStyle = '#EADFC8';
    cctx.fillText('你不是一个人   ·   未来有我留的灯', mcX, y + 122);

    // Soft top & bottom gradient alpha mask on creditCan using destination-in
    cctx.save();
    cctx.globalCompositeOperation = 'destination-in';
    const maskG = cctx.createLinearGradient(0, 120, 0, H - 120);
    maskG.addColorStop(0.00, 'rgba(0,0,0,0)');
    maskG.addColorStop(0.16, 'rgba(0,0,0,1)');
    maskG.addColorStop(0.84, 'rgba(0,0,0,1)');
    maskG.addColorStop(1.00, 'rgba(0,0,0,0)');
    cctx.fillStyle = maskG;
    cctx.fillRect(0, 0, creditCan.width, creditCan.height);
    cctx.restore();

    const rollFade = clamp01((t - 2.65) / 0.35) * (t > 10.65 ? 1 - easeInOut((t - 10.65) / 0.85) : 1);
    ctx.save();
    ctx.globalAlpha = rollFade;
    ctx.drawImage(creditCan, CX - creditCan.width / 2, 0);
    ctx.restore();
  }

  // Smooth fade-in on frame 0..0.35s so it blends gently from finale_04
  if (t < 0.35) {
    ctx.fillStyle = \`rgba(8, 12, 20, \${(1 - t / 0.35) * 0.45})\`;
    ctx.fillRect(0, 0, W, H);
  }
  // Very final clean fade to pure black at 14.50..15.00s after the lantern softly extinguishes
  if (t > 14.50) {
    const blackOut = easeInOut((t - 14.50) / 0.50);
    ctx.fillStyle = \`rgba(0, 0, 0, \${blackOut})\`;
    ctx.fillRect(0, 0, W, H);
  }
};
</script>
</body>
</html>`;

  const htmlPath = path.join(tempDir, 'outro_4x1.html');
  const out4x1 = path.join(outDir, 'outro_15s_4x1_preview.mp4');
  const out16x9 = path.join(outDir, 'outro_15s_preview.mp4');
  fs.writeFileSync(htmlPath, html, 'utf8');

  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--headless=new', '--disable-gpu', '--no-sandbox']
  });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto('file:///' + htmlPath.replace(/\\/g, '/'));
  await page.evaluate(() => window.__ready);

  console.log(`Rendering ${FRAMES} outro frames (${DUR}s @ ${FPS}fps, ${W}x${H})...`);
  const frameDir = path.join(tempDir, 'outro_4x1_frames');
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

  console.log('Encoding 4608x1152 (4:1) outro preview...');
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

  // Extract 5-panel vertical sheet across key beats: 1.4s (STAGE CLEAR), 4.5s (Cast), 6.8s (Team), 9.0s (Tech+Logo), 12.0s (Ornate Lantern)
  execSync(
    `"${ffmpeg}" -y -i "${out4x1}" -vf "select='eq(n,34)+eq(n,108)+eq(n,163)+eq(n,216)+eq(n,288)',scale=1536:-1,tile=1x5" -vsync vfr -frames:v 1 "${path.join(tempDir, 'outro_4x1_sheet.png')}"`,
    { stdio: 'ignore' }
  );

  console.log(`Done! 4:1=${(fs.statSync(out4x1).size / 1048576).toFixed(2)} MB | 16:9=${(fs.statSync(out16x9).size / 1048576).toFixed(2)} MB`);
}

main().catch(err => { console.error(err); process.exit(1); });
