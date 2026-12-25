import * as THREE from 'three';

function finalizeTexture(canvas, maxAnisotropy, { repeatX = 1, repeatY = 1, wrap = THREE.RepeatWrapping, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  if (maxAnisotropy) tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createTerrazzoTexture(maxAnisotropy, { base = '#d8d4ca', grid = '#b8b2a6', cool = false, repeatX = 6, repeatY = 7 } = {}) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const rng = seededRand(cool ? 202602 : 202601);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Subtle tile-to-tile tonal variation (2x2 tiles)
  const tiles = 2;
  const tSize = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = Math.floor((rng() - 0.5) * 10);
      ctx.fillStyle = shade >= 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(30,35,45,${-shade / 255})`;
      ctx.fillRect(tx * tSize, ty * tSize, tSize, tSize);
    }
  }

  // Terrazzo stone chips
  const chipColors = cool
    ? ['#9aa3ad', '#b8c0c8', '#7d858e', '#e3e7ec', '#c9c3b8', '#68707a']
    : ['#a9a295', '#8c867b', '#c6bfb0', '#efeae0', '#7e7568', '#b7a995'];
  for (let i = 0; i < 1900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 3.4;
    ctx.fillStyle = chipColors[Math.floor(rng() * chipColors.length)];
    ctx.globalAlpha = 0.25 + rng() * 0.45;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rng() * 0.55), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine grout lines
  ctx.strokeStyle = grid;
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    const p = i * tSize;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
  }

  // Faint scuff sheen
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 8 + rng() * 14;
    ctx.beginPath();
    const x = rng() * size, y = rng() * size;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 90, y + (rng() - 0.5) * 20);
    ctx.stroke();
  }

  return finalizeTexture(c, maxAnisotropy, { repeatX, repeatY });
}

export function createWallDadoTexture(maxAnisotropy, {
  upper = '#f2ede2',
  dado = '#cbe0d4',
  stripe = '#5b8a72',
  baseboard = '#7a6f63',
  dadoRatio = 0.33,
  repeatX = 2
} = {}) {
  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const rng = seededRand(8801);

  ctx.fillStyle = upper;
  ctx.fillRect(0, 0, w, h);

  // Plaster mottling on upper wall
  for (let i = 0; i < 900; i++) {
    const x = rng() * w, y = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(90,82,70,0.035)';
    ctx.fillRect(x, y, 4 + rng() * 14, 3 + rng() * 10);
  }

  const dadoY = Math.round(h * (1 - dadoRatio));
  ctx.fillStyle = dado;
  ctx.fillRect(0, dadoY, w, h - dadoY);

  // Slight semi-gloss oil-paint sheen gradient near top of dado
  const dg = ctx.createLinearGradient(0, dadoY, 0, h);
  dg.addColorStop(0, 'rgba(255,255,255,0.16)');
  dg.addColorStop(0.5, 'rgba(255,255,255,0)');
  dg.addColorStop(1, 'rgba(30,45,38,0.10)');
  ctx.fillStyle = dg;
  ctx.fillRect(0, dadoY, w, h - dadoY);

  // Subtle vertical scuff marks on lower dado
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(40,50,45,0.03)';
    ctx.fillRect(rng() * w, dadoY + 30 + rng() * (h - dadoY - 40), 2 + rng() * 8, 6 + rng() * 24);
  }

  // Trim stripe between plaster & dado
  ctx.fillStyle = stripe;
  ctx.fillRect(0, dadoY - 4, w, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, dadoY + 6, w, 3);

  // Baseboard
  ctx.fillStyle = baseboard;
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, h - 20, w, 2);

  return finalizeTexture(c, maxAnisotropy, { repeatX, repeatY: 1, wrap: THREE.RepeatWrapping });
}

export function createWoodTexture(maxAnisotropy, { base = '#d8bc90', grain = '#b59465', dark = false, repeatX = 1, repeatY = 1 } = {}) {
  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const rng = seededRand(dark ? 4412 : 4411);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 160; i++) {
    const y = rng() * h;
    ctx.strokeStyle = grain;
    ctx.globalAlpha = 0.08 + rng() * 0.16;
    ctx.lineWidth = 1 + rng() * 3.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave = (rng() - 0.5) * 14;
    ctx.bezierCurveTo(w * 0.33, y + wave, w * 0.66, y - wave, w, y + (rng() - 0.5) * 6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(c, maxAnisotropy, { repeatX, repeatY });
}

export function createFacadeTexture(maxAnisotropy) {
  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  // Warm cream/pale-terracotta Chinese county high school building exterior
  ctx.fillStyle = '#e5dccb';
  ctx.fillRect(0, 0, w, h);

  // Horizontal concrete floor bands
  const floors = 4;
  const fh = h / floors;
  for (let f = 0; f < floors; f++) {
    const y = f * fh;
    ctx.fillStyle = '#d4c8b2';
    ctx.fillRect(0, y, w, 12);
    ctx.fillStyle = '#c45e47';
    ctx.fillRect(0, y + 12, w, 6);

    // 4 classroom windows per floor band
    const cols = 4;
    const cw = w / cols;
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 14;
      const wy = y + 28;
      const ww = cw - 28;
      const wh = fh - 48;
      ctx.fillStyle = '#5f748c';
      ctx.fillRect(wx, wy, ww, wh);
      const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      wg.addColorStop(0, 'rgba(186,220,255,0.45)');
      wg.addColorStop(0.45, 'rgba(125,160,196,0.22)');
      wg.addColorStop(1, 'rgba(35,52,74,0.42)');
      ctx.fillStyle = wg;
      ctx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
      // Aluminum mullions
      ctx.fillStyle = '#dce2e8';
      ctx.fillRect(wx, wy, ww, 3);
      ctx.fillRect(wx, wy + wh - 3, ww, 3);
      ctx.fillRect(wx, wy, 3, wh);
      ctx.fillRect(wx + ww - 3, wy, 3, wh);
      ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      ctx.fillRect(wx, wy + wh * 0.62, ww, 2.5);
    }
  }
  return finalizeTexture(c, maxAnisotropy, { repeatX: 3, repeatY: 1 });
}

const BOARD_NOTES = {
  xue: {
    title: '生物 · 细胞的基本结构',
    lines: ['1. 细胞膜 — 系统的边界（磷脂双分子层）', '2. 细胞质 — 细胞器与细胞质基质', '3. 细胞核 — 遗传信息库（染色质/核仁）', '★ 重点：原核与真核细胞对比'],
    hw: '必修一 P45 课后题 1-4',
    diagram: 'cell'
  },
  zhao: {
    title: '化学 · 氧化还原反应',
    lines: ['升失氧，降得还（记忆口诀）', 'Fe + CuSO₄ = FeSO₄ + Cu', '2e⁻ 转移方向：还原剂 → 氧化剂', '★ 配平步骤：标价态 → 找变化 → 配守恒'],
    hw: '导学案 P32 第 5-10 题',
    diagram: 'chem'
  },
  wu: {
    title: '语文 · 文言文实词精讲',
    lines: ['「师者，所以传道受业解惑也。」', '古今异义：学者 / 众人 / 从而', '通假字：受 — 授；不 — 否', '★ 早读必背：《赤壁赋》前两段'],
    hw: '背诵全文 + 默写纠错本',
    diagram: 'poem'
  },
  fan: {
    title: '数学 · 二次函数与单调性',
    lines: ['f(x) = ax² + bx + c  (a ≠ 0)', '对称轴：x = -b / (2a)', '判别式 Δ = b² - 4ac > 0', '★ 别慌，这题上节课刚讲过！'],
    hw: '小蓝本 P18-19 压轴选做',
    diagram: 'math'
  },
  liu: {
    title: 'English · Unit 4 Vocabulary',
    lines: ['• persevere (v.) 坚持不懈', '• ambition (n.) 雄心，抱负', '• take sth. for granted 视作理所当然', '★ Dictation tomorrow morning!'],
    hw: '熟读课文 P42 + 单词两遍',
    diagram: 'eng'
  }
};

export function drawBlackboardCanvas(canvas, teacherKey = 'xue', timeStr = '08:15') {
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext('2d');
  const rng = seededRand(9907);

  // Deep authentic matte green blackboard
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1e4637');
  bg.addColorStop(0.5, '#193d30');
  bg.addColorStop(1, '#163529');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Chalk dust eraser smudges
  for (let i = 0; i < 42; i++) {
    const x = rng() * w, y = rng() * h;
    const rx = 40 + rng() * 140, ry = 18 + rng() * 55;
    const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
    g.addColorStop(0, 'rgba(235,244,238,0.065)');
    g.addColorStop(1, 'rgba(235,244,238,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle vertical seam lines framing where the central Seewo board sits
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, 0); ctx.lineTo(w * 0.34, h);
  ctx.moveTo(w * 0.66, 0); ctx.lineTo(w * 0.66, h);
  ctx.stroke();

  const note = BOARD_NOTES[teacherKey] || BOARD_NOTES.xue;

  // Left wing: subject chalk notes
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,243,190,0.92)';
  ctx.font = '700 42px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(note.title, 44, 46);

  ctx.strokeStyle = 'rgba(255,243,190,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, 102); ctx.lineTo(620, 102);
  ctx.stroke();

  ctx.font = '500 28px "Microsoft YaHei","PingFang SC",sans-serif';
  note.lines.forEach((line, i) => {
    ctx.fillStyle = i === note.lines.length - 1 ? 'rgba(254,215,170,0.92)' : 'rgba(234,244,236,0.88)';
    ctx.fillText(line, 44, 132 + i * 62);
  });

  // Simple chalk diagram at bottom-left
  ctx.save();
  ctx.strokeStyle = 'rgba(220,242,226,0.72)';
  ctx.lineWidth = 3;
  if (note.diagram === 'cell') {
    ctx.beginPath(); ctx.ellipse(210, 492, 120, 68, -0.05, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(210, 492, 106, 56, -0.05, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(195, 488, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(254,226,138,0.8)';
    ctx.beginPath(); ctx.ellipse(270, 505, 22, 11, 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '500 21px "Microsoft YaHei",sans-serif';
    ctx.fillStyle = 'rgba(234,244,236,0.82)';
    ctx.fillText('细胞核', 352, 466);
    ctx.fillText('线粒体', 352, 504);
  } else if (note.diagram === 'math') {
    ctx.beginPath(); ctx.moveTo(80, 540); ctx.lineTo(420, 540); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(220, 415); ctx.lineTo(220, 575); ctx.stroke();
    ctx.strokeStyle = 'rgba(254,226,138,0.85)';
    ctx.beginPath();
    for (let x = -110; x <= 110; x += 4) {
      const px = 250 + x;
      const py = 550 - (x * x) * 0.011;
      if (x === -110) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (note.diagram === 'chem') {
    ctx.font = '600 32px "Microsoft YaHei",sans-serif';
    ctx.fillStyle = 'rgba(186,230,253,0.88)';
    ctx.fillText('0        +2        +2       0', 60, 445);
    ctx.fillStyle = 'rgba(234,244,236,0.9)';
    ctx.fillText('Fe  +  CuSO₄  =  FeSO₄ + Cu', 56, 492);
  } else {
    ctx.font = 'italic 26px "Microsoft YaHei",sans-serif';
    ctx.fillStyle = 'rgba(253,230,138,0.75)';
    ctx.fillText('「书山有路勤为径，学海无涯苦作舟」', 52, 480);
  }
  ctx.restore();

  // Right wing: duty roster & homework & time marker
  const rx = 1405;
  ctx.fillStyle = 'rgba(254,226,138,0.95)';
  ctx.font = '700 34px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('今日值日 · 作业栏', rx, 48);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(rx, 98); ctx.lineTo(w - 46, 98); ctx.stroke();

  ctx.font = '500 26px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillStyle = 'rgba(234,244,236,0.88)';
  ctx.fillText('值日生：秦文涵  张铎  王仁东', rx, 128);
  ctx.fillText('擦黑板：焦帅航    倒垃圾：赵新凯', rx, 174);
  ctx.fillText('当前节次：' + timeStr, rx, 222);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(rx, 276); ctx.lineTo(w - 46, 276); ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(186,230,253,0.92)';
  ctx.font = '700 29px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('课后作业', rx, 304);
  ctx.fillStyle = 'rgba(234,244,236,0.9)';
  ctx.font = '500 25px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('• ' + note.hw, rx, 356);
  ctx.fillText('• 晚自习前收齐小组错题本', rx, 404);
  ctx.fillText('• 保持安静，禁止随意走动', rx, 452);

  ctx.fillStyle = 'rgba(252,165,165,0.92)';
  ctx.font = '600 26px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('★ 靠窗同学留意走廊动静', rx, 520);
}

export function createBlackboardTexture(maxAnisotropy, teacherKey = 'xue', timeStr = '08:15') {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 640;
  drawBlackboardCanvas(c, teacherKey, timeStr);
  const tex = finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
  return { canvas: c, texture: tex };
}

export function drawSeewoCanvas(canvas, teacherKey = 'xue', timeStr = '08:15') {
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext('2d');
  const note = BOARD_NOTES[teacherKey] || BOARD_NOTES.xue;

  // Clean bright modern Seewo smartboard PPT
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#f4f8ff');
  bg.addColorStop(1, '#e6eefb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top header ribbon
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, w, 86);
  ctx.fillStyle = '#60a5fa';
  ctx.fillRect(0, 86, w, 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('滑县第二高级中学 · 高二(2)班', 36, 43);

  ctx.textAlign = 'right';
  ctx.font = '600 28px ui-monospace, Menlo, monospace';
  ctx.fillText(timeStr, w - 36, 43);

  // Main slide title card
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  roundRectPath(ctx, 42, 128, w - 84, h - 220, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 44px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(note.title, 78, 162);

  ctx.fillStyle = '#2563eb';
  ctx.fillRect(78, 224, 140, 6);

  ctx.font = '500 30px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillStyle = '#334155';
  note.lines.forEach((line, i) => {
    ctx.fillText(line, 78, 260 + i * 62);
  });

  // Bottom toolbar mimic (Seewo style)
  ctx.fillStyle = '#1e293b';
  roundRectPath(ctx, w / 2 - 210, h - 68, 420, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 20px "Microsoft YaHei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('选择   画笔   橡皮   课件   倒计时', w / 2, h - 44);
}

export function createSeewoTexture(maxAnisotropy, teacherKey = 'xue', timeStr = '08:15') {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 640;
  drawSeewoCanvas(c, teacherKey, timeStr);
  const tex = finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
  return { canvas: c, texture: tex };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createBannerTexture(maxAnisotropy, text = '搏击高考 · 决胜滑县二中') {
  const w = 2048, h = 160;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#b91c1c');
  bg.addColorStop(0.5, '#9f1a1a');
  bg.addColorStop(1, '#7f1414');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#f3d078';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.65;
  ctx.strokeRect(20, 20, w - 40, h - 40);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 84px "Microsoft YaHei","PingFang SC","SimHei",sans-serif';
  // Spaced lettering
  const chars = [...text];
  const step = 132;
  const span = (chars.length - 1) * step;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, (w - span) / 2 + i * step, h / 2 + 4);
  });

  return finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
}

export function createCountdownTexture(maxAnisotropy, days = 168) {
  const w = 512, h = 360;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(18, 18, w - 36, 76);
  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 40px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('高考倒计时', w / 2, 56);

  ctx.fillStyle = '#1e293b';
  ctx.font = '600 28px "Microsoft YaHei",sans-serif';
  ctx.fillText('距离高考还有', w / 2, 134);

  ctx.fillStyle = '#dc2626';
  ctx.font = '900 120px ui-monospace, Menlo, monospace';
  ctx.fillText(String(days), w / 2 - 22, 234);

  ctx.fillStyle = '#1e293b';
  ctx.font = '700 38px "Microsoft YaHei",sans-serif';
  ctx.fillText('天', w / 2 + 128, 250);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 22px "Microsoft YaHei",sans-serif';
  ctx.fillText('乾坤未定 · 你我皆是黑马', w / 2, 316);

  return finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
}

export function createClockFaceTexture(maxAnisotropy) {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2, cy = s / 2, r = s * 0.46;

  ctx.fillStyle = '#faf6ee';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    const r0 = r * (major ? 0.80 : 0.88);
    const r1 = r * 0.94;
    ctx.strokeStyle = major ? '#1e293b' : '#64748b';
    ctx.lineWidth = major ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  ctx.fillStyle = '#1e293b';
  ctx.font = '800 46px ui-monospace, Menlo, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(String(i), cx + Math.cos(a) * (r * 0.67), cy + Math.sin(a) * (r * 0.67) + 2);
  }
  ctx.fillStyle = '#64748b';
  ctx.font = '700 20px "Microsoft YaHei",sans-serif';
  ctx.fillText('滑县二中', cx, cy + r * 0.32);

  return finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
}

export function createBackBoardTexture(maxAnisotropy) {
  const w = 2048, h = 640;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#1c3b30';
  ctx.fillRect(0, 0, w, h);

  // Decorative chalk border
  ctx.strokeStyle = 'rgba(253,230,138,0.65)';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.strokeStyle = 'rgba(147,197,253,0.45)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 12]);
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.setLineDash([]);

  // Title ribbon
  ctx.fillStyle = 'rgba(239,68,68,0.75)';
  roundRectPath(ctx, w / 2 - 420, 66, 840, 118, 18);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 66px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('青春无悔 · 逐梦滑县二中', w / 2, 126);

  // Three colorful chalk sections
  const cols = [
    { x: 100, color: '#93c5fd', title: '【班级风采】', items: ['早读声洪亮，精神饱满', '跑操队列整齐，口号响亮', '卫生评比连续三周领先'] },
    { x: 740, color: '#86efac', title: '【学习方法】', items: ['错题不过夜，当日清零', '回归课本概念，夯实基础', '合理分配午休与晚自习'] },
    { x: 1380, color: '#fda4af', title: '【高考寄语】', items: ['星光不问赶路人', '时光不负有心人', '六月金榜题名，未来可期'] }
  ];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  cols.forEach(col => {
    ctx.strokeStyle = col.color;
    ctx.lineWidth = 4;
    roundRectPath(ctx, col.x, 228, 560, 326, 16);
    ctx.stroke();
    ctx.fillStyle = col.color;
    ctx.font = '700 40px "Microsoft YaHei",sans-serif';
    ctx.fillText(col.title, col.x + 36, 256);
    ctx.fillStyle = 'rgba(241,245,249,0.9)';
    ctx.font = '500 32px "Microsoft YaHei",sans-serif';
    col.items.forEach((it, idx) => ctx.fillText('✦ ' + it, col.x + 36, 332 + idx * 66));
  });

  // Chalk sun & stars
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 48px sans-serif';
  ctx.fillText('★', 180, 96);
  ctx.fillText('★', 1810, 96);

  return finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
}

export function createCorridorBoardTexture(maxAnisotropy, title, lines, accent = '#b91c1c') {
  const w = 640, h = 440;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#fbfaf6';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 92);

  ctx.fillStyle = '#fff9eb';
  ctx.font = '800 40px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, 46);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 28px "Microsoft YaHei",sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0)';
    ctx.fillRect(28, 114 + i * 68, w - 56, 56);
    ctx.fillStyle = '#1e293b';
    ctx.fillText(line, 44, 128 + i * 68);
  });

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  return finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
}

export function createClassPlaqueTexture(maxAnisotropy, label = '高二(2)班') {
  const w = 512, h = 192;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1e3a8a');
  g.addColorStop(1, '#172554');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#f5c55a';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 68px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2 - 12);

  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 22px "Microsoft YaHei",sans-serif';
  ctx.fillText('滑县第二高级中学', w / 2, h - 38);

  return finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
}

export function createFireHydrantTexture(maxAnisotropy) {
  const w = 256, h = 384;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#c81e1e';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  // Glass window inset
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(36, 48, w - 72, 170);
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 48, w - 72, 170);

  // Hydrant silhouette
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(w / 2, 134, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(w / 2 - 10, 168, 20, 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px "Microsoft YaHei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('消火栓', w / 2, 268);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 44px ui-monospace, Menlo, monospace';
  ctx.fillText('119', w / 2, 326);

  return finalizeTexture(c, maxAnisotropy, { wrap: THREE.ClampToEdgeWrapping });
}

export function createWindowGlareTexture() {
  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.02)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.0)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunbeamTexture() {
  const w = 256, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const gv = ctx.createLinearGradient(0, 0, 0, h);
  gv.addColorStop(0, 'rgba(255,244,204,0.34)');
  gv.addColorStop(0.55, 'rgba(255,235,175,0.14)');
  gv.addColorStop(1, 'rgba(255,230,160,0.0)');
  ctx.fillStyle = gv;
  ctx.fillRect(0, 0, w, h);

  // Soft horizontal feathering
  ctx.globalCompositeOperation = 'destination-in';
  const gh = ctx.createLinearGradient(0, 0, w, 0);
  gh.addColorStop(0, 'rgba(255,255,255,0)');
  gh.addColorStop(0.22, 'rgba(255,255,255,1)');
  gh.addColorStop(0.78, 'rgba(255,255,255,1)');
  gh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gh;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDustSpriteTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,248,220,0.95)');
  g.addColorStop(0.4, 'rgba(255,240,190,0.45)');
  g.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
