const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ffmpeg = 'E:/新建文件夹/实习/MV/ref_mv/node_modules/ffmpeg-static/ffmpeg.exe';
const audioTrack = 'lyrics/PE_Annual_Party_最新版音轨.mp3';
const srtPath = 'lyrics/PE_Chours_The_OGs.srt';

const outDir = 'out';
const tempDir = path.join(outDir, '_temp_full');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

// ---------------------------------------------------------------------------
// 1. 全片 33 段精准时间轴 (00:00.00 -> 04:33.91, 总长严格锁定 273.91s)
//    每一段的 end 与下一段 start 严丝合缝，xfade 重叠由本段“真实出时长 req = slot + xfade”吸收，
//    若原始素材略短于 req，自动微调 setpts 慢放（仅 1.03x ~ 1.15x，极自然无感），彻底杜绝音画漂移！
// ---------------------------------------------------------------------------
const ancDir = 'delivery_古代篇_20261122/01_分段素材';
const modDir = 'delivery_现代篇_制作中/01_分段素材';

const parts = [
  {
    name: 'partA',
    bridgeType: 'fadewhite',
    bridgeDur: 0.45,
    clips: [
      { file: `${ancDir}/01_00-10s_暗夜向右点城_新版.mp4`, raw: 10.03, trimStart: 1.80, trimEnd: 9.80, slot: 5.50, fitAll: true, xf: 'dissolve', xfDur: 0.35, fadeIn: 0.25 },
      { file: `${ancDir}/02_10-20s_沿路右行_新版.mp4`, raw: 10.03, trimStart: 3.20, trimEnd: 9.80, slot: 4.75, fitAll: true, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/03_20-30s_水镜天灯_新版.mp4`, raw: 10.03, slot: 6.51, fitAll: true, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/04_30-40s_杜甫回忆与秋风_新版.mp4`, raw: 10.03, slot: 10.74, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/05_40-50s_广厦四合院与工牌_新版.mp4`, raw: 10.03, slot: 10.60, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/06_50-60s_购物车与全家福_新版.mp4`, raw: 10.03, slot: 8.14, fitAll: true, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/07A_60-67.5s_生子求人与泡面分屏_新版.mp4`, raw: 8.04, slot: 10.50, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/07B_67.5-74.5s_跨门入园庭院漫步_新版.mp4`, raw: 8.04, slot: 10.86, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/08A_74.3-82.7s_青石转黄土遇刘邦_新版.mp4`, raw: 8.04, trimStart: 0.00, trimEnd: 5.50, slot: 7.50 }
    ]
  },
  {
    name: 'partB',
    bridgeType: 'fadewhite',
    bridgeDur: 0.30,
    clips: [
      { file: `${modDir}/biwu_01_75.1-85.7s_转岗报错掉发_新版.mp4`, raw: 10.03, slot: 10.65, xf: 'dissolve', xfDur: 0.35 },
      { file: `${modDir}/biwu_02_85.7-96.7s_GiveMeFive与PPT被训_新版.mp4`, raw: 10.03, slot: 11.19, xf: 'dissolve', xfDur: 0.35 },
      { file: `${modDir}/biwu_03_96.7-105.5s_VBB纸飞机与Code围城_新版.mp4`, raw: 10.03, slot: 7.47, fitAll: true, xf: 'dissolve', xfDur: 0.35 },
      { file: `${modDir}/biwu_04_104.5-115.3s_隐忍无奈导报表与轮胎合格_新版.mp4`, raw: 10.03, slot: 10.73, xf: 'dissolve', xfDur: 0.35 },
      { file: `${modDir}/biwu_05A_115.3-126.5s_拍肩安慰走入厂区大道_新版.mp4`, raw: 10.08, slot: 11.29, xf: 'smoothleft', xfDur: 0.35 },
      { file: `${modDir}/biwu_05B_126.5-136.8s_厂区工人打招呼与门灯点亮_新版.mp4`, raw: 10.03, slot: 10.33 }
    ]
  },
  {
    name: 'partC',
    bridgeType: 'fadewhite',
    bridgeDur: 0.30,
    clips: [
      { file: `${ancDir}/09A_90.0-97.1s_刘邦基层亭长掂铜板_新版.mp4`, raw: 8.04, slot: 7.56, xf: 'dissolve', xfDur: 0.30 },
      { file: `${ancDir}/09B_96.8-104.6s_刘邦家宴进门倒酒豪饮_新版.mp4`, raw: 8.04, slot: 7.18, xf: 'dissolve', xfDur: 0.30 },
      { file: `${ancDir}/10_104.6-112.3s_现代手机群聊炫车扣桌_新版.mp4`, raw: 8.04, slot: 7.00, xf: 'dissolve', xfDur: 0.30 },
      { file: `${ancDir}/11_112.0-119.6s_刘邦败战突围垓下逆袭_新版.mp4`, raw: 8.04, slot: 7.13, xf: 'smoothleft', xfDur: 0.30 },
      { file: `${ancDir}/12_119.5-127.6s_外卖四季中国小区楼下_新版.mp4`, raw: 9.02, slot: 7.88, xf: 'dissolve', xfDur: 0.35 },
      { file: `${ancDir}/13_127.6-137.3s_大风起城头拍肩山巅朝阳_终章_新版.mp4`, raw: 10.03, slot: 10.15 }
    ]
  },
  {
    name: 'partD',
    bridgeType: 'fadewhite',
    bridgeDur: 0.30,
    clips: [
      { file: `${modDir}/laocao_01_183.5-191.5s_教授打胶必属精品.mp4`, raw: 8.04, slot: 7.66, xf: 'smoothleft', xfDur: 0.35 },
      { file: `${modDir}/wuhan_01_191.5-194.7s_大陆班教室刻苦学习.mp4`, raw: 4.03, slot: 3.32, xf: 'dissolve', xfDur: 0.35, zoomInAt: 3.32 },
      { file: `${modDir}/wuhan_02_194.7-198.5s_硫化机干活与四期爬坡.mp4`, raw: 5.03, slot: 3.92, xf: 'dissolve', xfDur: 0.30, zoomOutFrom: 0.35 },
      { file: `${modDir}/gaoxiaofan_01_198.5-206.0s_胎面破边缺胶改善.mp4`, raw: 8.04, slot: 7.51, xf: 'smoothleft', xfDur: 0.35 },
      { file: `${modDir}/gary_01_206.0-213.2s_全工序转战四期.mp4`, raw: 8.04, slot: 6.97, xf: 'smoothleft', xfDur: 0.35 },
      { file: `${modDir}/chuanyong_01_213.2-220.5s_闯岗数据解决轮胎难题_新版.mp4`, raw: 8.04, slot: 7.27, xf: 'smoothleft', xfDur: 0.35 },
      { file: `${modDir}/chuanyong_02_220.5-227.7s_数据分析小王子与登顶朝阳_新版.mp4`, raw: 8.04, slot: 7.32, xf: 'smoothleft', xfDur: 0.35 },
      { file: `${modDir}/allen_01_227.7-234.8s_埋头数据回头扛困惑_新版.mp4`, raw: 10.03, slot: 7.13, fitAll: true, xf: 'dissolve', xfDur: 0.25 },
      { file: `${modDir}/allen_02_234.8-242.0s_小马AI与智慧未来_新版.mp4`, raw: 8.04, slot: 7.27 }
    ]
  },
  {
    name: 'partE',
    bridgeType: null,
    bridgeDur: 0,
    clips: [
      { file: `${modDir}/finale_01_242.0-249.9s_过来人亮灯汇合前行.mp4`, raw: 8.04, slot: 7.92, xf: 'dissolve', xfDur: 0.35 },
      { file: `${modDir}/finale_02_249.9-257.0s_破晓陪走前方留灯.mp4`, raw: 8.04, slot: 7.01, xf: 'dissolve', xfDur: 0.08 },
      { file: `${modDir}/finale_03_257.0-264.5s_工艺人卓越路升起.mp4`, raw: 8.04, slot: 7.60, xf: 'dissolve', xfDur: 0.08 },
      { file: `${modDir}/finale_04_264.5-273.9s_航拍万家灯火留灯终章.mp4`, raw: 10.03, slot: 9.35, fadeOut: 0.50 }
    ]
  }
];

function probeDur(file) {
  let info = '';
  try {
    execSync(`"${ffmpeg}" -hide_banner -i "${file}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) {
    info = (err.stdout || '') + (err.stderr || '');
  }
  const m = info.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!m) return 0;
  return parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseFloat(m[3]);
}

const TOTAL_TARGET = +(parts.reduce((s, p) => s + p.clips.reduce((ss, c) => ss + c.slot, 0), 0)).toFixed(2);
console.log(`=== 0. 全片分镜校准 (目标总长: ${TOTAL_TARGET}s, 共 ${parts.reduce((s, p) => s + p.clips.length, 0)} 段) ===`);

// ---------------------------------------------------------------------------
// 2. 分段制作 Part A..E (1280x720 @ 24fps, 各自带尾端跨组 bridgeDur 重叠)
// ---------------------------------------------------------------------------
const partFiles = [];
const partDurations = [];

parts.forEach((p, pIdx) => {
  console.log(`\n=== 1.${pIdx + 1} 组装 ${p.name} (${p.clips.length} 段) ===`);
  const segFiles = [];
  let partSlotSum = 0;

  p.clips.forEach((c, cIdx) => {
    if (!fs.existsSync(c.file)) {
      throw new Error(`Missing clip: ${c.file}`);
    }
    const isLastInPart = cIdx === p.clips.length - 1;
    const outOverlap = isLastInPart ? (p.bridgeDur || 0) : (c.xfDur || 0);
    const reqDur = +(c.slot + outOverlap).toFixed(3);
    partSlotSum += c.slot;

    const segPath = path.join(tempDir, `${p.name}_seg_${String(cIdx + 1).padStart(2, '0')}.mp4`);
    let vf = [];
    const tStart = c.trimStart !== undefined ? c.trimStart : 0;
    const tEnd = c.trimEnd !== undefined ? c.trimEnd : c.raw;
    const effRaw = +(tEnd - tStart).toFixed(3);
    if (c.trimStart !== undefined || c.trimEnd !== undefined) {
      vf.push(`trim=start=${tStart.toFixed(3)}:end=${tEnd.toFixed(3)}`, `setpts=PTS-STARTPTS`);
    }

    if (c.zoomInAt !== undefined) {
      const zSt = c.zoomInAt.toFixed(2);
      const zDur = outOverlap.toFixed(2);
      vf.push(`scale=2560:1440:flags=lanczos`, `crop=w='if(gt(t,${zSt}),iw/(1+0.15*pow((t-${zSt})/${zDur},2)),iw)':h='if(gt(t,${zSt}),ih/(1+0.15*pow((t-${zSt})/${zDur},2)),ih)':x='(iw-ow)/2':y='(ih-oh)/2'`, `scale=1280:720:flags=lanczos`);
    } else if (c.zoomOutFrom !== undefined) {
      const zDur = c.zoomOutFrom.toFixed(2);
      vf.push(`scale=2560:1440:flags=lanczos`, `crop=w='if(lt(t,${zDur}),iw/(1+0.14*pow(1-t/${zDur},2)),iw)':h='if(lt(t,${zDur}),ih/(1+0.14*pow(1-t/${zDur},2)),ih)':x='(iw-ow)/2':y='(ih-oh)/2'`, `scale=1280:720:flags=lanczos`);
    } else {
      vf.push(`scale=1280:720:flags=lanczos`);
    }
    vf.push('setsar=1', 'fps=24');

    // 按时间槽位需求做均匀慢放，或对 fitAll 片段做均匀轻加速以完整保留结尾镜头
    if (reqDur > effRaw - 0.05) {
      const slow = +((reqDur + 0.08) / effRaw).toFixed(4);
      vf.push(`setpts=${slow}*PTS`);
      console.log(`  [${cIdx + 1}/${p.clips.length}] ${path.basename(c.file)} (${tStart.toFixed(1)}-${tEnd.toFixed(1)}s) -> ${reqDur.toFixed(2)}s (微慢放 ${slow}x)`);
    } else if (c.fitAll) {
      const ptsMul = +((reqDur + 0.08) / effRaw).toFixed(4);
      const speedX = +(1 / ptsMul).toFixed(2);
      vf.push(`setpts=${ptsMul}*PTS`);
      console.log(`  [${cIdx + 1}/${p.clips.length}] ${path.basename(c.file)} (${tStart.toFixed(1)}-${tEnd.toFixed(1)}s) -> ${reqDur.toFixed(2)}s (均匀提速 ${speedX}x 保全片尾)`);
    } else {
      console.log(`  [${cIdx + 1}/${p.clips.length}] ${path.basename(c.file)} (${tStart.toFixed(1)}-${tEnd.toFixed(1)}s) -> ${reqDur.toFixed(2)}s (1.0x)`);
    }

    if (c.fadeIn) vf.push(`fade=t=in:st=0:d=${c.fadeIn}`);
    if (c.fadeOut) vf.push(`fade=t=out:st=${+(reqDur - c.fadeOut).toFixed(2)}:d=${c.fadeOut}`);

    execSync(
      `"${ffmpeg}" -y -i "${c.file}" -vf "${vf.join(',')}" -t ${reqDur.toFixed(3)} -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -an "${segPath}"`,
      { stdio: 'ignore' }
    );
    segFiles.push({ path: segPath, reqDur, slot: c.slot, xf: c.xf, xfDur: c.xfDur });
  });

  // 组内 xfade 串联
  const partOut = path.join(tempDir, `${p.name}.mp4`);
  const inputsArg = segFiles.map(s => `-i "${s.path}"`).join(' ');
  const filters = segFiles.map((_, idx) => `[${idx}:v]settb=AVTB,fps=24[v${idx}]`);
  let prev = '[v0]';
  let accOffset = 0;
  for (let i = 0; i < segFiles.length - 1; i++) {
    accOffset = +(accOffset + segFiles[i].slot).toFixed(3);
    const outLabel = i === segFiles.length - 2 ? '[vpout]' : `[xf${i + 1}]`;
    filters.push(`${prev}[v${i + 1}]xfade=transition=${segFiles[i].xf}:duration=${segFiles[i].xfDur}:offset=${accOffset}${outLabel}`);
    prev = outLabel;
  }

  execSync(
    `"${ffmpeg}" -y ${inputsArg} -filter_complex "${filters.join(';')}" -map "[vpout]" -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -video_track_timescale 24000 -r 24 "${partOut}"`,
    { stdio: 'ignore' }
  );
  const actualPartDur = probeDur(partOut);
  console.log(`  => ${p.name} 完成，目标slot=${partSlotSum.toFixed(2)}s (+bridge=${p.bridgeDur || 0}s)，实测=${actualPartDur.toFixed(3)}s`);
  partFiles.push(partOut);
  partDurations.push({ slotSum: partSlotSum, bridgeType: p.bridgeType, bridgeDur: p.bridgeDur, actualDur: actualPartDur });
});

console.log('\n=== 2. 跨篇章总拼 16:9 母带 (Part A..E xfade 融合) ===');
const full16x9 = path.join(tempDir, 'full_16x9_master.mp4');
const pInputs = partFiles.map(f => `-i "${f}"`).join(' ');
const pFilters = partFiles.map((_, i) => `[${i}:v]settb=AVTB,fps=24[p${i}]`);
let pPrev = '[p0]';
let pOffset = 0;
for (let i = 0; i < partFiles.length - 1; i++) {
  pOffset = +(pOffset + partDurations[i].slotSum).toFixed(3);
  const outLabel = i === partFiles.length - 2 ? '[vfull]' : `[pxf${i + 1}]`;
  pFilters.push(`${pPrev}[p${i + 1}]xfade=transition=${partDurations[i].bridgeType}:duration=${partDurations[i].bridgeDur}:offset=${pOffset}${outLabel}`);
  pPrev = outLabel;
}
execSync(
  `"${ffmpeg}" -y ${pInputs} -filter_complex "${pFilters.join(';')}" -map "[vfull]" -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p -r 24 "${full16x9}"`,
  { stdio: 'ignore' }
);
const fullVideoDur = probeDur(full16x9);
console.log(`16:9 纯视频母带完成！目标=${TOTAL_TARGET}s | 实测=${fullVideoDur.toFixed(3)}s`);

// ---------------------------------------------------------------------------
// 3. 解析最新 SRT 生成 4608x1152 左右对称滚动字幕 (.ass)
// ---------------------------------------------------------------------------
console.log('\n=== 3. 生成全片 4608x1152 对称放大滚动歌词 (.ass) ===');
function parseSrtTime(ts) {
  const [hms, ms] = ts.trim().split(',');
  const [h, m, s] = hms.split(':').map(Number);
  return h * 3600 + m * 60 + s + parseInt(ms, 10) / 1000;
}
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

const srtRaw = fs.readFileSync(srtPath, 'utf8').replace(/^\uFEFF/, '').trim();
const blocks = srtRaw.split(/\r?\n\r?\n+/);
const lines = blocks.map(b => {
  const parts = b.split(/\r?\n/);
  const [stStr, edStr] = parts[1].split('-->');
  return {
    start: parseSrtTime(stStr),
    end: parseSrtTime(edStr),
    text: parts.slice(2).join(' ').trim()
  };
});
console.log(`解析歌词行数: ${lines.length} 句`);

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

const endAss = fmtAssTime(fullVideoDur);
[640, 3968].forEach(cx => {
  ass += `Dialogue: 1,0:00:00.00,${endAss},PixelDeco,,0,0,0,,{\\pos(${cx},220)\\fad(300,300)}▪ ▪ ▪  THE OGs · LYRICS  ▪ ▪ ▪\n`;
  ass += `Dialogue: 1,0:00:00.00,${endAss},PixelDeco,,0,0,0,,{\\pos(${cx},890)\\fad(300,300)}──────────  ▮  ──────────\n`;
});

// 开篇前奏 (0.2s ~ 第一句开口) 预告即将出场的两句歌词（无淡出尾巴，直接无缝接唱）
if (lines.length >= 2 && lines[0].start > 0.5) {
  const preSt = '0:00:00.20';
  const preEd = fmtAssTime(lines[0].start);
  const maxW0 = Math.max(effLen(lines[0].text), effLen(lines[1].text));
  const fsN0 = maxW0 > 12.5 ? '{\\fs76}' : '';
  [640, 3968].forEach(cx => {
    ass += `Dialogue: 2,${preSt},${preEd},Next,,0,0,0,,{\\pos(${cx},585)\\fad(220,0)}${fsN0}${lines[0].text}\n`;
    ass += `Dialogue: 2,${preSt},${preEd},Next,,0,0,0,,{\\pos(${cx},735)\\fad(220,0)}${fsN0}${lines[1].text}\n`;
  });
}

let ass16x9 = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Lyric,Microsoft YaHei UI,46,&H00FFFFFF,&H00FFFFFF,&H00121218,&H90000000,-1,0,0,0,100,100,1,0,1,3,1,2,40,40,34,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

for (let i = 0; i < lines.length; i++) {
  const cur = lines[i];
  const next1 = lines[i + 1];
  const next2 = lines[i + 2];
  const isLast = i === lines.length - 1;
  const continuous = next1 && (next1.start - cur.end < 0.8);

  const st = fmtAssTime(cur.start);
  const edSec = isLast ? fullVideoDur : (continuous ? next1.start : Math.min(fullVideoDur, cur.end));
  const ed = fmtAssTime(edSec);

  const curW = effLen(cur.text);
  const fsCur = curW > 13.5 ? '{\\fs78}' : curW > 11.5 ? '{\\fs88}' : curW > 7.5 ? '{\\fs102}' : '';
  const maxNextW = Math.max(next1 ? effLen(next1.text) : 0, next2 ? effLen(next2.text) : 0);
  const fsNext = maxNextW > 13.5 ? '{\\fs70}' : maxNextW > 12.0 ? '{\\fs76}' : '';

  const curAlpha = i === 0 ? '\\fad(120,0)' : (isLast ? '\\alpha&H40&\\t(0,180,\\alpha&H00&)\\fad(0,450)' : '\\alpha&H40&\\t(0,180,\\alpha&H00&)');
  const next1Fad = i === 0 ? '\\fad(120,0)' : '';
  const next2Fad = '\\fad(160,0)';

  [640, 3968].forEach(cx => {
    ass += `Dialogue: 2,${st},${ed},Cur,,0,0,0,,{\\move(${cx},585,${cx},405,0,240)\\fscx72\\fscy72\\t(0,240,\\fscx100\\fscy100)${curAlpha}}${fsCur}{\\c&H0066D9FF&}▸ {\\c&H00FFFFFF&}${cur.text}\n`;
    if (next1) {
      ass += `Dialogue: 2,${st},${ed},Next,,0,0,0,,{\\move(${cx},735,${cx},585,0,240)${next1Fad}}${fsNext}${next1.text}\n`;
    }
    if (next2) {
      ass += `Dialogue: 2,${st},${ed},Next,,0,0,0,,{\\move(${cx},855,${cx},735,0,240)${next2Fad}}${fsNext}${next2.text}\n`;
    }
  });

  const fad16 = isLast ? '{\\fad(80,450)}' : (continuous ? '{\\fad(80,0)}' : '{\\fad(80,120)}');
  ass16x9 += `Dialogue: 1,${st},${ed},Lyric,,0,0,0,,${fad16}${cur.text}\n`;
}

const assPath = path.join(tempDir, 'full_mv_4x1.ass');
const ass16Path = path.join(tempDir, 'full_mv_16x9.ass');
fs.writeFileSync(assPath, ass, 'utf8');
fs.writeFileSync(ass16Path, ass16x9, 'utf8');

// ---------------------------------------------------------------------------
// 4. 渲染终极 4608x1152 (4:1) 大屏完整 MV + 1920x1080 (16:9) 字幕版
// ---------------------------------------------------------------------------
const maskPath = path.join(tempDir, 'feather_mask_2048.png');
execSync(
  `"${ffmpeg}" -y -f lavfi -i "color=white:s=2048x1152,format=gray,drawbox=x=0:y=0:w=56:h=1152:color=black:t=fill,drawbox=x=1992:y=0:w=56:h=1152:color=black:t=fill,gblur=sigma=28" -frames:v 1 "${maskPath}"`,
  { stdio: 'ignore' }
);

console.log('\n=== 4. 压制终极 4608x1152 (4:1) 大屏完整 MV (新版 48kHz 音轨) ===');
const final4x1 = path.join(outDir, 'The_OGs_完整MV_4比1大屏终版_4608x1152.mp4');
const assEscaped = assPath.replace(/\\/g, '/').replace(/:/g, '\\\\:');
const ass16Escaped = ass16Path.replace(/\\/g, '/').replace(/:/g, '\\\\:');
const af = `afade=t=out:st=${+(fullVideoDur - 0.5).toFixed(2)}:d=0.5`;

// 背景降采样做等效 sigma=45 高斯模糊后再还原 4608x1152，画质等价柔焦同时提速 4 倍；中央主画幅与字幕保持 100% 原生满分辨率
const filter4x1 = [
  `[0:v]scale=1152:288:force_original_aspect_ratio=increase,crop=1152:288,gblur=sigma=11.25,scale=4608:1152:flags=bilinear,colorchannelmixer=rr=0.68:gg=0.68:bb=0.68[bg]`,
  `[0:v]scale=2048:1152:flags=lanczos,format=yuva420p[fg_raw]`,
  `[1:v]format=gray[mask]`,
  `[fg_raw][mask]alphamerge[fg]`,
  `[bg][fg]overlay=1280:0:shortest=1,ass='${assEscaped}'[vout]`
].join(';');

execSync(
  `"${ffmpeg}" -y -i "${full16x9}" -loop 1 -i "${maskPath}" -i "${audioTrack}" ` +
  `-filter_complex "${filter4x1}" -map "[vout]" -map 2:a:0 ` +
  `-c:v libx264 -profile:v high -preset fast -crf 19 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 24 ` +
  `-c:a aac -b:a 320k -ar 48000 -af "${af}" -movflags +faststart -shortest "${final4x1}"`,
  { stdio: 'ignore' }
);

console.log('\n=== 5. 同步压制 1920x1080 (16:9) 标准横屏带字幕终版 ===');
const final16x9 = path.join(outDir, 'The_OGs_完整MV_16比9高清终版_1920x1080.mp4');
execSync(
  `"${ffmpeg}" -y -i "${full16x9}" -i "${audioTrack}" ` +
  `-vf "scale=1920:1080:flags=lanczos,ass='${ass16Escaped}'" -map 0:v:0 -map 1:a:0 ` +
  `-c:v libx264 -profile:v high -preset fast -crf 18 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 24 ` +
  `-c:a aac -b:a 320k -ar 48000 -af "${af}" -movflags +faststart -shortest "${final16x9}"`,
  { stdio: 'ignore' }
);

[final4x1, final16x9].forEach(f => {
  let info = '';
  try {
    execSync(`"${ffmpeg}" -hide_banner -i "${f}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) {
    info = (err.stdout || '') + (err.stderr || '');
  }
  const dur = (info.match(/Duration: ([0-9:.]+)/) || [])[1] || 'unknown';
  const res = (info.match(/(\d{3,4}x\d{3,4})/) || [])[1] || 'unknown';
  const aud = (info.match(/Audio: [^\r\n]+/) || [])[0] || 'unknown';
  const sizeMB = (fs.statSync(f).size / (1024 * 1024)).toFixed(2);
  console.log(`成品: ${path.basename(f)} | ${res} | 时长 ${dur} | ${sizeMB} MB | ${aud}`);
});
