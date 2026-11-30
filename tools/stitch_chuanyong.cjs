const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ffmpeg = 'E:/新建文件夹/实习/MV/ref_mv/node_modules/ffmpeg-static/ffmpeg.exe';
const inputDir = 'delivery_现代篇_制作中/01_分段素材';
const outputDir = 'delivery_现代篇_制作中/04_阶段成品';
const tempDir = path.join(outputDir, '_temp_chuanyong');
const audioTrack = 'lyrics/PE_Annual_Party_新音轨.m4a';

if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

// 213.18s ~ 220.48s (7.30s) + 220.48s ~ 227.73s (7.25s) = 14.55s
// 开头提前 0.30s 呼吸过门防止吃掉“我是传勇”首字 -> 总长 14.85s
const LEAD_IN = 0.30;
const clips = [
  { file: 'chuanyong_01_213.2-220.5s_闯岗数据解决轮胎难题_新版.mp4', dur: +(7.30 + LEAD_IN).toFixed(2), isFirst: true },
  { file: 'chuanyong_02_220.5-227.7s_数据分析小王子与登顶朝阳_新版.mp4', dur: 7.25, isFirst: false }
];
const TOTAL = +(7.30 + 7.25 + LEAD_IN).toFixed(2); // 14.85s
const AUDIO_START = +(213.18 - LEAD_IN).toFixed(2); // 212.88s

console.log('=== 第一步：裁切并统一编码 ===');
const trimmed = [];
clips.forEach((c, idx) => {
  const src = path.join(inputDir, c.file);
  const outPath = path.join(tempDir, `cy_trim_0${idx + 1}.mp4`);
  const vf = c.isFirst
    ? `-vf "scale=1280:720:flags=lanczos,setsar=1,tpad=start_duration=${LEAD_IN}:start_mode=clone,fade=t=in:st=0:d=0.2"`
    : `-vf "scale=1280:720:flags=lanczos,setsar=1"`;
  execSync(`"${ffmpeg}" -y -i "${src}" ${vf} -t ${c.dur} -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -r 24 -an "${outPath}"`, { stdio: 'ignore' });
  trimmed.push(outPath);
});

console.log('=== 第二步：无损拼接 ===');
const concatListPath = path.join(tempDir, 'concat_list.txt');
fs.writeFileSync(concatListPath, trimmed.map(f => `file '${path.resolve(f).replace(/\\/g, '/')}'`).join('\n'), 'utf8');
const silentConcat = path.join(tempDir, 'cy_silent.mp4');
execSync(`"${ffmpeg}" -y -f concat -safe 0 -i "${concatListPath}" -c copy "${silentConcat}"`, { stdio: 'ignore' });

console.log('=== 第三步：混流官方新音轨 (212.88s 起 14.85s) ===');
const finalOutput = path.join(outputDir, 'The_OGs_现代篇_传勇全段_无损对齐版.mp4');
const af = `afade=t=in:st=0:d=0.1,afade=t=out:st=${+(TOTAL - 0.35).toFixed(2)}:d=0.35`;
execSync(
  `"${ffmpeg}" -y -i "${silentConcat}" -ss ${AUDIO_START} -t ${TOTAL} -i "${audioTrack}" ` +
  `-map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -af "${af}" "${finalOutput}"`,
  { stdio: 'ignore' }
);

let info = '';
try {
  info = execSync(`"${ffmpeg}" -hide_banner -i "${finalOutput}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
} catch (err) {
  info = (err.stdout || '') + (err.stderr || '');
}
const dur = (info.match(/Duration: ([0-9:.]+)/) || [])[1] || 'unknown';
const sizeMB = (fs.statSync(finalOutput).size / (1024 * 1024)).toFixed(2);
console.log('合成完成！时长:', dur, '| 大小:', sizeMB + ' MB');
console.log('输出:', path.resolve(finalOutput));
