const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ffmpeg = 'E:/新建文件夹/实习/MV/ref_mv/node_modules/ffmpeg-static/ffmpeg.exe';
const timingData = JSON.parse(fs.readFileSync('lyrics/new_timing.json', 'utf8'));
const audioTrack = 'lyrics/PE_Annual_Party_新音轨.m4a';

const outDir = 'delivery_现代篇_制作中/05_4比1大屏样片';
const tempDir = path.join(outDir, '_temp');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

// 样片素材：传勇 (213.18~227.73, 14.55s) + 老大 Allen Ma (227.73~241.97, 14.24s)
// 开头提前 0.30s 呼吸过门 -> 音频从 212.88s 起，总长严格对齐 29.09s
// 使用 xfade 转场，每段提前多裁 overlap 时长确保音画零漂移
const LEAD_IN = 0.30;
const BASE_AUDIO_START = +(213.18 - LEAD_IN).toFixed(2); // 212.88s
const clips = [
  { file: 'delivery_现代篇_制作中/01_分段素材/chuanyong_01_213.2-220.5s_闯岗数据解决轮胎难题_新版.mp4', dur: 7.95, isFirst: true },
  { file: 'delivery_现代篇_制作中/01_分段素材/chuanyong_02_220.5-227.7s_数据分析小王子与登顶朝阳_新版.mp4', dur: 7.80, isFirst: false },
  { file: 'delivery_现代篇_制作中/01_分段素材/allen_01_227.7-234.8s_埋头数据回头扛困惑_新版.mp4', dur: 7.33, isFirst: false },
  { file: 'delivery_现代篇_制作中/01_分段素材/allen_02_234.8-242.0s_小马AI与智慧未来_新版.mp4', dur: 7.16, isFirst: false }
];
const TOTAL = +(7.95 + 7.80 + 7.33 + 7.16 - 0.35 - 0.55 - 0.25).toFixed(2); // 29.09s

console.log('=== 1. 准备 16:9 丝滑转场源视频 (smoothleft + fadewhite + dissolve) ===');
const trimmed = [];
clips.forEach((c, idx) => {
  const outPath = path.join(tempDir, `seg_${idx + 1}.mp4`);
  const vf = c.isFirst
    ? `-vf "scale=1280:720:flags=lanczos,setsar=1,fps=24,tpad=start_duration=${LEAD_IN}:start_mode=clone,fade=t=in:st=0:d=0.2"`
    : `-vf "scale=1280:720:flags=lanczos,setsar=1,fps=24"`;
  execSync(`"${ffmpeg}" -y -i "${c.file}" ${vf} -t ${c.dur} -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -an "${outPath}"`, { stdio: 'ignore' });
  trimmed.push(outPath);
});

const src16x9 = path.join(tempDir, 'source_16x9.mp4');
const xfadeFilter = [
  `[0:v]settb=AVTB,fps=24[v0]`,
  `[1:v]settb=AVTB,fps=24[v1]`,
  `[2:v]settb=AVTB,fps=24[v2]`,
  `[3:v]settb=AVTB,fps=24[v3]`,
  `[v0][v1]xfade=transition=smoothleft:duration=0.35:offset=7.60[xf1]`,
  `[xf1][v2]xfade=transition=fadewhite:duration=0.55:offset=14.85[xf2]`,
  `[xf2][v3]xfade=transition=dissolve:duration=0.25:offset=21.93,fade=t=out:st=${+(TOTAL - 0.25).toFixed(2)}:d=0.25[vout]`
].join(';');
execSync(
  `"${ffmpeg}" -y -i "${trimmed[0]}" -i "${trimmed[1]}" -i "${trimmed[2]}" -i "${trimmed[3]}" ` +
  `-filter_complex "${xfadeFilter}" -map "[vout]" -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -r 24 "${src16x9}"`,
  { stdio: 'ignore' }
);

console.log('=== 2. 生成 4608x1152 对称3行滚动歌词 (.ass) ===');
function fmtAssTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = (s % 60).toFixed(2).padStart(5, '0');
  return `${h}:${String(m).padStart(2, '0')}:${rem}`;
}

// 截取与本样片时间段相交的歌词（按相对时间偏移）
const sliceLines = timingData.lines.filter(l => l.end > BASE_AUDIO_START && l.start < BASE_AUDIO_START + TOTAL);

