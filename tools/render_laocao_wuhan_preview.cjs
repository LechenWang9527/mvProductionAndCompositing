const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ffmpeg = 'E:/新建文件夹/实习/MV/ref_mv/node_modules/ffmpeg-static/ffmpeg.exe';
const timingData = JSON.parse(fs.readFileSync('lyrics/new_timing.json', 'utf8'));
const audioTrack = 'lyrics/PE_Annual_Party_新音轨.m4a';

const outDir = 'delivery_现代篇_制作中/05_4比1大屏样片';
const tempDir = path.join(outDir, '_temp_laocao_wuhan');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

// 老曹 (183.48~191.46) + 吴晗 (191.46~198.52)，开头 0.25s 过门 -> 183.23 ~ 198.52 = 15.29s
const LEAD_IN = 0.25;
const BASE_AUDIO_START = +(183.48 - LEAD_IN).toFixed(2); // 183.23s
const XFADE1 = 0.35; // 老曹 -> 吴晗教室 (跨代传承闪白过渡)
const XFADE2 = 0.45; // 吴晗教室 -> 吴晗硫化车间 (推镜+光影过渡)
const DUR_1 = 8.40;  // 老曹 8.04s 原始素材 + 前0.25/后0.20微延展
const DUR_2 = 3.84;  // 吴晗教室 (3.39s 主体 + 0.45s 推镜过渡)
const DUR_3 = 3.85;  // 吴晗硫化实干 (停在 3.85s 绿色高产微笑定格，避开 4.6s 眨眼)
const TOTAL = +(DUR_1 + DUR_2 + DUR_3 - XFADE1 - XFADE2).toFixed(2); // 15.29s

const clip1 = 'delivery_现代篇_制作中/01_分段素材/laocao_01_183.5-191.5s_教授打胶必属精品.mp4';
const clip2 = 'delivery_现代篇_制作中/01_分段素材/wuhan_01_191.5-194.7s_大陆班教室刻苦学习.mp4';
const clip3 = 'delivery_现代篇_制作中/01_分段素材/wuhan_02_194.7-198.5s_硫化机干活与四期爬坡.mp4';

console.log('=== 1. 准备 16:9 三段丝滑转场源视频 (老曹炼胶 -> 吴晗课堂 -> 吴晗硫化) ===');
const seg1 = path.join(tempDir, 'seg1_laocao.mp4');
const seg2 = path.join(tempDir, 'seg2_wuhan_cls.mp4');
const seg3 = path.join(tempDir, 'seg3_wuhan_wrk.mp4');

execSync(
  `"${ffmpeg}" -y -i "${clip1}" -vf "scale=1280:720:flags=lanczos,setsar=1,fps=24,tpad=start_duration=${LEAD_IN}:start_mode=clone:stop_duration=0.20:stop_mode=clone,fade=t=in:st=0:d=0.18" -t ${DUR_1} -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -an "${seg1}"`,
  { stdio: 'ignore' }
);

const zoomInCrop = `scale=2560:1440:flags=lanczos,crop=w='if(gt(t,3.39),iw/(1+0.15*pow((t-3.39)/0.45,2)),iw)':h='if(gt(t,3.39),ih/(1+0.15*pow((t-3.39)/0.45,2)),ih)':x='(iw-ow)/2':y='(ih-oh)/2',scale=1280:720:flags=lanczos,setsar=1,fps=24`;
execSync(
  `"${ffmpeg}" -y -i "${clip2}" -vf "${zoomInCrop}" -t ${DUR_2} -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -an "${seg2}"`,
  { stdio: 'ignore' }
);

const zoomOutCrop = `scale=2560:1440:flags=lanczos,crop=w='if(lt(t,0.45),iw/(1+0.14*pow(1-t/0.45,2)),iw)':h='if(lt(t,0.45),ih/(1+0.14*pow(1-t/0.45,2)),ih)':x='(iw-ow)/2':y='(ih-oh)/2',scale=1280:720:flags=lanczos,setsar=1,fps=24`;
execSync(
  `"${ffmpeg}" -y -i "${clip3}" -vf "${zoomOutCrop}" -t ${DUR_3} -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -an "${seg3}"`,
  { stdio: 'ignore' }
);

const src16x9 = path.join(tempDir, 'laocao_wuhan_16x9.mp4');
const offset1 = +(DUR_1 - XFADE1).toFixed(2); // 8.05s
const offset2 = +(offset1 + DUR_2 - XFADE2).toFixed(2); // 11.44s
const xfadeFilter = [
  `[0:v]settb=AVTB,fps=24[v0]`,
  `[1:v]settb=AVTB,fps=24[v1]`,
  `[2:v]settb=AVTB,fps=24[v2]`,
  `[v0][v1]xfade=transition=fadewhite:duration=${XFADE1}:offset=${offset1}[xf1]`,
  `[xf1][v2]xfade=transition=fadewhite:duration=${XFADE2}:offset=${offset2},fade=t=out:st=${+(TOTAL - 0.22).toFixed(2)}:d=0.22[vout]`
].join(';');

execSync(
  `"${ffmpeg}" -y -i "${seg1}" -i "${seg2}" -i "${seg3}" -filter_complex "${xfadeFilter}" -map "[vout]" -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -r 24 "${src16x9}"`,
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
  ass += `Dialogue: 1,0:00:00.00,${endAss},PixelDeco,,0,0,0,,{\\pos(${cx},220)\\fad(250,250)}▪ ▪ ▪  THE OGs · LYRICS  ▪ ▪ ▪\n`;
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

const assPath = path.join(tempDir, 'laocao_wuhan_lyrics.ass');
fs.writeFileSync(assPath, ass, 'utf8');

console.log('=== 3. 渲染 4608x1152 (4:1) 老曹+吴晗连播样片 ===');
const maskPath = path.join(outDir, '_temp', 'feather_mask.png');
if (!fs.existsSync(maskPath)) {
  execSync(
    `"${ffmpeg}" -y -f lavfi -i "color=white:s=2048x1152,format=gray,drawbox=x=0:y=0:w=56:h=1152:color=black:t=fill,drawbox=x=1992:y=0:w=56:h=1152:color=black:t=fill,gblur=sigma=28" -frames:v 1 "${maskPath}"`,
    { stdio: 'ignore' }
  );
}

const final4x1 = path.join(outDir, '老曹与吴晗_4比1大屏连播预览_4608x1152.mp4');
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
console.log('老曹+吴晗 4:1 连播样片渲染成功！分辨率:', res, '| 时长:', dur, '| 大小:', sizeMB + ' MB');
console.log('输出:', path.resolve(final4x1));
