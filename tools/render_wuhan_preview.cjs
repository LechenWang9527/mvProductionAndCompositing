const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ffmpeg = 'E:/新建文件夹/实习/MV/ref_mv/node_modules/ffmpeg-static/ffmpeg.exe';
const timingData = JSON.parse(fs.readFileSync('lyrics/new_timing.json', 'utf8'));
const audioTrack = 'lyrics/PE_Annual_Party_新音轨.m4a';

const outDir = 'delivery_现代篇_制作中/05_4比1大屏样片';
const tempDir = path.join(outDir, '_temp_wuhan');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

// 吴晗片段：191.46 ~ 198.52 (7.06s) + 0.20s 入场过门 = 7.26s
const LEAD_IN = 0.20;
const BASE_AUDIO_START = +(191.46 - LEAD_IN).toFixed(2); // 191.26s
const XFADE_DUR = 0.45;
const DUR_1 = 3.60; // 教室刻苦段 (前 3.15s 主体 + 0.45s 过渡)
const DUR_2 = 4.11; // 硫化实干+四期提产段 (避开末尾 4.6s 眨眼，落在 4.11s 绿色飙升微笑帧)
const TOTAL = +(DUR_1 + DUR_2 - XFADE_DUR).toFixed(2); // 7.26s

const clip1 = 'delivery_现代篇_制作中/01_分段素材/wuhan_01_191.5-194.7s_大陆班教室刻苦学习.mp4';
const clip2 = 'delivery_现代篇_制作中/01_分段素材/wuhan_02_194.7-198.5s_硫化机干活与四期爬坡.mp4';

console.log('=== 1. 裁剪并丝滑合并 16:9 源视频 (推镜光影穿梭转场：告别重影) ===');
const seg1 = path.join(tempDir, 'wuhan_seg1.mp4');
const seg2 = path.join(tempDir, 'wuhan_seg2.mp4');
// 段1末尾 0.45s 平滑往前推进放大 (1.0x -> 1.15x)，把视觉焦点推向笔记本与人物中心
const zoomInCrop = `scale=2560:1440:flags=lanczos,crop=w='if(gt(t,3.15),iw/(1+0.15*pow((t-3.15)/0.45,2)),iw)':h='if(gt(t,3.15),ih/(1+0.15*pow((t-3.15)/0.45,2)),ih)':x='(iw-ow)/2':y='(ih-oh)/2',scale=1280:720:flags=lanczos,setsar=1,fps=24`;
// 段2开头 0.45s 从 1.14x 平滑回稳到 1.0x，承接推镜动势落地到硫化机前干活
const zoomOutCrop = `scale=2560:1440:flags=lanczos,crop=w='if(lt(t,0.45),iw/(1+0.14*pow(1-t/0.45,2)),iw)':h='if(lt(t,0.45),ih/(1+0.14*pow(1-t/0.45,2)),ih)':x='(iw-ow)/2':y='(ih-oh)/2',scale=1280:720:flags=lanczos,setsar=1,fps=24`;

execSync(
  `"${ffmpeg}" -y -i "${clip1}" -vf "tpad=start_duration=${LEAD_IN}:start_mode=clone,${zoomInCrop},fade=t=in:st=0:d=0.18" -t ${DUR_1} -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -an "${seg1}"`,
  { stdio: 'ignore' }
);
execSync(
  `"${ffmpeg}" -y -i "${clip2}" -vf "${zoomOutCrop}" -t ${DUR_2} -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -an "${seg2}"`,
  { stdio: 'ignore' }
);

const src16x9 = path.join(tempDir, 'wuhan_16x9_merged.mp4');
const offset1 = +(DUR_1 - XFADE_DUR).toFixed(2); // 3.15s
// 用 fadewhite 在最高光瞬切隔开不同站位，彻底消除双头重影；同时保留推拉镜头连续动势
const xfadeFilter = [
  `[0:v]settb=AVTB,fps=24[v0]`,
  `[1:v]settb=AVTB,fps=24[v1]`,
  `[v0][v1]xfade=transition=fadewhite:duration=${XFADE_DUR}:offset=${offset1},fade=t=out:st=${+(TOTAL - 0.20).toFixed(2)}:d=0.20[vout]`
].join(';');
execSync(
  `"${ffmpeg}" -y -i "${seg1}" -i "${seg2}" -filter_complex "${xfadeFilter}" -map "[vout]" -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -r 24 "${src16x9}"`,
  { stdio: 'ignore' }
);