let ass = `[Script Info]
ScriptType: v4.00+
PlayResX: 4608
PlayResY: 1152
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cur,Microsoft YaHei,132,&H00FFFFFF,&H00FFFFFF,&H38000000,&H80000000,-1,0,0,0,100,100,1,0,1,5,2,5,20,20,20,1
Style: Next,Microsoft YaHei,84,&H28F0F0F0,&H28F0F0F0,&H48000000,&H60000000,0,0,0,0,100,100,1,0,1,3,1,5,20,20,20,1
Style: PixelDeco,Consolas,34,&H2840C8FF,&H2840C8FF,&H50000000,&H00000000,-1,0,0,0,100,100,4,0,1,2,0,5,20,20,20,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

// 计算等效字宽（中文=1，英文/空格≈0.58），避免英文混排被误判过窄
function effLen(str) {
  let n = 0;
  for (const ch of str) n += ch.charCodeAt(0) < 128 ? 0.58 : 1.0;
  return n;
}

// 常驻像素风微光装饰线（左右两边对称点缀，外扩避让超大歌词）
const endAss = fmtAssTime(TOTAL);
[640, 3968].forEach(cx => {
  ass += `Dialogue: 1,0:00:00.00,${endAss},PixelDeco,,0,0,0,,{\\pos(${cx},220)\\fad(300,300)}▪ ▪ ▪  THE OGs · LYRICS  ▪ ▪ ▪\n`;
  ass += `Dialogue: 1,0:00:00.00,${endAss},PixelDeco,,0,0,0,,{\\pos(${cx},890)\\fad(300,300)}──────────  ▮  ──────────\n`;
});

// 逐句生成：当前句超大高亮 + 下面两行大小完全统一 + 丝滑上滚动效
for (let i = 0; i < sliceLines.length; i++) {
  const cur = sliceLines[i];
  const globalIdx = timingData.lines.findIndex(x => x.idx === cur.idx);
  const next1 = timingData.lines[globalIdx + 1];
  const next2 = timingData.lines[globalIdx + 2];

  const st = fmtAssTime(Math.max(0, cur.start - BASE_AUDIO_START));
  const ed = fmtAssTime(Math.min(TOTAL, cur.end - BASE_AUDIO_START));

  const curW = effLen(cur.text);
  const fsCur = curW > 11.5 ? '{\\fs88}' : curW > 7.5 ? '{\\fs102}' : '';

  // 下方两行采用完全一致的字号（取两行最大宽度统一基准，绝不一大一小）
  const maxNextW = Math.max(next1 ? effLen(next1.text) : 0, next2 ? effLen(next2.text) : 0);
  const fsNext = maxNextW > 12.5 ? '{\\fs76}' : '';

  [640, 3968].forEach(cx => {
    ass += `Dialogue: 2,${st},${ed},Cur,,0,0,0,,{\\move(${cx},585,${cx},405,0,280)\\fscx72\\fscy72\\t(0,280,\\fscx100\\fscy100)\\fad(160,70)}${fsCur}{\\c&H0066D9FF&}▸ {\\c&H00FFFFFF&}${cur.text}\n`;
    if (next1) {
      ass += `Dialogue: 2,${st},${ed},Next,,0,0,0,,{\\move(${cx},735,${cx},585,0,280)\\fad(160,70)}${fsNext}${next1.text}\n`;
    }
    if (next2) {
      ass += `Dialogue: 2,${st},${ed},Next,,0,0,0,,{\\move(${cx},855,${cx},735,0,280)\\fad(200,70)}${fsNext}${next2.text}\n`;
    }
  });
}

const assPath = path.join(tempDir, 'lyrics_4x1.ass');
fs.writeFileSync(assPath, ass, 'utf8');

console.log('=== 3. 生成 2048x1152 左右边界柔光羽化遮罩 ===');
const maskPath = path.join(tempDir, 'feather_mask.png');
execSync(
  `"${ffmpeg}" -y -f lavfi -i "color=white:s=2048x1152,format=gray,drawbox=x=0:y=0:w=56:h=1152:color=black:t=fill,drawbox=x=1992:y=0:w=56:h=1152:color=black:t=fill,gblur=sigma=28" -frames:v 1 "${maskPath}"`,
  { stdio: 'ignore' }
);

console.log('=== 4. 渲染 4608x1152 (4:1) 大屏样片 + 音轨 ===');
const final4x1 = path.join(outDir, 'The_OGs_4比1大屏样片_传勇与老大_4608x1152.mp4');
const assEscaped = assPath.replace(/\\/g, '/').replace(/:/g, '\\\\:');
const af = `afade=t=in:st=0:d=0.1,afade=t=out:st=${+(TOTAL - 0.35).toFixed(2)}:d=0.35`;

const filterComplex = [
  // 背景：放大覆盖 4608x1152，强高斯模糊 + 压暗至 68% 衬托大号滚动字幕
  `[0:v]scale=4608:1152:force_original_aspect_ratio=increase,crop=4608:1152,gblur=sigma=45,colorchannelmixer=rr=0.68:gg=0.68:bb=0.68[bg]`,
  // 中央主画幅：放大至 2048x1152 并绑定左右柔光羽化 alpha 遮罩
  `[0:v]scale=2048:1152:flags=lanczos,format=yuva420p[fg_raw]`,
  `[1:v]format=gray[mask]`,
  `[fg_raw][mask]alphamerge[fg]`,
  // 叠放到正中央 (x=1280) 并烧录左右对称 ASS 歌词
  `[bg][fg]overlay=1280:0:shortest=1,ass='${assEscaped}'[vout]`
].join(';');

execSync(
  `"${ffmpeg}" -y -i "${src16x9}" -loop 1 -i "${maskPath}" -ss ${BASE_AUDIO_START} -t ${TOTAL} -i "${audioTrack}" ` +
  `-filter_complex "${filterComplex}" -map "[vout]" -map 2:a:0 ` +
  `-c:v libx264 -profile:v high -preset fast -crf 19 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 24 ` +
  `-c:a aac -b:a 320k -ar 48000 -af "${af}" -movflags +faststart -shortest "${final4x1}"`,
  { stdio: 'ignore' }
);

let info = '';
try {
  info = execSync(`"${ffmpeg}" -hide_banner -i "${final4x1}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
} catch (err) {
  info = (err.stdout || '') + (err.stderr || '');
}
const dur = (info.match(/Duration: ([0-9:.]+)/) || [])[1] || 'unknown';
const res = (info.match(/(\d{4}x\d{4})/) || [])[1] || 'unknown';
const sizeMB = (fs.statSync(final4x1).size / (1024 * 1024)).toFixed(2);
console.log('4:1 大屏样片渲染成功！分辨率:', res, '| 时长:', dur, '| 大小:', sizeMB + ' MB');
console.log('输出:', path.resolve(final4x1));
