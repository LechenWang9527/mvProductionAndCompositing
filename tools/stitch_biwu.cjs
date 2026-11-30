const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ffmpeg = 'E:/新建文件夹/实习/MV/ref_mv/node_modules/ffmpeg-static/ffmpeg.exe';
const inputDir = 'delivery_现代篇_制作中/01_分段素材';
const outputDir = 'delivery_现代篇_制作中/04_阶段成品';
const tempDir = path.join(outputDir, '_temp_trimmed');
const audioTrack = 'lyrics/PE_Annual_Party_新音轨.m4a';

if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

// 6 段：前 4 段原速，后 2 段 1.0728 倍慢放
const clips = [
  { file: 'biwu_01_75.1-85.7s_转岗报错掉发_新版.mp4', dur: 10.03, slow: false },
  { file: 'biwu_02_85.7-96.7s_GiveMeFive与PPT被训_新版.mp4', dur: 10.03, slow: false },
  { file: 'biwu_03_96.7-105.5s_VBB纸飞机与Code围城_新版.mp4', dur: 10.03, slow: false },
  { file: 'biwu_04_104.5-115.3s_隐忍无奈导报表与轮胎合格_新版.mp4', dur: 10.03, slow: false },
  { file: 'biwu_05A_115.3-126.5s_拍肩安慰走入厂区大道_新版.mp4', dur: 10.08, slow: true, slowFactor: 1.0675 },
  { file: 'biwu_05B_126.5-136.8s_厂区工人打招呼与门灯点亮_新版.mp4', dur: 10.03, slow: true, slowFactor: 1.0728 }
];

const SLOW_FACTOR = 1.0728;
const SLOW_TARGET = 10.76;   // 10.03 * 1.0728 ≈ 10.76, 10.08 * 1.0675 ≈ 10.76
const LEAD_IN = 0.50;        // 提前 0.5s 留出前奏呼吸感，防止硬切吃掉“我是必武”首字
const TOTAL = 61.64 + LEAD_IN;

function ffmpegInfo(file) {
  try {
    const out = execSync(`"${ffmpeg}" -hide_banner -i "${file}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    return out;
  } catch (err) {
    return (err.stdout || '') + (err.stderr || '');
  }
}

console.log('=== 第一步：逐段统一重编码 ===');
const trimmed = [];
clips.forEach((c, idx) => {
  const src = path.join(inputDir, c.file);
  if (!fs.existsSync(src)) {
    console.error('缺失素材:', path.resolve(src));
    process.exit(1);
  }
  const outName = `trim_${(idx + 1).toString().padStart(2, '0')}.mp4`;
  const outPath = path.join(tempDir, outName);

  let vfParts = ['scale=1280:720:flags=lanczos', 'setsar=1'];
  if (idx === 0) {
    vfParts.push(`tpad=start_duration=${LEAD_IN}:start_mode=clone`, 'fade=t=in:st=0:d=0.3');
  } else if (c.slow) {
    vfParts.push(`setpts=${c.slowFactor || SLOW_FACTOR}*PTS`);
  }
  const vfArg = `-vf "${vfParts.join(',')}"`;
  const t = idx === 0 ? +(c.dur + LEAD_IN).toFixed(2) : (c.slow ? SLOW_TARGET : c.dur);
  const cmd = `"${ffmpeg}" -y -i "${src}" ${vfArg} -t ${t} -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -r 24 -an "${outPath}"`;
  console.log(`[${idx + 1}/${clips.length}] ${outName} -> ${t}s${c.slow ? ' (慢放 7.28%)' : ''}`);
  execSync(cmd, { stdio: 'ignore' });
  trimmed.push(outPath);
});

console.log('\n=== 第二步：concat 无损拼接 ===');
const concatListPath = path.join(tempDir, 'concat_list.txt');
const listContent = trimmed.map(f => `file '${path.resolve(f).replace(/\\/g, '/')}'`).join('\n');
fs.writeFileSync(concatListPath, listContent, 'utf8');

const silentConcat = path.join(tempDir, 'silent_concat.mp4');
execSync(`"${ffmpeg}" -y -f concat -safe 0 -i "${concatListPath}" -c copy "${silentConcat}"`, { stdio: 'ignore' });

console.log('\n=== 第三步：截取新音轨 74.63s 起 62.14s 并混流 ===');
const finalOutput = path.join(outputDir, 'The_OGs_现代篇_必武全段_无损对齐版.mp4');
const audioStart = +(75.13 - LEAD_IN).toFixed(2);
const af = `afade=t=in:st=0:d=0.15,afade=t=out:st=${+(TOTAL - 0.5).toFixed(2)}:d=0.5`;
execSync(
  `"${ffmpeg}" -y -i "${silentConcat}" -ss ${audioStart} -t ${TOTAL} -i "${audioTrack}" ` +
  `-map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -af "${af}" "${finalOutput}"`,
  { stdio: 'ignore' }
);

console.log('\n=== 第四步：验收探测 ===');
const info = ffmpegInfo(finalOutput);
const dur = (info.match(/Duration: ([0-9:.]+)/) || [])[1] || 'unknown';
const sizeMB = (fs.statSync(finalOutput).size / (1024 * 1024)).toFixed(2);
const hasVideo = /Stream #0:\d+.*Video:/.test(info);
const hasAudio = /Stream #\d+:\d+.*Audio:/.test(info) || /Stream #0:\d+.*Audio:/.test(info);
console.log('时长:', dur, '| 大小:', sizeMB + ' MB', '| 视频流:', hasVideo, '| 音频流:', hasAudio);
console.log('输出:', path.resolve(finalOutput));

if (!hasVideo || !hasAudio) process.exit(1);