console.log('=== 2. 生成 4608x1152 大号对称滚动歌词 (.ass) ===');
function fmtAssTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = (s % 60).toFixed(2).padStart(5, '0');
  return `${h}:${String(m).padStart(2, '0')}:${rem}`;
}

function effLen(str) {
  let n = 0;
  for (const ch of str) n += ch.charCodeAt(0) < 128 ? 0.58 : 1.0;
  return n;
}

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

const endAss = fmtAssTime(TOTAL);
[640, 3968].forEach(cx => {
  ass += `Dialogue: 1,0:00:00.00,${endAss},PixelDeco,,0,0,0,,{\\pos(${cx},220)\\fad(250,250)}▪ ▪ ▪  WU HAN · PHASE IV  ▪ ▪ ▪\n`;
  ass += `Dialogue: 1,0:00:00.00,${endAss},PixelDeco,,0,0,0,,{\\pos(${cx},890)\\fad(250,250)}──────────  ▮  ──────────\n`;
});

for (let i = 0; i < sliceLines.length; i++) {
  const cur = sliceLines[i];
  const globalIdx = timingData.lines.findIndex(x => x.idx === cur.idx);
  const next1 = timingData.lines[globalIdx + 1];
  const next2 = timingData.lines[globalIdx + 2];

  const st = fmtAssTime(Math.max(0, cur.start - BASE_AUDIO_START));
  const ed = fmtAssTime(Math.min(TOTAL, cur.end - BASE_AUDIO_START));

  const curW = effLen(cur.text);
  const fsCur = curW > 11.5 ? '{\\fs88}' : curW > 7.5 ? '{\\fs102}' : '';
  const maxNextW = Math.max(next1 ? effLen(next1.text) : 0, next2 ? effLen(next2.text) : 0);
  const fsNext = maxNextW > 12.5 ? '{\\fs76}' : '';

  [640, 3968].forEach(cx => {
    ass += `Dialogue: 2,${st},${ed},Cur,,0,0,0,,{\\move(${cx},585,${cx},405,0,260)\\fscx72\\fscy72\\t(0,260,\\fscx100\\fscy100)\\fad(140,70)}${fsCur}{\\c&H0066D9FF&}▸ {\\c&H00FFFFFF&}${cur.text}\n`;
    if (next1) {
      ass += `Dialogue: 2,${st},${ed},Next,,0,0,0,,{\\move(${cx},735,${cx},585,0,260)\\fad(140,70)}${fsNext}${next1.text}\n`;
    }
    if (next2) {
      ass += `Dialogue: 2,${st},${ed},Next,,0,0,0,,{\\move(${cx},855,${cx},735,0,260)\\fad(180,70)}${fsNext}${next2.text}\n`;
    }
  });
}

const assPath = path.join(tempDir, 'wuhan_lyrics.ass');
fs.writeFileSync(assPath, ass, 'utf8');

console.log('=== 3. 渲染 4608x1152 (4:1) 大屏合并预览 + 音轨 ===');
const maskPath = path.join(outDir, '_temp', 'feather_mask.png');
if (!fs.existsSync(maskPath)) {
  execSync(
    `"${ffmpeg}" -y -f lavfi -i "color=white:s=2048x1152,format=gray,drawbox=x=0:y=0:w=56:h=1152:color=black:t=fill,drawbox=x=1992:y=0:w=56:h=1152:color=black:t=fill,gblur=sigma=28" -frames:v 1 "${maskPath}"`,
    { stdio: 'ignore' }
  );
}

const final4x1 = path.join(outDir, '吴晗_4比1大屏合并预览_4608x1152.mp4');
const assEscaped = assPath.replace(/\\/g, '/').replace(/:/g, '\\\\:');
const af = `afade=t=in:st=0:d=0.1,afade=t=out:st=${+(TOTAL - 0.25).toFixed(2)}:d=0.25`;

const filterComplex = [
  `[0:v]scale=4608:1152:force_original_aspect_ratio=increase,crop=4608:1152,gblur=sigma=45,colorchannelmixer=rr=0.68:gg=0.68:bb=0.68[bg]`,
  `[0:v]scale=2048:1152:flags=lanczos,format=yuva420p[fg_raw]`,
  `[1:v]format=gray[mask]`,
  `[fg_raw][mask]alphamerge[fg]`,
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
console.log('吴晗 4:1 预览渲染成功！分辨率:', res, '| 时长:', dur, '| 大小:', sizeMB + ' MB');
console.log('输出:', path.resolve(final4x1));
