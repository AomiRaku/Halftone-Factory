/* global gifler, GIF */
// ==================== DOM 引用 ====================
const canvas = document.querySelector('[data-canvas]');
const overlayCanvas = document.querySelector('[data-overlay]');
const overlayContext = overlayCanvas ? overlayCanvas.getContext('2d') : null;
const caption = document.querySelector('[data-caption]');
const zoomLabel = document.querySelector('[data-zoom-label]');
const zoomPopover = document.querySelector('[data-zoom-popover]');
const zoomSlider = document.querySelector('[data-zoom-slider]');
const zoomPopoverValue = document.querySelector('[data-zoom-popover-value]');
const zoomFitButton = document.querySelector('[data-zoom-fit]');
const canvasScrollbarX = document.querySelector('[data-scrollbar-x]');
const canvasScrollbarY = document.querySelector('[data-scrollbar-y]');
const canvasScrollbarThumbX = document.querySelector('[data-scrollbar-thumb-x]');
const canvasScrollbarThumbY = document.querySelector('[data-scrollbar-thumb-y]');
const canvasScrollbarCorner = document.querySelector('[data-scrollbar-corner]');
const canvasDropHint = document.querySelector('[data-drop-hint]');
const sizeLabel = document.querySelector('[data-size-label]');
const fileInputs = document.querySelectorAll('[data-file-input]');
const downloadPngButton = document.querySelector('[data-download-png]') || document.querySelector('[data-download]');
const downloadWebmButton = document.querySelector('[data-download-webm]');
const downloadGifButton = document.querySelector('[data-download-gif]');
const playButton = document.querySelector('[data-play]');

const menuToggle = document.querySelector('[data-menu-toggle]');
const menuPopover = document.querySelector('[data-menu-popover]');
const menuList = document.querySelector('[data-menu-list]');
const menuCount = document.querySelector('[data-menu-count]');
const menuFoot = document.querySelector('[data-menu-foot]');
const exportToggle = document.querySelector('[data-export-toggle]');
const exportPopover = document.querySelector('[data-export-popover]');
const utilMenuToggle = document.querySelector('[data-util-menu-toggle]');
const utilMenuPopover = document.querySelector('[data-util-menu-popover]');
const shapeButtons = Array.from(document.querySelectorAll('[data-shape]'));
const colorModeButtons = Array.from(document.querySelectorAll('[data-color-mode]'));
const canvasBaseButtons = Array.from(document.querySelectorAll('[data-canvas-base]'));
const controls = Array.from(document.querySelectorAll('[data-control]'));
const panelToggle = document.querySelector('[data-panel-toggle]');

const getRangePct = (input, value = +input.value) => {
  const min = +input.min || 0;
  const max = +input.max || 100;
  return ((value - min) / (max - min)) * 100;
};

// 滑块刻度线位置计算（CSS 变量 --tick-pct / --val-pct）
document.querySelectorAll('input[type="range"]').forEach((input) => {
  const min = +input.min || 0;
  const max = +input.max || 100;
  const def = input.hasAttribute('value') ? +input.getAttribute('value') : (min + max) / 2;
  const defPct = getRangePct(input, def);
  const curPct = getRangePct(input);
  input.style.setProperty('--tick-pct', defPct.toFixed(2) + '%');
  input.style.setProperty('--val-pct', curPct.toFixed(2) + '%');
  const row = input.closest('.slider-row');
  if (row) {
    row.style.setProperty('--tick-pct', defPct.toFixed(2) + '%');
    row.style.setProperty('--val-pct', curPct.toFixed(2) + '%');
  }
});

// 输出数值显示元素集合
const outputs = {
  step: document.querySelector('[data-output="step"]'),
  scale: document.querySelector('[data-output="scale"]'),
  sizeWeight: document.querySelector('[data-output="sizeWeight"]'),
  markRotation: document.querySelector('[data-output="markRotation"]'),
  rotation: document.querySelector('[data-output="rotation"]'),
  threshold: document.querySelector('[data-output="threshold"]'),
  contrast: document.querySelector('[data-output="contrast"]'),
  detail: document.querySelector('[data-output="detail"]'),
  highlightDetail: document.querySelector('[data-output="highlightDetail"]'),
  canvasRes: document.querySelector('[data-output="canvasRes"]')
};

// ==================== 全局状态 ====================
// 所有参数集中在此对象，涵盖形状、色彩、画布、采样、动态、素材、视图等
const state = {
  // --- 形状与色彩 ---
  shape: 'dot',
  colorMode: 'pure',
  // --- 点阵采样参数 ---
  step: 11,
  scale: 1,
  sizeWeight: 1,
  markRotation: 0,
  rotation: 0,
  threshold: 0,
  contrast: 1.2,
  detail: 0.5,
  highlightDetail: 0.5,
  // --- 颜色值 ---
  ink: '#7c4c09',
  paper: '#f7f3ec',
  shadowInk: '#23322d',
  midInk: '#2fb69a',
  highlightInk: '#e7e4d8',
  // --- 渲染开关 ---
  transparent: false,
  texture: false,
  invert: false,
  allowTransparency: false,
  // --- 素材 ---
  sources: [],
  activeIndex: 0,
  // --- 动画播放 ---
  playing: false,
  frameId: 0,
  pointSets: [],
  pointSetSignature: '',
  objectUrls: [],
  exportStatus: '',
  // --- 画布视图（缩放/平移） ---
  viewScale: 1,
  viewX: 0,
  viewY: 0,
  vectorZoom: false,
  canvasScale: 1,
  // --- 画布尺寸 ---
  canvasBase: 'width',
  canvasRes: 1000,
  canvasPadding: false,
  // --- 模式 ---
  mode: 'image',            // 'image' | 'create'
  canvasEditMode: false,    // 创造模式下手动拖拽画布尺寸
  draggingElement: false,   // 拖拽元素/画布手柄时，暂缓同步左侧面板
  dragChanged: false,
  // --- 创造模式 ---
  elements: [],             // 背景渐变 + 形状，数组顺序即绘制顺序（越后越上层）
  selectedElementId: null,
  canvasW: 800,
  canvasH: 800,
  creativeRevision: 0,      // 元素变更计数，用于点集/合成缓存
  creativeCanvas: null,
  creativeCanvasSig: '',
  // --- 功能开关 ---
  experimental: false,
  sliderAntiMistouch: false,
  loadDemoOnStart: true,
  startMode: 'image'       // 启动时的模式：'image' | 'create'
};

// ==================== 设置持久化 ====================
// 持久化 key 名 + 需要持久化的 state 字段列表
// 后续在设置页新增的开关，只需把字段名追加到这个数组即可自动参与存读
const SETTINGS_STORAGE_KEY = 'halftone-factory:settings:v1';
const SETTING_KEYS = ['experimental', 'sliderAntiMistouch', 'loadDemoOnStart', 'startMode'];
const WELCOME_SHOWN_KEY = 'halftone-factory:welcome:shown:v1';

const showWelcome = () => {
  let alreadyShown = false;
  try { alreadyShown = localStorage.getItem(WELCOME_SHOWN_KEY) === '1'; } catch (_) {}
  if (alreadyShown) return;

  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-dialog" role="dialog" aria-modal="true">
      <div class="confirm-title">欢迎</div>
      <div class="confirm-body">欢迎来到半调工厂。首次使用，可以前往 GitHub 页面查看介绍，或是直接开始。</div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-link" data-welcome-github>在 GitHub 查看</button>
        <button type="button" class="btn btn-primary" data-welcome-start>开始</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-visible'));

  const close = () => {
    try { localStorage.setItem(WELCOME_SHOWN_KEY, '1'); } catch (_) {}
    overlay.classList.remove('is-visible');
    setTimeout(() => overlay.remove(), 300);
  };

  overlay.querySelector('[data-welcome-github]')?.addEventListener('click', () => {
    window.open('https://github.com/AomiRaku/Halftone-Factory', '_blank', 'noopener,noreferrer');
    close();
  });
  overlay.querySelector('[data-welcome-start]')?.addEventListener('click', close);
};

const loadSettingsFromStorage = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    for (const key of SETTING_KEYS) {
      if (Object.prototype.hasOwnProperty.call(saved, key)) {
        state[key] = saved[key];
      }
    }
    if (state.startMode !== 'image' && state.startMode !== 'create') state.startMode = 'image';
  } catch (_) { /* 损坏或旧版本格式则忽略 */ }
};

const saveSettingsToStorage = () => {
  try {
    const payload = {};
    for (const key of SETTING_KEYS) payload[key] = state[key];
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload));
  } catch (_) { /* 存储被禁用或满了，静默忽略 */ }
};

// ==================== 常量 ====================
const CANVAS_PADDING = 50;
const EXPORT_WEBM_FPS = 30;
const EXPORT_MAX_MS = 10000;
const EXPORT_GIF_FPS = 12;

// 导出外部库 CDN 地址（动态加载）
const GIF_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/gif.js@0.2.0/dist/gif.js';
const GIF_WORKER_URL = 'https://cdn.jsdelivr.net/npm/gif.js@0.2.0/dist/gif.worker.js';
const GIFLER_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/gifler@0.1.0/gifler.min.js';

// ==================== 画布尺寸计算 ====================
// 根据基准分辨率和素材宽高比，计算最终画布的宽高及偏移量（支持留白边距）
const getCanvasDimensions = (source) => {
  if (state.mode === 'create') {
    const width = Math.round(clamp(state.canvasW || 800, 100, 3000));
    const height = Math.round(clamp(state.canvasH || 800, 100, 3000));
    return { width, height, contentW: width, contentH: height, offsetX: 0, offsetY: 0 };
  }
  if (!source) return { width: 1000, height: 1000, contentW: 1000, contentH: 1000, offsetX: 0, offsetY: 0 };
  const srcW = getSourceWidth(source);
  const srcH = getSourceHeight(source);
  const aspect = srcW / srcH;
  let contentW, contentH;
  if (state.canvasBase === 'height') {
    contentH = state.canvasRes;
    contentW = Math.round(state.canvasRes * aspect);
  } else {
    contentW = state.canvasRes;
    contentH = Math.round(state.canvasRes / aspect);
  }
  if (state.canvasPadding) {
    return {
      width: contentW + CANVAS_PADDING * 2,
      height: contentH + CANVAS_PADDING * 2,
      contentW,
      contentH,
      offsetX: CANVAS_PADDING,
      offsetY: CANVAS_PADDING
    };
  }
  return { width: contentW, height: contentH, contentW, contentH, offsetX: 0, offsetY: 0 };
};

// ==================== 画布与渲染缓存 ====================
// 采样用的离屏 canvas（读取源图像像素）
const sampleCanvas = document.createElement('canvas');
const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
const context = canvas ? canvas.getContext('2d') : null;
// 渲染缓存：参数未变且非动画时，直接贴回上次结果
const renderCache = { canvas: null, ctx: null, signature: '', width: 0, height: 0, ratio: 0 };
const downloadSvgButton = document.querySelector('[data-download-svg]');

// ==================== 颜色面板可用性 ====================
// 根据当前色彩模式，禁用/启用对应的颜色选择器
const updateSwatchAvailability = () => {
  document.querySelectorAll('.swatch-item').forEach((item) => {
    const input = item.querySelector('input[type="color"]');
    if (!input) return;
    const key = input.dataset.control;
    let allowed;
    if (state.colorMode === 'gradient') {
      allowed = key !== 'ink';
    } else if (state.colorMode === 'source') {
      allowed = key === 'paper';
    } else {
      allowed = key === 'ink' || key === 'paper';
    }
    item.classList.toggle('is-disabled', !allowed);
    item.style.pointerEvents = allowed ? '' : 'none';
    input.disabled = !allowed;
    input.tabIndex = allowed ? 0 : -1;
  });
};

// ==================== 外部库加载状态 ====================
let gifEncoderLoader = null;   // gif.js 加载 Promise
let gifWorkerScriptUrl = '';   // gif worker 的 Blob URL
let giflerLoader = null;       // gifler 加载 Promise
let mediaStage = null;         // 隐藏 DOM 容器，放 video/gif canvas
let webmAbort = false;         // WebM 导出取消标志
let gifAbort = false;          // GIF 导出取消标志
let activeGifEncoder = null;   // 正在编码的 GIF 实例，用于中途取消

// ==================== 通用工具函数 ====================
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const getSourceWidth = (source) => source.naturalWidth || source.videoWidth || source.width || 1;
const getSourceHeight = (source) => source.naturalHeight || source.videoHeight || source.height || 1;
const wait = (duration) => new Promise((resolve) => window.setTimeout(resolve, duration));

// ==================== 颜色工具 ====================
const hexToRgb = (hex) => {
  const clean = hex.replace('#', '');
  const value = Number.parseInt(clean.length === 3
    ? clean.split('').map((part) => part + part).join('')
    : clean, 16);

  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  };
};

const rgbToHex = ({ r, g, b }) => {
  const toHex = (value) => {
    const hex = clamp(Math.round(value), 0, 255).toString(16);
    return hex.length === 1 ? `0${hex}` : hex;
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

const mixChannel = (base, ink, strength) => Math.round(base + (ink - base) * strength);
const mixRgb = (from, to, amount) => ({
  r: mixChannel(from.r, to.r, amount),
  g: mixChannel(from.g, to.g, amount),
  b: mixChannel(from.b, to.b, amount)
});

// 原彩模式：对源色做饱和度 + 对比增强
const gradeSourceColour = (point) => {
  const average = (point.red + point.green + point.blue) * 0.3333333333;
  const saturation = 1.24;
  const contrast = 1.12;

  const r = clamp(Math.round((average + (point.red - average) * saturation - 128) * contrast + 128), 0, 255);
  const g = clamp(Math.round((average + (point.green - average) * saturation - 128) * contrast + 128), 0, 255);
  const b = clamp(Math.round((average + (point.blue - average) * saturation - 128) * contrast + 128), 0, 255);
  return { r, g, b };
};

// 渐变模式：按亮度分三段（shadow → mid → highlight）线性插值
const getGradientColour = (point, shadowRgb, midRgb, highlightRgb) => {
  const tone = clamp(point.luminance, 0, 1);
  if (tone < 0.54) return mixRgb(shadowRgb, midRgb, tone / 0.54);
  return mixRgb(midRgb, highlightRgb, (tone - 0.54) / 0.46);
};

// 核心：根据色彩模式 + 点的亮度/颜色信息，算出该点的最终墨色
const getMarkColour = (point, paper, ink, strength, colourCtx) => {
  if (state.colorMode === 'pure') return ink;
  const mixStrength = clamp(0.24 + strength * 0.76, 0, 1);

  if (state.colorMode === 'source' && point) {
    return mixRgb(paper, gradeSourceColour(point), mixStrength);
  }

  if (state.colorMode === 'gradient' && point) {
    const mapped = getGradientColour(point, colourCtx.shadowRgb, colourCtx.midRgb, colourCtx.highlightRgb);
    return mixRgb(paper, mapped, mixStrength);
  }

  return mixRgb(paper, ink, clamp(0.18 + strength * 0.82, 0, 1));
};

const buildColourCtx = () => ({
  shadowRgb: hexToRgb(state.shadowInk),
  midRgb: hexToRgb(state.midInk),
  highlightRgb: hexToRgb(state.highlightInk)
});

// ==================== 背景纹理 ====================
const buildTextureMetrics = (width, height) => {
  const grid = Math.max(1, state.step);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const diag = Math.hypot(width, height);
  const half = diag * 0.5;
  return {
    grid, cx, cy, half,
    startX: Math.floor((cx - half) / grid) * grid + grid * 0.5,
    endX: cx + half,
    startY: Math.floor((cy - half) / grid) * grid + grid * 0.5,
    endY: cy + half
  };
};

// 在画布上绘制旋转的网格线 + 网格交点，营造印刷纹理感
const paintBackgroundTexture = (width, height) => {
  if (state.transparent || !state.texture) return;

  const { grid, cx, cy, half, startX, endX, startY, endY } = buildTextureMetrics(width, height);
  const mid = hexToRgb(state.midInk);
  context.save();
  if (state.rotation) {
    context.translate(cx, cy);
    context.rotate(state.rotation * Math.PI / 180);
    context.translate(-cx, -cy);
  }
  context.lineWidth = 1;
  context.strokeStyle = `rgba(${mid.r}, ${mid.g}, ${mid.b}, 0.15)`;
  context.beginPath();

  for (let x = startX; x < endX; x += grid) {
    context.moveTo(x, cy - half);
    context.lineTo(x, cy + half);
  }

  for (let y = startY; y < endY; y += grid) {
    context.moveTo(cx - half, y);
    context.lineTo(cx + half, y);
  }

  context.stroke();
  context.fillStyle = `rgba(${mid.r}, ${mid.g}, ${mid.b}, 0.1)`;

  // 交点用单个 Path2D 批量提交：高密度下这里的点数是平方级，逐点 fillRect 会非常慢
  const dots = new Path2D();
  for (let y = startY; y < endY; y += grid) {
    for (let x = startX; x < endX; x += grid) {
      dots.rect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  context.fill(dots);

  context.restore();
};

// ==================== 创造模式：元素模型 ====================
const ELEMENT_ACCENT = '#5eead4';
const ELEMENT_HANDLE_FILL = '#0b0d12';
const ELEMENT_MIN_SIZE = 100;
const ELEMENT_MAX_SIZE = 3000;
const ELEMENT_MAX_SIDES = 12;
const ELEMENT_MIN_SIDES = 3;
// 允许元素/渐变整个移出画布：画布外只画界定框和渐变线，内容本身会被画布裁掉
const ELEMENT_POS_MIN = -1.5;
const ELEMENT_POS_MAX = 2.5;
const GRADIENT_POS_MIN = -1;
const GRADIENT_POS_MAX = 2;

const isCreateMode = () => state.mode === 'create';
const findElement = (id) => state.elements.find((el) => el.id === id) || null;
const getSelectedElement = () => findElement(state.selectedElementId);
const distanceBetween = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

let elementSeq = 0;
const nextElementId = () => `el-${++elementSeq}`;

const SHAPE_NAMES = { circle: '圆形', square: '方形', polygon: '多边形' };

const ELEMENT_TYPE_ICONS = {
  gradient: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 20V4h5.712v16zm7.096-14.23V4h1.77v1.77zm1.77 1.788V5.769h1.788v1.789zm1.788-1.789V4h1.769v1.77zm3.558 0V4h1.769v1.77zm-1.789 1.789V5.769h1.789v1.789zm-5.327 1.769v-1.77h1.77v1.77zm3.558 0v-1.77h1.769v1.77zm3.558 0v-1.77h1.769v1.77zm-5.346 1.789V9.327h1.788v1.789zm3.557 0V9.327h1.789v1.789zm-5.327 1.769v-1.77h1.77v1.77zm3.558 0v-1.77h1.769v1.77zm3.558 0v-1.77h1.769v1.77zm-5.346 1.788v-1.788h1.788v1.788zm3.557 0v-1.788h1.789v1.788zm-5.327 1.77v-1.77h1.77v1.77zm3.558 0v-1.77h1.769v1.77zm3.558 0v-1.77h1.769v1.77zm-5.346 1.788v-1.789h1.788v1.789zm3.557 0v-1.789h1.789v1.789zM11.096 20v-1.77h1.77V20zm3.558 0v-1.77h1.769V20zm3.558 0v-1.77h1.769V20z"/></svg>',
  circle: '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/></svg>',
  square: '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/></svg>',
  polygon: '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 2.2l5.1 2.9v5.8L8 13.8l-5.1-2.9V5.1z"/></svg>',
  text: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h10M8 3v10M5.8 13h4.4"/></svg>'
};

const setElementTypeIcon = (kind) => {
  const target = document.querySelector('[data-element-type-icon]');
  if (!target) return;
  target.innerHTML = ELEMENT_TYPE_ICONS[kind] || '';
};

const createShapeElement = (shape) => {
  const index = state.elements.filter((el) => el.type === 'shape' && el.shape === shape).length + 1;
  return {
    id: nextElementId(),
    type: 'shape',
    shape,
    name: `${SHAPE_NAMES[shape] || '形状'} ${index}`,
    x: 0.5,
    y: 0.5,
    rx: 0.16,
    ry: 0.16,
    rotation: 0,
    density: 1,
    softness: 0,
    sides: 6
  };
};

// ---- 文本元素 ----
const DEFAULT_FONT_STACK = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif';
const getFontStack = (family) => {
  if (!family || family === 'system') return DEFAULT_FONT_STACK;
  const clean = String(family).replace(/"/g, '');
  return `"${clean}", ${DEFAULT_FONT_STACK}`;
};
const getTextFontSize = (el, height) => Math.max(1, (el.fontSize ?? 0.08) * height);
const getTextFont = (el, height) => `${getTextFontSize(el, height)}px ${getFontStack(el.fontFamily)}`;

let textMeasureCtx = null;
const getTextMeasureCtx = () => {
  if (!textMeasureCtx) {
    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = 8;
    measureCanvas.height = 8;
    textMeasureCtx = measureCanvas.getContext('2d');
  }
  return textMeasureCtx;
};

// 无边界多行文本：宽度取最长一行，高度按行数计算，不自动换行
const measureTextElement = (el, width, height) => {
  const ctx = getTextMeasureCtx();
  const fontSize = getTextFontSize(el, height);
  ctx.font = getTextFont(el, height);
  const lines = String(el.text ?? '').split('\n');
  let maxWidth = 1;
  for (const line of lines) maxWidth = Math.max(maxWidth, ctx.measureText(line).width);
  const lineHeight = fontSize * 1.25;
  const totalHeight = fontSize + (lines.length - 1) * lineHeight;
  el.rx = Math.max(0.002, (maxWidth / 2 + fontSize * 0.06) / width);
  el.ry = Math.max(0.002, (totalHeight / 2 + fontSize * 0.04) / height);
};

const createTextElement = (x, y) => {
  const index = state.elements.filter((el) => el.type === 'text').length + 1;
  return {
    id: nextElementId(),
    type: 'text',
    name: `文本 ${index}`,
    text: '文本',
    fontFamily: 'system',
    fontSize: 0.08,
    x,
    y,
    rx: 0.05,
    ry: 0.03,
    rotation: 0,
    density: 1,
    softness: 0,
    flipX: false,
    flipY: false
  };
};

// 读取本机字体：Chromium 系可用，权限被拒绝时静默失败
let localFontsLoading = false;
let fontPermissionDeniedDialogOpen = false;
let fontLoadButtonVisible = true;

const setFontLoadButtonHidden = (hidden) => {
  fontLoadButtonVisible = !hidden;
  const btn = document.querySelector('[data-el-font-load]');
  if (btn) btn.hidden = hidden;
  const row = document.querySelector('[data-el-row="fontAuth"]');
  if (row) {
    const selected = getSelectedElement();
    row.hidden = hidden || !selected || selected.type !== 'text';
  }
};

const queryLocalFontPermissionState = async () => {
  if (typeof navigator.permissions?.query !== 'function') return null;
  try {
    return (await navigator.permissions.query({ name: 'local-fonts' })).state;
  } catch (_) {
    return null;
  }
};

const loadLocalFonts = async (userInitiated = false) => {
  if (typeof window.queryLocalFonts !== 'function') return false;
  // 已拒绝时浏览器可能不再抛出 NotAllowedError（或直接返回空），点击前先确认权限状态
  if (userInitiated) {
    const state = await queryLocalFontPermissionState();
    if (state === 'denied') {
      showFontPermissionDenied();
      return false;
    }
  }
  if (localFontsLoading) return false;
  localFontsLoading = true;
  try {
    const fonts = await window.queryLocalFonts();
    // 首次申请被拒绝时，部分浏览器会返回空数组而不是抛错；这里再确认一次状态
    if (userInitiated) {
      const state = await queryLocalFontPermissionState();
      if (state === 'denied' || (fonts.length === 0 && state !== 'granted')) {
        showFontPermissionDenied();
        return false;
      }
    }
    const select = document.querySelector('[data-el-font]');
    if (!select) return false;
    const families = [...new Set(fonts.map((font) => font.family).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    for (const family of families) {
      if ([...select.options].some((option) => option.value === family)) continue;
      const option = document.createElement('option');
      option.value = family;
      option.textContent = family;
      select.appendChild(option);
    }
    setFontLoadButtonHidden(true);
    return true;
  } catch (error) {
    // 启动时自动读取失败保持静默；只有用户主动点击按钮被拒绝才提示
    const state = userInitiated ? await queryLocalFontPermissionState() : null;
    if (userInitiated && (state === 'denied' || error?.name === 'NotAllowedError' || error?.name === 'SecurityError')) {
      showFontPermissionDenied();
    } else {
      console.warn('读取本机字体失败', error);
    }
    return false;
  } finally {
    localFontsLoading = false;
  }
};

// 启动时检查本机字体授权：已授权就静默读取并隐藏按钮；未授权才显示按钮
const syncLocalFontAccess = async () => {
  if (typeof window.queryLocalFonts !== 'function') {
    setFontLoadButtonHidden(true);
    return;
  }
  if (typeof navigator.permissions?.query !== 'function') {
    setFontLoadButtonHidden(false);
    return;
  }
  let status;
  try {
    status = await navigator.permissions.query({ name: 'local-fonts' });
  } catch (_) {
    setFontLoadButtonHidden(false);
    return;
  }
  const apply = async () => {
    if (status.state !== 'granted') {
      // 启动时只显示按钮，不弹窗；拒绝提示只在用户点击按钮时出现
      setFontLoadButtonHidden(false);
      return;
    }
    // 已授权：先隐藏按钮，再尝试自动读取；若浏览器仍要求用户手势，首次交互时重试
    setFontLoadButtonHidden(true);
    const ok = await loadLocalFonts();
    if (!ok && typeof window.queryLocalFonts === 'function') {
      const retry = () => { void loadLocalFonts(); };
      window.addEventListener('pointerdown', retry, { once: true, capture: true });
      window.addEventListener('keydown', retry, { once: true, capture: true });
    }
  };
  await apply();
  status.onchange = () => { void apply(); };
};

// 新渐变的默认位置：默认在画布中心横贯；若这个位置已经被占用，就依次换用
// 竖线/对角线，避免新渐变正好叠在已有渐变上（看起来像“没新建”）。
const GRADIENT_DEFAULT_LINES = [
  { p1: { x: 0, y: 0.5 }, p2: { x: 1, y: 0.5 } },
  { p1: { x: 0.5, y: 0 }, p2: { x: 0.5, y: 1 } },
  { p1: { x: 0.05, y: 0.05 }, p2: { x: 0.95, y: 0.95 } },
  { p1: { x: 0.95, y: 0.05 }, p2: { x: 0.05, y: 0.95 } }
];

const sameGradientLine = (a, b) => (
  Math.abs(a.p1.x - b.p1.x) < 1e-6
  && Math.abs(a.p1.y - b.p1.y) < 1e-6
  && Math.abs(a.p2.x - b.p2.x) < 1e-6
  && Math.abs(a.p2.y - b.p2.y) < 1e-6
  && Math.abs((a.mid ?? 0.5) - (b.mid ?? 0.5)) < 1e-6
);

const createGradientElement = (index = 1) => {
  const element = {
    id: nextElementId(),
    type: 'gradient',
    name: `线性渐变 ${index}`,
    p1: { x: 0, y: 0.5 },
    p2: { x: 1, y: 0.5 },
    mid: 0.5
  };
  const existing = state.elements.filter((el) => el.type === 'gradient');
  for (const line of GRADIENT_DEFAULT_LINES) {
    element.p1 = { ...line.p1 };
    element.p2 = { ...line.p2 };
    if (!existing.some((el) => sameGradientLine(el, element))) break;
  }
  return element;
};

// 渐变始终垫在形状下面：保持“渐变在前、形状在后”的数组顺序
const normalizeElementOrder = () => {
  const gradients = [];
  const shapes = [];
  state.elements.forEach((el) => {
    if (el.type === 'gradient') gradients.push(el);
    else shapes.push(el);
  });
  state.elements = [...gradients, ...shapes];
};

const markCreativeContentChanged = () => {
  state.creativeRevision += 1;
  state.creativeCanvasSig = '';
  invalidatePointSets();
  if (!state.draggingElement) updateElementPanel();
  updateOverlay();
  window._scheduleRender?.();
  if (menuPopover && !menuPopover.hasAttribute('hidden')) renderMenu();
};

const selectElement = (id) => {
  if (state.selectedElementId === id) return;
  state.selectedElementId = id;
  updateElementPanel();
  updateOverlay();
  if (menuPopover && !menuPopover.hasAttribute('hidden')) renderMenu();
};

const addElement = (kind) => {
  if (!isCreateMode()) return;
  if (kind === 'text') {
    const element = createTextElement(0.5, 0.5);
    state.elements.push(element);
    selectElement(element.id);
    markCreativeContentChanged();
    renderMenu();
    requestAnimationFrame(() => {
      const input = document.querySelector('[data-el-text]');
      input?.focus();
      input?.select();
    });
    return;
  }
  if (kind === 'gradient') {
    const gradientCount = state.elements.filter((el) => el.type === 'gradient').length;
    const gradient = createGradientElement(gradientCount + 1);
    // 插在所有渐变之后、形状之前，保持渐变作为背景层
    state.elements.splice(gradientCount, 0, gradient);
    selectElement(gradient.id);
  } else if (SHAPE_NAMES[kind]) {
    const element = createShapeElement(kind);
    state.elements.push(element);
    selectElement(element.id);
  } else {
    return;
  }
  markCreativeContentChanged();
  renderMenu();
};

const deleteSelectedElement = () => {
  const el = getSelectedElement();
  if (!el) return;
  const at = state.elements.indexOf(el);
  if (at !== -1) state.elements.splice(at, 1);
  state.selectedElementId = null;
  markCreativeContentChanged();
  renderMenu();
};

// ---- 属性面板 ----
const updateElementPanel = () => {
  const emptyEl = document.querySelector('[data-element-empty]');
  const propsEl = document.querySelector('[data-element-props]');
  if (!emptyEl || !propsEl) return;
  const el = getSelectedElement();
  emptyEl.hidden = !!el;
  propsEl.hidden = !el;
  if (!el) return;

  const typeEl = document.querySelector('[data-element-type]');
  const setRow = (name, visible) => {
    const row = document.querySelector(`[data-el-row="${name}"]`);
    if (row) row.hidden = !visible;
  };

  if (el.type === 'gradient') {
    if (typeEl) typeEl.textContent = '线性渐变';
    setElementTypeIcon('gradient');
    setRow('text', false);
    setRow('font', false);
    setRow('fontAuth', false);
    setRow('fontSize', false);
    setRow('density', false);
    setRow('softness', false);
    setRow('sides', false);
    setRow('mid', true);
    const midInput = document.querySelector('[data-el-mid]');
    const midOut = document.querySelector('[data-el-mid-out]');
    if (midInput) midInput.value = String(el.mid ?? 0.5);
    if (midOut) midOut.textContent = `${Math.round((el.mid ?? 0.5) * 100)}%`;
    return;
  }

  if (el.type === 'text') {
    if (typeEl) typeEl.textContent = '文本';
    setElementTypeIcon('text');
    setRow('text', true);
    setRow('font', true);
    setRow('fontAuth', fontLoadButtonVisible);
    setRow('fontSize', true);
    setRow('density', true);
    setRow('softness', true);
    setRow('sides', false);
    setRow('mid', false);

    const dims = getCanvasDimensions(null);
    const textInput = document.querySelector('[data-el-text]');
    if (textInput) {
      if (document.activeElement !== textInput || textInput.dataset.elementId !== el.id) {
        textInput.value = el.text || '';
      }
      textInput.dataset.elementId = el.id;
    }
    const fontSelect = document.querySelector('[data-el-font]');
    if (fontSelect) {
      const family = el.fontFamily || 'system';
      if (![...fontSelect.options].some((option) => option.value === family)) {
        const option = document.createElement('option');
        option.value = family;
        option.textContent = family;
        fontSelect.appendChild(option);
      }
      fontSelect.value = family;
    }
    const fontsizeInput = document.querySelector('[data-el-fontsize]');
    const px = Math.max(8, Math.round(getTextFontSize(el, dims.height)));
    if (fontsizeInput) {
      if (document.activeElement !== fontsizeInput || fontsizeInput.dataset.elementId !== el.id) {
        fontsizeInput.value = String(px);
      }
      fontsizeInput.dataset.elementId = el.id;
    }

    const densityInput = document.querySelector('[data-el-density]');
    const densityOut = document.querySelector('[data-el-density-out]');
    const softInput = document.querySelector('[data-el-softness]');
    const softOut = document.querySelector('[data-el-softness-out]');
    const density = clamp(el.density ?? 1, 0, 1);
    if (densityInput) densityInput.value = String(density);
    if (densityOut) densityOut.textContent = `${Math.round(density * 100)}%`;
    if (softInput) softInput.value = String(el.softness);
    if (softOut) softOut.textContent = el.softness.toFixed(2);
    return;
  }

  if (typeEl) {
    typeEl.textContent = el.shape === 'polygon'
      ? `多边形 · ${el.sides} 边`
      : (SHAPE_NAMES[el.shape] || '形状');
  }
  setElementTypeIcon(el.shape);
  setRow('text', false);
  setRow('font', false);
  setRow('fontAuth', false);
  setRow('fontSize', false);
  setRow('density', true);
  setRow('softness', true);
  setRow('sides', el.shape === 'polygon');
  setRow('mid', false);

  const densityInput = document.querySelector('[data-el-density]');
  const densityOut = document.querySelector('[data-el-density-out]');
  const softInput = document.querySelector('[data-el-softness]');
  const softOut = document.querySelector('[data-el-softness-out]');
  const sidesInput = document.querySelector('[data-el-sides]');
  const sidesOut = document.querySelector('[data-el-sides-out]');
  const density = clamp(el.density ?? 1, 0, 1);
  if (densityInput) densityInput.value = String(density);
  if (densityOut) densityOut.textContent = `${Math.round(density * 100)}%`;
  if (softInput) softInput.value = String(el.softness);
  if (softOut) softOut.textContent = el.softness.toFixed(2);
  if (sidesInput) sidesInput.value = String(el.sides);
  if (sidesOut) sidesOut.textContent = String(el.sides);
};

// ---- 合成到离屏画布（之后走同一条半调管线） ----
const polygonPath = (ctx, rx, ry, sides) => {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / sides;
    const x = Math.cos(angle) * rx;
    const y = Math.sin(angle) * ry;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
};

const drawCreativeShape = (ctx, el, width, height) => {  const cx = el.x * width;
  const cy = el.y * height;
  const rx = Math.max(0.5, el.rx * width);
  const ry = Math.max(0.5, el.ry * height);
  const blur = el.softness > 0 ? el.softness * Math.min(width, height) * 0.06 : 0;
  // 创造模式只出单色网点：形状用灰度表示“浓度”，颜色由全局网点颜色决定
  const level = Math.round(255 * (1 - clamp(el.density ?? 1, 0, 1)));

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(el.rotation);
  if (blur > 0 && 'filter' in ctx) ctx.filter = `blur(${blur.toFixed(2)}px)`;
  ctx.fillStyle = `rgb(${level}, ${level}, ${level})`;
  if (el.shape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (el.shape === 'square') {
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  } else {
    polygonPath(ctx, rx, ry, el.sides);
    ctx.fill();
  }
  ctx.restore();
};

// 无边界多行文本：每行左对齐，整体按行数垂直居中
const drawCreativeText = (ctx, el, width, height) => {
  const fontSize = getTextFontSize(el, height);
  const blur = el.softness > 0 ? el.softness * Math.min(width, height) * 0.06 : 0;
  const level = Math.round(255 * (1 - clamp(el.density ?? 1, 0, 1)));
  const lines = String(el.text ?? '').split('\n');
  const lineHeight = fontSize * 1.25;

  ctx.save();
  ctx.translate(el.x * width, el.y * height);
  ctx.rotate(el.rotation);
  if (el.flipX || el.flipY) ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
  if (blur > 0 && 'filter' in ctx) ctx.filter = `blur(${blur.toFixed(2)}px)`;
  ctx.fillStyle = `rgb(${level}, ${level}, ${level})`;
  ctx.font = getTextFont(el, height);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let maxWidth = 1;
  for (const line of lines) maxWidth = Math.max(maxWidth, ctx.measureText(line).width);
  const startY = -((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, -maxWidth / 2, startY + index * lineHeight);
  });
  ctx.restore();
};

// 把十六进制颜色 + 不透明度转成 rgba()，渐变端点需要支持透明
const hexToRgba = (hex, alpha = 1) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
};

const drawCreativeGradient = (ctx, el, width, height) => {
  const x1 = el.p1.x * width;
  const y1 = el.p1.y * height;
  let x2 = el.p2.x * width;
  let y2 = el.p2.y * height;
  // 起止点重合时 createLinearGradient 不会绘制任何内容，这里给个最小长度
  if (Math.abs(x2 - x1) < 0.01 && Math.abs(y2 - y1) < 0.01) x2 = x1 + 1;
  const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
  const mid = clamp(el.mid ?? 0.5, 0.05, 0.95);
  // 渐变只是一张覆盖度遮罩，不应该被“反相”吃掉：按当前反相设置选黑/白，保证有色端始终满强度
  const maskLevel = state.invert ? 255 : 0;
  gradient.addColorStop(0, `rgba(${maskLevel}, ${maskLevel}, ${maskLevel}, 1)`);
  gradient.addColorStop(mid, `rgba(${maskLevel}, ${maskLevel}, ${maskLevel}, 0.5)`);
  gradient.addColorStop(1, `rgba(${maskLevel}, ${maskLevel}, ${maskLevel}, 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
};

const getCreativeCanvas = (width, height) => {
  // 合成结果依赖：尺寸、元素版本、纸色、透明、以及反相（渐变遮罩的黑白取值随反相切换）
  const sig = `${width}x${height}|${state.creativeRevision}|${state.paper}|${state.transparent ? 1 : 0}|${state.invert ? 1 : 0}|${state.canvasEditMode ? 1 : 0}`;
  if (state.creativeCanvas && state.creativeCanvasSig === sig) return state.creativeCanvas;

  let workCanvas = state.creativeCanvas;
  if (!workCanvas) {
    workCanvas = document.createElement('canvas');
    state.creativeCanvas = workCanvas;
  }
  if (workCanvas.width !== width) workCanvas.width = width;
  if (workCanvas.height !== height) workCanvas.height = height;

  const ctx = workCanvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const hasGradient = state.elements.some((el) => el.type === 'gradient');
  if (!hasGradient && !state.transparent) {
    // 背景用纯白参与采样：留白处不会因为纸色偏灰而冒出细碎网点
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  // 数组顺序即绘制顺序：多个渐变按顺序叠加在底层，形状/文本盖在渐变之上
  for (const el of state.elements) {
    if (el.type === 'gradient') drawCreativeGradient(ctx, el, width, height);
    else if (el.type === 'text') drawCreativeText(ctx, el, width, height);
    else drawCreativeShape(ctx, el, width, height);
  }

  state.creativeCanvasSig = sig;
  return workCanvas;
};

// ---- 几何 / 命中测试 ----
const getElementGeometry = (el, width, height) => {
  // 文本的包围盒由实际字形测量得到，随画布尺寸/字体/字号/内容实时更新
  if (el.type === 'text') measureTextElement(el, width, height);
  return {
    cx: el.x * width,
    cy: el.y * height,
    rx: Math.max(0.5, el.rx * width),
    ry: Math.max(0.5, el.ry * height),
    rotation: el.rotation
  };
};

const getEditorScale = () => {
  const wrap = canvas?.parentElement;
  if (!wrap) return 1;
  const metrics = getViewMetrics(wrap);
  return Math.max(0.02, state.viewScale * (metrics.zoom || 1));
};

const getElementHandles = (el, width, height) => {
  const g = getElementGeometry(el, width, height);
  const cos = Math.cos(g.rotation);
  const sin = Math.sin(g.rotation);
  const toCanvas = (lx, ly) => ({
    x: g.cx + lx * cos - ly * sin,
    y: g.cy + lx * sin + ly * cos
  });
  const unit = 1 / getEditorScale();
  const corners = [
    [-g.rx, -g.ry],
    [g.rx, -g.ry],
    [g.rx, g.ry],
    [-g.rx, g.ry]
  ].map(([lx, ly]) => toCanvas(lx, ly));

  // 四角 + 四边中点：角手柄双轴缩放，边手柄单轴缩放
  const cornerHandles = [
    { lx: -g.rx, ly: -g.ry, axis: 'both' },
    { lx: g.rx, ly: -g.ry, axis: 'both' },
    { lx: g.rx, ly: g.ry, axis: 'both' },
    { lx: -g.rx, ly: g.ry, axis: 'both' }
  ].map((h) => ({ ...h, ...toCanvas(h.lx, h.ly), kind: 'corner' }));
  const edgeHandles = [
    { lx: 0, ly: -g.ry, axis: 'y' },
    { lx: g.rx, ly: 0, axis: 'x' },
    { lx: 0, ly: g.ry, axis: 'y' },
    { lx: -g.rx, ly: 0, axis: 'x' }
  ].map((h) => ({ ...h, ...toCanvas(h.lx, h.ly), kind: 'edge' }));

  return {
    ...g,
    unit,
    corners,
    // 文本只提供四角控制点（等比缩放）；形状保留四角 + 四边
    handles: el.type === 'text' ? cornerHandles : [...cornerHandles, ...edgeHandles],
    rotate: toCanvas(0, -g.ry - 26 * unit),
    plus: toCanvas(g.rx - 20 * unit, -14 * unit),
    minus: toCanvas(g.rx - 20 * unit, 14 * unit)
  };
};

// 依据手柄在屏幕上的朝向选择缩放光标
const getResizeCursor = (rotation, axis, lx, ly) => {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const dx = lx * cos - ly * sin;
  const dy = lx * sin + ly * cos;
  if (axis === 'both') return dx * dy > 0 ? 'nwse-resize' : 'nesw-resize';
  if (axis === 'x') return Math.abs(dx) >= Math.abs(dy) ? 'ew-resize' : 'ns-resize';
  return Math.abs(dy) >= Math.abs(dx) ? 'ns-resize' : 'ew-resize';
};

// 画布尺寸拖拽手柄：四角 + 四边（无旋转）
const getCanvasEditHandles = (width, height) => [
  { x: 0, y: 0, sx: -1, sy: -1, axis: 'both' },
  { x: width, y: 0, sx: 1, sy: -1, axis: 'both' },
  { x: width, y: height, sx: 1, sy: 1, axis: 'both' },
  { x: 0, y: height, sx: -1, sy: 1, axis: 'both' },
  { x: width, y: height / 2, sx: 1, sy: 0, axis: 'x' },
  { x: width / 2, y: height, sx: 0, sy: 1, axis: 'y' },
  { x: 0, y: height / 2, sx: -1, sy: 0, axis: 'x' },
  { x: width / 2, y: 0, sx: 0, sy: -1, axis: 'y' }
];

const getGradientHandles = (el, width, height) => {  const p1 = { x: el.p1.x * width, y: el.p1.y * height };
  const p2 = { x: el.p2.x * width, y: el.p2.y * height };
  const mid = clamp(el.mid ?? 0.5, 0.05, 0.95);
  return {
    p1,
    p2,
    mid,
    midPoint: { x: p1.x + (p2.x - p1.x) * mid, y: p1.y + (p2.y - p1.y) * mid }
  };
};

const pointInPolygon = (ux, uy, sides) => {
  let inside = false;
  for (let i = 0, j = sides - 1; i < sides; j = i, i += 1) {
    const ai = -Math.PI / 2 + (i * Math.PI * 2) / sides;
    const aj = -Math.PI / 2 + (j * Math.PI * 2) / sides;
    const xi = Math.cos(ai);
    const yi = Math.sin(ai);
    const xj = Math.cos(aj);
    const yj = Math.sin(aj);
    if ((yi > uy) !== (yj > uy) && ux < ((xj - xi) * (uy - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const hitTestElement = (el, px, py, width, height) => {
  const g = getElementGeometry(el, width, height);
  const dx = px - g.cx;
  const dy = py - g.cy;
  const cos = Math.cos(-g.rotation);
  const sin = Math.sin(-g.rotation);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  if (el.type === 'text') return Math.abs(lx) <= g.rx && Math.abs(ly) <= g.ry;
  if (el.shape === 'square') return Math.abs(lx) <= g.rx && Math.abs(ly) <= g.ry;
  if (el.shape === 'circle') return (lx / g.rx) ** 2 + (ly / g.ry) ** 2 <= 1;
  return pointInPolygon(lx / g.rx, ly / g.ry, el.sides);
};

// ---- 选中框 / 手柄 / 渐变线（独立 overlay，不参与导出） ----
// ---- 选中框 / 手柄 / 渐变线（独立 overlay，不参与导出） ----
// overlay 铺满整个预览区而不是只有画布大小：这样元素/渐变线移出画布后，
// 界定框与渐变线仍然可见；元素内容本身只画在主画布上，天然被画布边界裁掉。
const ensureOverlayViewport = () => {
  if (!overlayCanvas || !overlayContext || !canvas) return null;
  const wrap = canvas.parentElement;
  if (!wrap) return null;
  const width = Math.max(1, wrap.clientWidth);
  const height = Math.max(1, wrap.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const deviceWidth = Math.max(1, Math.round(width * dpr));
  const deviceHeight = Math.max(1, Math.round(height * dpr));
  if (overlayCanvas.width !== deviceWidth || overlayCanvas.height !== deviceHeight) {
    overlayCanvas.width = deviceWidth;
    overlayCanvas.height = deviceHeight;
  }
  overlayCanvas.style.width = `${width}px`;
  overlayCanvas.style.height = `${height}px`;
  overlayContext.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width, height };
};

const canvasToOverlay = (x, y) => ({
  x: state.viewX + x * state.viewScale,
  y: state.viewY + y * state.viewScale
});

const drawGradientGuides = (ctx, el, width, height) => {
  const { p1, p2, midPoint } = getGradientHandles(el, width, height);
  const s1 = canvasToOverlay(p1.x, p1.y);
  const s2 = canvasToOverlay(p2.x, p2.y);
  const sm = canvasToOverlay(midPoint.x, midPoint.y);

  // 控制线采用与控制点一致的黑线 + 青色描边，不再使用元素颜色
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = ELEMENT_ACCENT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(s1.x, s1.y);
  ctx.lineTo(s2.x, s2.y);
  ctx.stroke();

  ctx.strokeStyle = ELEMENT_HANDLE_FILL;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s1.x, s1.y);
  ctx.lineTo(s2.x, s2.y);
  ctx.stroke();
  ctx.restore();

  // 两端手柄
  [[s1.x, s1.y], [s2.x, s2.y]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = ELEMENT_HANDLE_FILL;
    ctx.fill();
    ctx.strokeStyle = ELEMENT_ACCENT;
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // 中点手柄（菱形），拖动可改变渐变过渡的重心
  const half = 7;
  ctx.beginPath();
  ctx.moveTo(sm.x, sm.y - half);
  ctx.lineTo(sm.x + half, sm.y);
  ctx.lineTo(sm.x, sm.y + half);
  ctx.lineTo(sm.x - half, sm.y);
  ctx.closePath();
  ctx.fillStyle = ELEMENT_ACCENT;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
};

const drawCanvasEditFrame = (ctx, width, height, x = 0, y = 0) => {
  const a = canvasToOverlay(x, y);
  const b = canvasToOverlay(x + width, y + height);
  ctx.strokeStyle = ELEMENT_ACCENT;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  ctx.setLineDash([]);

  for (const handle of getCanvasEditHandles(width, height)) {
    const point = canvasToOverlay(x + handle.x, y + handle.y);
    const half = handle.axis === 'both' ? 5 : 4;
    ctx.fillStyle = ELEMENT_HANDLE_FILL;
    ctx.fillRect(point.x - half, point.y - half, half * 2, half * 2);
    ctx.strokeRect(point.x - half, point.y - half, half * 2, half * 2);
  }
};

// 画布拖拽预览：不改变实际画布，只画目标框；缩小时把旧画布中将被裁掉的区域压暗
const drawCanvasResizePreview = (ctx, oldW, oldH) => {
  const preview = canvasResizePreview;
  if (!preview) return;
  const renderScale = preview.scale / state.viewScale;
  const x = preview.x;
  const y = preview.y;
  const width = preview.width * renderScale;
  const height = preview.height * renderScale;

  if (preview.width < oldW || preview.height < oldH) {
    const oldA = canvasToOverlay(0, 0);
    const oldB = canvasToOverlay(oldW, oldH);
    const frameA = canvasToOverlay(x, y);
    const frameB = canvasToOverlay(x + width, y + height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(oldA.x, oldA.y, oldB.x - oldA.x, oldB.y - oldA.y);
    ctx.rect(frameA.x, frameA.y, frameB.x - frameA.x, frameB.y - frameA.y);
    ctx.clip('evenodd');
    ctx.fillStyle = 'rgba(6, 9, 15, 0.58)';
    ctx.fillRect(oldA.x, oldA.y, oldB.x - oldA.x, oldB.y - oldA.y);
    ctx.restore();
  }

  drawCanvasEditFrame(ctx, width, height, x, y);
};

const updateOverlay = () => {
  if (!overlayCanvas || !overlayContext || !canvas) return;
  if (!isCreateMode()) {
    // 图像模式下 overlay 完全没用，避免每帧清空整块画布
    if (overlayCanvas.classList.contains('is-hidden')) return;
    overlayCanvas.classList.add('is-hidden');
    overlayContext.setTransform(1, 0, 0, 1, 0, 0);
    overlayContext.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    return;
  }

  overlayCanvas.classList.remove('is-hidden');
  const view = ensureOverlayViewport();
  if (!view) return;
  const ctx = overlayContext;
  ctx.clearRect(0, 0, view.width, view.height);

  const dims = getCanvasDimensions(null);
  if (state.canvasEditMode) {
    if (canvasResizePreview) drawCanvasResizePreview(ctx, dims.width, dims.height);
    else drawCanvasEditFrame(ctx, dims.width, dims.height);
    return;
  }

  const selected = getSelectedElement();
  if (!selected) return;

  if (selected.type === 'gradient') {
    drawGradientGuides(ctx, selected, dims.width, dims.height);
    return;
  }

  const g = getElementHandles(selected, dims.width, dims.height);
  const corners = g.corners.map((corner) => canvasToOverlay(corner.x, corner.y));
  const rotate = canvasToOverlay(g.rotate.x, g.rotate.y);

  ctx.strokeStyle = ELEMENT_ACCENT;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  corners.forEach((corner, index) => {
    if (index === 0) ctx.moveTo(corner.x, corner.y);
    else ctx.lineTo(corner.x, corner.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // 旋转手柄
  const topMid = { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 };
  ctx.beginPath();
  ctx.moveTo(topMid.x, topMid.y);
  ctx.lineTo(rotate.x, rotate.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rotate.x, rotate.y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = ELEMENT_HANDLE_FILL;
  ctx.fill();
  ctx.stroke();

  // 四角 + 四边缩放点
  for (const handle of g.handles) {
    const point = canvasToOverlay(handle.x, handle.y);
    const half = handle.kind === 'corner' ? 5 : 4;
    ctx.fillStyle = ELEMENT_HANDLE_FILL;
    ctx.fillRect(point.x - half, point.y - half, half * 2, half * 2);
    ctx.strokeRect(point.x - half, point.y - half, half * 2, half * 2);
  }

  // 多边形的边数加减手柄
  if (selected.shape === 'polygon') {
    const controls = [
      { point: g.plus, delta: 1 },
      { point: g.minus, delta: -1 }
    ];
    for (const control of controls) {
      const point = canvasToOverlay(control.point.x, control.point.y);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = ELEMENT_HANDLE_FILL;
      ctx.fill();
      ctx.strokeStyle = ELEMENT_ACCENT;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(point.x - 4, point.y);
      ctx.lineTo(point.x + 4, point.y);
      if (control.delta > 0) {
        ctx.moveTo(point.x, point.y - 4);
        ctx.lineTo(point.x, point.y + 4);
      }
      ctx.stroke();
    }
  }
};


// ---- 画布上的选择与变换 ----
let editDrag = null;
let editPointerId = null;
let canvasResizePreview = null;
let canvasEditSnapshot = null;
let canvasScrollDrag = null;
let editDragCursor = 'grabbing';

const canvasPointFromEvent = (event) => {
  const wrap = canvas?.parentElement;
  if (!wrap) return { x: 0, y: 0, scale: 1 };
  const metrics = getViewMetrics(wrap);
  const local = metrics.toLocal(event.clientX, event.clientY);
  return {
    x: (local.x - state.viewX) / state.viewScale,
    y: (local.y - state.viewY) / state.viewScale,
    scale: getEditorScale()
  };
};

const beginCanvasEdit = (event) => {
  if (!isCreateMode()) return false;
  const p = canvasPointFromEvent(event);
  const dims = getCanvasDimensions(null);
  const width = dims.width;
  const height = dims.height;
  const grab = 9 / Math.max(0.05, p.scale);
  const selected = getSelectedElement();

  if (state.canvasEditMode) {
    const handle = getCanvasEditHandles(width, height)
      .find((item) => distanceBetween(p, item) <= grab);
    if (!handle) return false;
    canvasResizePreview = null;
    editDrag = {
      kind: 'canvas-resize',
      sx: handle.sx,
      sy: handle.sy,
      startW: width,
      startH: height,
      startViewX: state.viewX,
      startViewY: state.viewY,
      startScale: state.viewScale
    };
    editDragCursor = getResizeCursor(0, handle.axis, handle.sx, handle.sy);
    return true;
  }

  if (selected) {
    if (selected.type === 'gradient') {
      const handles = getGradientHandles(selected, width, height);
      if (distanceBetween(p, handles.p1) <= grab) {
        editDrag = { kind: 'gradient', id: selected.id, endpoint: 'p1' };
        editDragCursor = 'grabbing';
        return true;
      }
      if (distanceBetween(p, handles.p2) <= grab) {
        editDrag = { kind: 'gradient', id: selected.id, endpoint: 'p2' };
        editDragCursor = 'grabbing';
        return true;
      }
      if (distanceBetween(p, handles.midPoint) <= grab) {
        editDrag = { kind: 'gradient-mid', id: selected.id };
        editDragCursor = 'grabbing';
        return true;
      }
    } else {
      const handles = getElementHandles(selected, width, height);
      if (distanceBetween(p, handles.rotate) <= grab) {
        editDrag = {
          kind: 'rotate',
          id: selected.id,
          startAngle: Math.atan2(p.y - handles.cy, p.x - handles.cx),
          startRotation: selected.rotation
        };
        editDragCursor = 'grabbing';
        return true;
      }
      const resizeHandle = handles.handles.find((handle) => distanceBetween(p, handle) <= grab);
      if (resizeHandle) {
        editDrag = {
          kind: 'resize',
          id: selected.id,
          sx: Math.sign(resizeHandle.lx),
          sy: Math.sign(resizeHandle.ly),
          startX: selected.x,
          startY: selected.y,
          startRx: selected.rx,
          startRy: selected.ry,
          startFontSize: selected.fontSize ?? 0.08,
          startFlipX: selected.flipX ?? false,
          startFlipY: selected.flipY ?? false,
          startRotation: selected.rotation
        };
        editDragCursor = getResizeCursor(selected.rotation, resizeHandle.axis, resizeHandle.lx, resizeHandle.ly);
        return true;
      }
      if (selected.shape === 'polygon') {
        if (distanceBetween(p, handles.plus) <= grab) {
          selected.sides = clamp(selected.sides + 1, ELEMENT_MIN_SIDES, ELEMENT_MAX_SIDES);
          editDragCursor = 'pointer';
          markCreativeContentChanged();
          return true;
        }
        if (distanceBetween(p, handles.minus) <= grab) {
          selected.sides = clamp(selected.sides - 1, ELEMENT_MIN_SIDES, ELEMENT_MAX_SIDES);
          editDragCursor = 'pointer';
          markCreativeContentChanged();
          return true;
        }
      }
    }
  }

  for (let i = state.elements.length - 1; i >= 0; i -= 1) {
    const el = state.elements[i];
    if (el.type !== 'shape' && el.type !== 'text') continue;
    if (hitTestElement(el, p.x, p.y, width, height)) {
      selectElement(el.id);
      editDrag = { kind: 'move', id: el.id, start: p, origin: { x: el.x, y: el.y } };
      editDragCursor = 'grabbing';
      return true;
    }
  }

  if (state.selectedElementId) selectElement(null);
  return false;
};

// 改变画布尺寸时保持已放置元素的像素大小与位置，不让它们跟着画布一起缩放变形
const resizeElementsForCanvasChange = (oldW, oldH, newW, newH, deltaLeft = 0, deltaTop = 0) => {
  if (!isCreateMode() || oldW <= 0 || oldH <= 0 || newW <= 0 || newH <= 0) return;
  if (oldW === newW && oldH === newH && deltaLeft === 0 && deltaTop === 0) return;
  const oldMin = Math.min(oldW, oldH);
  const newMin = Math.min(newW, newH);
  for (const el of state.elements) {
    el.x = (el.x * oldW + deltaLeft) / newW;
    el.y = (el.y * oldH + deltaTop) / newH;
    // 柔边按画布短边归一化，尺寸改变时换算回同样的像素模糊半径
    if (el.softness) el.softness = (el.softness * oldMin) / newMin;
    if (el.type === 'gradient') {
      el.p1 = {
        x: (el.p1.x * oldW + deltaLeft) / newW,
        y: (el.p1.y * oldH + deltaTop) / newH
      };
      el.p2 = {
        x: (el.p2.x * oldW + deltaLeft) / newW,
        y: (el.p2.y * oldH + deltaTop) / newH
      };
    } else if (el.type === 'text') {
      const fontPx = (el.fontSize ?? 0.08) * oldH;
      el.fontSize = fontPx / newH;
      measureTextElement(el, newW, newH);
    } else {
      el.rx = (el.rx * oldW) / newW;
      el.ry = (el.ry * oldH) / newH;
    }
  }
};

const updateCanvasEdit = (event) => {
  if (!editDrag) return;

  // 画布调整模式下拖拽空白处：只平移视图，不修改画布内容
  if (editDrag.kind === 'canvas-pan') {
    const wrap = canvas?.parentElement;
    if (!wrap) return;
    const zoom = getViewMetrics(wrap).zoom;
    state.viewX = editDrag.startViewX + (event.clientX - editDrag.startClientX) / zoom;
    state.viewY = editDrag.startViewY + (event.clientY - editDrag.startClientY) / zoom;
    state.dragChanged = false;
    applyView();
    return;
  }

  state.dragChanged = true;

  if (editDrag.kind === 'canvas-resize') {
    const wrap = canvas?.parentElement;
    if (!wrap) return;
    const metrics = getViewMetrics(wrap);
    const local = metrics.toLocal(event.clientX, event.clientY);
    const { sx, sy, startW, startH, startViewX, startViewY, startScale } = editDrag;
    const scale = startScale;
    const rightScreen = startViewX + startW * scale;
    const bottomScreen = startViewY + startH * scale;
    const centerX = startViewX + (startW * scale) / 2;
    const centerY = startViewY + (startH * scale) / 2;
    const centerBased = event.ctrlKey || event.metaKey;
    const keepRatio = event.shiftKey;
    let newW = startW;
    let newH = startH;
    let viewX = startViewX;
    let viewY = startViewY;

    if (keepRatio) {
      const ratio = startW / startH;
      let factor;
      if (centerBased) {
        if (sx && sy) {
          const vecX = (sx * startW * scale) / 2;
          const vecY = (sy * startH * scale) / 2;
          factor = ((local.x - centerX) * vecX + (local.y - centerY) * vecY)
            / (vecX * vecX + vecY * vecY || 1);
        } else if (sx) {
          factor = (2 * Math.abs(local.x - centerX) / scale) / startW;
        } else {
          factor = (2 * Math.abs(local.y - centerY) / scale) / startH;
        }
      } else if (sx && sy) {
        const anchorScreenX = sx > 0 ? startViewX : rightScreen;
        const anchorScreenY = sy > 0 ? startViewY : bottomScreen;
        const vecX = sx * startW * scale;
        const vecY = sy * startH * scale;
        factor = ((local.x - anchorScreenX) * vecX + (local.y - anchorScreenY) * vecY)
          / (vecX * vecX + vecY * vecY || 1);
      } else if (sx) {
        const candidateW = sx > 0
          ? (local.x - startViewX) / scale
          : (rightScreen - local.x) / scale;
        factor = candidateW / startW;
      } else {
        const candidateH = sy > 0
          ? (local.y - startViewY) / scale
          : (bottomScreen - local.y) / scale;
        factor = candidateH / startH;
      }
      const minFactor = Math.max(ELEMENT_MIN_SIZE / startW, ELEMENT_MIN_SIZE / startH);
      const maxFactor = Math.min(ELEMENT_MAX_SIZE / startW, ELEMENT_MAX_SIZE / startH);
      factor = clamp(factor, minFactor, maxFactor);
      newW = startW * factor;
      newH = startH * factor;
      if (centerBased) {
        viewX = centerX - (newW * scale) / 2;
        viewY = centerY - (newH * scale) / 2;
      } else {
        if (sx > 0) viewX = startViewX;
        else if (sx < 0) viewX = rightScreen - newW * scale;
        else viewX = centerX - (newW * scale) / 2;
        if (sy > 0) viewY = startViewY;
        else if (sy < 0) viewY = bottomScreen - newH * scale;
        else viewY = centerY - (newH * scale) / 2;
      }
    } else if (centerBased) {
      if (sx) {
        newW = clamp((2 * Math.abs(local.x - centerX)) / scale, ELEMENT_MIN_SIZE, ELEMENT_MAX_SIZE);
        viewX = centerX - (newW * scale) / 2;
      }
      if (sy) {
        newH = clamp((2 * Math.abs(local.y - centerY)) / scale, ELEMENT_MIN_SIZE, ELEMENT_MAX_SIZE);
        viewY = centerY - (newH * scale) / 2;
      }
    } else {
      if (sx > 0) {
        newW = clamp((local.x - startViewX) / scale, ELEMENT_MIN_SIZE, ELEMENT_MAX_SIZE);
      } else if (sx < 0) {
        newW = clamp((rightScreen - local.x) / scale, ELEMENT_MIN_SIZE, ELEMENT_MAX_SIZE);
        viewX = rightScreen - newW * scale;
      }
      if (sy > 0) {
        newH = clamp((local.y - startViewY) / scale, ELEMENT_MIN_SIZE, ELEMENT_MAX_SIZE);
      } else if (sy < 0) {
        newH = clamp((bottomScreen - local.y) / scale, ELEMENT_MIN_SIZE, ELEMENT_MAX_SIZE);
        viewY = bottomScreen - newH * scale;
      }
    }

    const nextCanvasW = Math.round(newW);
    const nextCanvasH = Math.round(newH);
    if (nextCanvasW === state.canvasW && nextCanvasH === state.canvasH
      && viewX === state.viewX && viewY === state.viewY) {
      canvasResizePreview = null;
      state.dragChanged = false;
      updateOverlay();
      return;
    }
    // 只记录目标框，不修改实际画布；松手后才应用尺寸和元素位置
    canvasResizePreview = {
      width: nextCanvasW,
      height: nextCanvasH,
      viewX,
      viewY,
      scale,
      x: (viewX - state.viewX) / state.viewScale,
      y: (viewY - state.viewY) / state.viewScale
    };
    updateOverlay();
    return;
  }

  const el = findElement(editDrag.id);
  if (!el) return;
  const p = canvasPointFromEvent(event);
  const dims = getCanvasDimensions(null);
  const width = dims.width;
  const height = dims.height;

  if (editDrag.kind === 'move') {
    el.x = clamp(editDrag.origin.x + (p.x - editDrag.start.x) / width, ELEMENT_POS_MIN, ELEMENT_POS_MAX);
    el.y = clamp(editDrag.origin.y + (p.y - editDrag.start.y) / height, ELEMENT_POS_MIN, ELEMENT_POS_MAX);
  } else if (editDrag.kind === 'rotate') {
    const angle = Math.atan2(p.y - el.y * height, p.x - el.x * width);
    let rotation = editDrag.startRotation + (angle - editDrag.startAngle);
    if (event.shiftKey) rotation = Math.round(rotation / (Math.PI / 12)) * (Math.PI / 12);
    el.rotation = rotation;
  } else if (editDrag.kind === 'resize') {
    const sx = editDrag.sx;
    const sy = editDrag.sy;
    const startCx = editDrag.startX * width;
    const startCy = editDrag.startY * height;
    const startRxPx = Math.max(0.5, editDrag.startRx * width);
    const startRyPx = Math.max(0.5, editDrag.startRy * height);
    const rotation = editDrag.startRotation;
    const dx = p.x - startCx;
    const dy = p.y - startCy;
    const cosInv = Math.cos(-rotation);
    const sinInv = Math.sin(-rotation);
    const localX = dx * cosInv - dy * sinInv;
    const localY = dx * sinInv + dy * cosInv;
    // Ctrl/Cmd：以元素中心为中心；Shift：保持比例
    const centerBased = event.ctrlKey || event.metaKey;
    const keepRatio = event.shiftKey || el.type === 'text';
    // 形状可以一直缩到 0，越过对边后自然镜像；文本仍保留最小字号 8px
    const minRxPx = 0;
    const minRyPx = 0;
    const maxRxPx = 2 * width;
    const maxRyPx = 2 * height;
    const anchorX = -sx * startRxPx;
    const anchorY = -sy * startRyPx;
    let centerLocalX = 0;
    let centerLocalY = 0;

    if (el.type === 'text') {
      const startFontPx = Math.max(1, editDrag.startFontSize * height);
      let rawScale;
      if (centerBased) {
        const vecX = sx * startRxPx;
        const vecY = sy * startRyPx;
        const denom = vecX * vecX + vecY * vecY || 1;
        rawScale = (localX * vecX + localY * vecY) / denom;
      } else {
        const vecX = sx * 2 * startRxPx;
        const vecY = sy * 2 * startRyPx;
        const denom = vecX * vecX + vecY * vecY || 1;
        rawScale = ((localX - anchorX) * vecX + (localY - anchorY) * vecY) / denom;
      }
      const mirrored = rawScale < 0;
      el.fontSize = Math.max(8, startFontPx * Math.abs(rawScale)) / height;
      el.flipX = (editDrag.startFlipX ?? false) !== mirrored;
      el.flipY = (editDrag.startFlipY ?? false) !== mirrored;
      measureTextElement(el, width, height);
      const fontInput = document.querySelector('[data-el-fontsize]');
      if (fontInput) fontInput.value = String(Math.round(el.fontSize * height));
      if (!centerBased) {
        centerLocalX = anchorX + (mirrored ? -sx : sx) * el.rx * width;
        centerLocalY = anchorY + (mirrored ? -sy : sy) * el.ry * height;
      }
    } else {
      let newRxPx = startRxPx;
      let newRyPx = startRyPx;
      let mirrorX = false;
      let mirrorY = false;
      if (keepRatio) {
        let rawScale;
        if (centerBased) {
          if (sx && sy) {
            const vecX = sx * startRxPx;
            const vecY = sy * startRyPx;
            rawScale = (localX * vecX + localY * vecY) / (vecX * vecX + vecY * vecY || 1);
          } else if (sx) {
            rawScale = localX / startRxPx;
          } else {
            rawScale = localY / startRyPx;
          }
        } else {
          if (sx && sy) {
            const vecX = sx * 2 * startRxPx;
            const vecY = sy * 2 * startRyPx;
            rawScale = ((localX - anchorX) * vecX + (localY - anchorY) * vecY) / (vecX * vecX + vecY * vecY || 1);
          } else if (sx) {
            rawScale = ((localX - anchorX) * sx) / (2 * startRxPx);
          } else {
            rawScale = ((localY - anchorY) * sy) / (2 * startRyPx);
          }
          const mirrored = rawScale < 0;
          mirrorX = mirrored;
          mirrorY = mirrored;
        }
        const minScale = Math.max(minRxPx / startRxPx, minRyPx / startRyPx);
        const maxScale = Math.min(maxRxPx / startRxPx, maxRyPx / startRyPx);
        const scale = clamp(Math.abs(rawScale), minScale, maxScale);
        newRxPx = startRxPx * scale;
        newRyPx = startRyPx * scale;
      } else if (centerBased) {
        if (sx) newRxPx = Math.max(minRxPx, Math.abs(localX));
        if (sy) newRyPx = Math.max(minRyPx, Math.abs(localY));
      } else {
        if (sx) {
          const raw = (localX - anchorX) * sx;
          mirrorX = raw < 0;
          newRxPx = Math.max(minRxPx, Math.abs(raw) / 2);
        }
        if (sy) {
          const raw = (localY - anchorY) * sy;
          mirrorY = raw < 0;
          newRyPx = Math.max(minRyPx, Math.abs(raw) / 2);
        }
      }
      newRxPx = clamp(newRxPx, minRxPx, maxRxPx);
      newRyPx = clamp(newRyPx, minRyPx, maxRyPx);
      if (!centerBased) {
        if (sx) centerLocalX = anchorX + (mirrorX ? -sx : sx) * newRxPx;
        if (sy) centerLocalY = anchorY + (mirrorY ? -sy : sy) * newRyPx;
      }
      el.rx = newRxPx / width;
      el.ry = newRyPx / height;
    }

    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    el.x = (startCx + centerLocalX * cosR - centerLocalY * sinR) / width;
    el.y = (startCy + centerLocalX * sinR + centerLocalY * cosR) / height;
  } else if (editDrag.kind === 'gradient') {
    el[editDrag.endpoint] = {
      x: clamp(p.x / width, GRADIENT_POS_MIN, GRADIENT_POS_MAX),
      y: clamp(p.y / height, GRADIENT_POS_MIN, GRADIENT_POS_MAX)
    };
  } else if (editDrag.kind === 'gradient-mid') {
    const p1 = { x: el.p1.x * width, y: el.p1.y * height };
    const p2 = { x: el.p2.x * width, y: el.p2.y * height };
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq > 1) {
      const t = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / lengthSq;
      el.mid = clamp(t, 0.05, 0.95);
    }
  }
  markCreativeContentChanged();
};

const endCanvasEdit = (event) => {
  if (editPointerId === null || event.pointerId !== editPointerId) return false;
  const preview = canvasResizePreview;
  const wasPan = editDrag?.kind === 'canvas-pan';
  const cancelled = event.type === 'pointercancel';
  editPointerId = null;
  editDrag = null;
  canvasResizePreview = null;
  state.draggingElement = false;

  if (wasPan) {
    state.dragChanged = false;
    canvas.parentElement.style.cursor = 'grab';
    return true;
  }

  if (preview && !cancelled) {
    const oldW = state.canvasW;
    const oldH = state.canvasH;
    const deltaLeft = (state.viewX - preview.viewX) / state.viewScale;
    const deltaTop = (state.viewY - preview.viewY) / state.viewScale;
    resizeElementsForCanvasChange(oldW, oldH, preview.width, preview.height, deltaLeft, deltaTop);
    state.canvasW = preview.width;
    state.canvasH = preview.height;
    state.viewX = preview.viewX;
    state.viewY = preview.viewY;
    state.viewScale = preview.scale;
    syncCanvasSizeInputs();
    invalidatePointSets();
    applyView();
    state.dragChanged = false;
    markCreativeContentChanged();
    return true;
  }

  if (cancelled) {
    state.dragChanged = false;
    updateOverlay();
    return true;
  }

  const changed = state.dragChanged;
  state.dragChanged = false;
  if (changed) {
    // 恢复全精度点阵并同步面板最终数值
    markCreativeContentChanged();
  } else {
    updateElementPanel();
  }
  return true;
};

const cloneCanvasEditElements = () => {
  try {
    return typeof structuredClone === 'function'
      ? structuredClone(state.elements)
      : JSON.parse(JSON.stringify(state.elements));
  } catch {
    return JSON.parse(JSON.stringify(state.elements));
  }
};

const setCanvasEditMode = (enabled, options = {}) => {
  if (enabled && !isCreateMode()) return;
  if (state.canvasEditMode === enabled) return;
  const restore = !enabled && options.restore === true && canvasEditSnapshot;
  if (enabled) {
    canvasEditSnapshot = {
      canvasW: state.canvasW,
      canvasH: state.canvasH,
      elements: cloneCanvasEditElements(),
      selectedElementId: state.selectedElementId
    };
  }
  if (restore) {
    state.canvasW = canvasEditSnapshot.canvasW;
    state.canvasH = canvasEditSnapshot.canvasH;
    state.elements = canvasEditSnapshot.elements;
    state.selectedElementId = canvasEditSnapshot.selectedElementId;
    state.creativeRevision += 1;
    state.creativeCanvasSig = '';
    syncCanvasSizeInputs();
    invalidatePointSets();
  }
  state.canvasEditMode = enabled;
  state.draggingElement = false;
  state.dragChanged = false;
  canvasResizePreview = null;
  editDrag = null;
  editPointerId = null;
  document.body.classList.toggle('canvas-edit-mode', enabled);
  const button = document.querySelector('[data-canvas-edit]');
  if (button) {
    button.classList.toggle('is-active', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    button.disabled = enabled;
    button.setAttribute('aria-disabled', String(enabled));
  }
  if (canvas?.parentElement) canvas.parentElement.style.cursor = '';
  if (enabled) {
    selectElement(null);
  } else {
    canvasEditSnapshot = null;
    syncCanvasSizeInputs();
    if (restore) applyView();
    if (restore && state.selectedElementId && findElement(state.selectedElementId)) {
      selectElement(state.selectedElementId);
    } else {
      updateElementPanel();
    }
  }
  markCreativeContentChanged();
};

const confirmCanvasEditMode = () => {
  if (!state.canvasEditMode) return;
  setCanvasEditMode(false);
};

const cancelCanvasEditMode = () => {
  if (!state.canvasEditMode) return;
  setCanvasEditMode(false, { restore: true });
};

// 画布尺寸编辑模式下，Enter 提交，Esc 取消；若正在输入宽高，先提交数值
const flushCanvasSizeInput = () => {
  const active = document.activeElement;
  if (active?.matches?.('[data-canvas-size]')) {
    active.dispatchEvent(new Event('change', { bubbles: true }));
  }
};

const exitCanvasEditByKeyboard = () => {
  flushCanvasSizeInput();
  cancelCanvasEditMode();
};

// 悬停光标：元素/手柄用抓取光标，缩放手柄按朝向显示横竖/对角箭头
const getCanvasHoverCursor = (event) => {
  if (!isCreateMode()) return '';
  const p = canvasPointFromEvent(event);
  const dims = getCanvasDimensions(null);
  const width = dims.width;
  const height = dims.height;
  const grab = 9 / Math.max(0.05, p.scale);
  const selected = getSelectedElement();

  if (state.canvasEditMode) {
    const handle = getCanvasEditHandles(width, height)
      .find((item) => distanceBetween(p, item) <= grab);
    return handle ? getResizeCursor(0, handle.axis, handle.sx, handle.sy) : '';
  }

  if (selected) {
    if (selected.type === 'gradient') {
      const handles = getGradientHandles(selected, width, height);
      if (distanceBetween(p, handles.p1) <= grab
        || distanceBetween(p, handles.p2) <= grab
        || distanceBetween(p, handles.midPoint) <= grab) return 'grab';
    } else {
      const handles = getElementHandles(selected, width, height);
      if (distanceBetween(p, handles.rotate) <= grab) return 'grab';
      const resizeHandle = handles.handles.find((handle) => distanceBetween(p, handle) <= grab);
      if (resizeHandle) {
        return getResizeCursor(selected.rotation, resizeHandle.axis, resizeHandle.lx, resizeHandle.ly);
      }
      if (selected.shape === 'polygon'
        && (distanceBetween(p, handles.plus) <= grab || distanceBetween(p, handles.minus) <= grab)) {
        return 'pointer';
      }
    }
  }

  for (let i = state.elements.length - 1; i >= 0; i -= 1) {
    const el = state.elements[i];
    if (el.type !== 'shape' && el.type !== 'text') continue;
    if (hitTestElement(el, p.x, p.y, width, height)) return 'grab';
  }
  return '';
};

// ---- 元素列表（复用素材列表弹层） ----
const renderElementMenu = () => {
  if (!menuList || !menuCount) return;
  menuCount.textContent = String(state.elements.length);
  const title = document.querySelector('[data-menu-title]');
  if (title) title.textContent = '已放置元素';
  const clearButton = menuFoot?.querySelector('[data-menu-clear]');
  if (clearButton) clearButton.textContent = '清空全部';
  menuList.innerHTML = '';
  menuList.dataset.empty = '暂无元素';

  if (state.elements.length === 0) {
    menuFoot?.setAttribute('hidden', '');
    return;
  }
  menuFoot?.removeAttribute('hidden');

  const dims = getCanvasDimensions(null);
  const dragOver = menuList.dataset.dragOver;
  const dragOverIdx = dragOver ? Number.parseInt(dragOver, 10) : -1;

  state.elements.forEach((el, idx) => {
    if (el.type === 'text') measureTextElement(el, dims.width, dims.height);
    const li = document.createElement('li');
    li.className = 'popover-item' + (el.id === state.selectedElementId ? ' is-active' : '');
    li.setAttribute('role', 'menuitem');
    li.draggable = true;
    li.dataset.index = String(idx);
    if (idx === dragOverIdx) li.classList.add('is-drop-target');

    const thumb = document.createElement('div');
    thumb.className = 'popover-thumb';
    if (el.type === 'gradient') {
      const mid = clamp(el.mid ?? 0.5, 0.05, 0.95) * 100;
      thumb.style.backgroundImage = `linear-gradient(90deg, ${hexToRgba(state.ink, 1)} 0%, ${hexToRgba(state.ink, 0.5)} ${mid}%, transparent 100%)`;
      thumb.style.backgroundColor = 'transparent';
    } else if (el.type === 'text') {
      thumb.classList.add('popover-thumb--text');
      thumb.textContent = 'T';
    } else {
      const level = Math.round(255 * (1 - clamp(el.density ?? 1, 0, 1)));
      thumb.style.backgroundImage = 'none';
      thumb.style.backgroundColor = `rgb(${level}, ${level}, ${level})`;
    }

    const meta = document.createElement('div');
    meta.className = 'popover-meta';
    const name = document.createElement('span');
    name.className = 'popover-name';
    name.textContent = el.name;
    const sub = document.createElement('span');
    sub.className = 'popover-sub';
    const kindTag = document.createElement('span');
    kindTag.className = 'popover-kind popover-kind--image';
    kindTag.textContent = el.type === 'gradient'
      ? '渐变'
      : (el.type === 'text' ? '文本' : (SHAPE_NAMES[el.shape] || '形状'));
    const dimSpan = document.createElement('span');
    dimSpan.className = 'popover-dims';
    dimSpan.textContent = el.type === 'gradient'
      ? '全画布'
      : `${Math.round(el.rx * dims.width * 2)}×${Math.round(el.ry * dims.height * 2)}`;
    sub.append(kindTag, dimSpan);
    meta.append(name, sub);

    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'popover-delete-btn';
    handle.setAttribute('aria-label', `删除 ${el.name}`);
    handle.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21q.512.078 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48 48 0 0 0-3.478-.397m-12 .562q.51-.088 1.022-.165m0 0a48 48 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a52 52 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a49 49 0 0 0-7.5 0"/></svg>';
    handle.addEventListener('click', (event) => {
      event.stopPropagation();
      event.preventDefault();
      const at = state.elements.indexOf(el);
      if (at === -1) return;
      state.elements.splice(at, 1);
      if (state.selectedElementId === el.id) state.selectedElementId = null;
      markCreativeContentChanged();
      renderMenu();
    });

    li.append(thumb, meta, handle);
    li.addEventListener('click', () => {
      selectElement(el.id);
      closeMenu();
    });

    li.addEventListener('dragstart', (event) => {
      li.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(idx));
    });
    li.addEventListener('dragend', () => {
      li.classList.remove('is-dragging');
      menuList.dataset.dragOver = '';
      menuList.querySelectorAll('.popover-item').forEach((item) => item.classList.remove('is-drop-target'));
    });
    li.addEventListener('dragover', (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (menuList.dataset.dragOver !== String(idx)) {
        menuList.dataset.dragOver = String(idx);
        menuList.querySelectorAll('.popover-item').forEach((item, i) => item.classList.toggle('is-drop-target', i === idx));
      }
    });
    li.addEventListener('drop', (event) => {
      event.preventDefault();
      const fromIdx = Number.parseInt(event.dataTransfer.getData('text/plain'), 10);
      if (Number.isNaN(fromIdx) || fromIdx === idx) return;
      const [moved] = state.elements.splice(fromIdx, 1);
      state.elements.splice(idx, 0, moved);
      normalizeElementOrder();
      markCreativeContentChanged();
    });

    menuList.appendChild(li);
  });
};

// ---- 模式切换 ----
const syncCanvasSizeInputs = () => {
  document.querySelectorAll('[data-canvas-size]').forEach((input) => {
    input.value = String(input.dataset.canvasSize === 'w' ? state.canvasW : state.canvasH);
  });
};

const syncCreateColorInputs = () => {
  document.querySelectorAll('[data-create-color]').forEach((input) => {
    input.value = input.dataset.createColor === 'ink' ? state.ink : state.paper;
  });
};

const syncModeUi = () => {
  const create = isCreateMode();
  document.body.classList.toggle('mode-create', create);
  document.body.classList.toggle('mode-image', !create);

  document.querySelectorAll('[data-mode-switch]').forEach((btn) => {
    const active = btn.dataset.modeSwitch === state.mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  const tabsBar = document.querySelector('.panel-tabs');
  if (tabsBar) tabsBar.style.display = (!create && state.experimental) ? '' : 'none';
  if (create) switchPanelTab('static');
  if (canvas) {
    canvas.setAttribute('aria-label', create ? '创造模式的点阵半调画布' : '导入图像转换后的点阵半调预览');
  }

  updateSwatchAvailability();
  setPanelDisabled(!create && state.sources.length === 0);
  syncCreateColorInputs();
};

const applyMode = (mode) => {
  state.mode = mode;
  state.activeIndex = 0;
  state.selectedElementId = null;
  state.playing = false;
  state.exportStatus = '';
  if (state.canvasEditMode) {
    state.canvasEditMode = false;
    document.body.classList.remove('canvas-edit-mode');
    const canvasEditButton = document.querySelector('[data-canvas-edit]');
    canvasEditButton?.classList.remove('is-active');
    canvasEditButton?.setAttribute('aria-pressed', 'false');
  }
  setMediaPlayback(false);
  if (mode === 'image') {
    state.creativeCanvas = null;
    state.creativeCanvasSig = '';
  }

  if (mode === 'create') {
    // 创造模式固定纯色，且不提供反相
    if (state.colorMode === 'gradient') state.colorMode = 'pure';
    state.invert = false;
  }
  colorModeButtons.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.colorMode === state.colorMode));

  invalidatePointSets();
  syncModeUi();
  window._syncControlsFromState?.();
  syncCanvasSizeInputs();
  syncCreateColorInputs();
  resetView();
  updatePlayButton();
  updateElementPanel();
  updateOverlay();
  renderMenu();
  render();
};

const switchMode = async (mode) => {
  if (mode === state.mode) return;
  const dirty = isCreateMode() ? state.elements.length > 0 : state.sources.length > 0;
  if (dirty) {
    const ok = await showConfirm('切换模式后，当前画布的内容会被清空，确定切换吗？', {
      title: '切换模式',
      danger: true
    });
    if (!ok) {
      syncModeUi();
      return;
    }
    if (isCreateMode()) {
      state.elements = [];
      state.selectedElementId = null;
      state.creativeRevision += 1;
      state.creativeCanvas = null;
      state.creativeCanvasSig = '';
    } else {
      setMediaPlayback(false);
      clearObjectUrls();
      state.sources = [];
      state.playing = false;
    }
    state.pointSets = [];
    state.pointSetSignature = '';
  }
  applyMode(mode);
};

// ==================== 动态素材检测与媒体控制 ====================
const isDynamicSource = (item) => item?.dynamic === true;
// 当前正在预览的素材是否是视频/GIF；只有它需要逐帧重绘
const isActiveDynamic = () => isDynamicSource(state.sources[state.activeIndex]);

const setMediaPlayback = (playing) => {
  state.sources.forEach((item) => {
    if (item.kind === 'video') {
      if (playing) item.source.play().catch(() => {});
      else item.source.pause();
    } else if (item.kind === 'gif' && item.animator) {
      if (playing) item.animator.start();
      else item.animator.stop();
    }
  });
};

// 离屏 DOM 容器：用于挂载 video / gif canvas（1px 大，不可见）
const ensureMediaStage = () => {
  if (mediaStage || !document.body) return mediaStage;

  mediaStage = document.createElement('div');
  mediaStage.setAttribute('aria-hidden', 'true');
  Object.assign(mediaStage.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    opacity: '0',
    pointerEvents: 'none'
  });
  document.body.appendChild(mediaStage);
  return mediaStage;
};

const appendMediaElement = (element) => {
  const stage = ensureMediaStage();
  if (!stage || element.parentNode === stage) return;
  Object.assign(element.style, {
    width: '1px',
    height: '1px',
    opacity: '0'
  });
  stage.appendChild(element);
};

const clearObjectUrls = () => {
  state.sources.forEach((item) => {
    if (item.kind === 'gif') item.animator?.stop?.();
  });
  // 素材上记录的 URL 与总表可能有重复，用 Set 去重后再统一回收
  const urls = new Set(state.objectUrls);
  state.sources.forEach((item) => {
    if (item.objectUrl) urls.add(item.objectUrl);
  });
  urls.forEach((url) => URL.revokeObjectURL(url));
  state.objectUrls = [];
  if (mediaStage) mediaStage.replaceChildren();
};

// ==================== 默认 Demo 素材 ====================
const DEMO_SOURCES = [
  { name: '蓝色大肥鱼.webp', src: 'assets/demo/DS.webp' }
];

const loadDemoImage = ({ name, src }) => new Promise((resolve, reject) => {
  const image = new Image();
  image.decoding = 'async';
  image.addEventListener('load', () => {
    resolve({ source: image, name, kind: 'image', dynamic: false });
  }, { once: true });
  image.addEventListener('error', () => {
    reject(new Error(`Unable to load demo image: ${src}`));
  }, { once: true });
  image.src = src;
});

const loadDemoSources = async () => {
  try {
    state.sources = await Promise.all(DEMO_SOURCES.map(loadDemoImage));
    state.activeIndex = 0;
    invalidatePointSets();
    updatePlayButton();
    renderMenu();
    setPanelDisabled(false);
    resetView();
    render();
    // 首屏布局尚未稳定时，等两帧后再按真实视口适配一次，避免图像首次加载后不可见
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (isCreateMode() || state.sources.length === 0) return;
        resetView();
        render();
      });
    });
    if (state.playing) requestRenderLoop();
  } catch (error) {
    console.warn(error);
    state.playing = false;
    updatePlayButton();
    setPanelDisabled(true);
    if (caption) setCaption('默认样张加载失败，请上传素材。');
  }
};

// ==================== UI 同步 ====================
// 将 state 中各参数值实时显示到面板上的数值标签
const updateOutputs = () => {
  if (outputs.step) outputs.step.textContent = String(23 - state.step);
  if (outputs.scale) outputs.scale.textContent = state.scale.toFixed(2);
  if (outputs.sizeWeight) outputs.sizeWeight.textContent = state.sizeWeight.toFixed(2);
  if (outputs.markRotation) outputs.markRotation.textContent = `${state.markRotation}°`;
  if (outputs.rotation) outputs.rotation.textContent = `${state.rotation}°`;
  if (outputs.threshold) outputs.threshold.textContent = state.threshold.toFixed(2);
  if (outputs.contrast) outputs.contrast.textContent = state.contrast.toFixed(2);
  if (outputs.detail) outputs.detail.textContent = state.detail.toFixed(2);
  if (outputs.highlightDetail) outputs.highlightDetail.textContent = state.highlightDetail.toFixed(2);
  if (outputs.canvasRes) outputs.canvasRes.textContent = String(state.canvasRes);
};

// 是否满足动画播放条件（当前预览的是视频/GIF 素材）
const isPlayable = () => isActiveDynamic();

// 更新播放按钮的可见性 + 图标
const updatePlayButton = () => {
  if (!playButton) return;
  const show = isPlayable();
  playButton.hidden = !show;
  if (!show && state.playing) {
    state.playing = false;
    setMediaPlayback(false);
  }
  const label = state.playing ? '暂停预览' : '播放预览';
  playButton.setAttribute('aria-label', label);
  playButton.setAttribute('title', label);
  playButton.classList.toggle('playing', state.playing);
};

// ==================== 素材管理 ====================
const removeSource = (idx) => {
  if (idx < 0 || idx >= state.sources.length) return;
  const removed = state.sources.splice(idx, 1)[0];
  state.pointSets.splice(idx, 1);
  if (removed?.kind === 'gif') removed.animator?.stop?.();
  if (removed?.kind === 'video' && removed.source) {
    try { removed.source.pause?.(); } catch {}
    try { removed.source.remove?.(); } catch {}
  }
  if (removed?.objectUrl) {
    URL.revokeObjectURL(removed.objectUrl);
    const urlIndex = state.objectUrls.indexOf(removed.objectUrl);
    if (urlIndex !== -1) state.objectUrls.splice(urlIndex, 1);
  }
  if (removed?.kind === 'gif' && removed.source?.parentNode) removed.source.remove();

  if (state.sources.length === 0) {
    state.activeIndex = 0;
    state.playing = false;
    clearCanvas();
  } else if (state.activeIndex >= state.sources.length) {
    state.activeIndex = state.sources.length - 1;
  } else if (state.activeIndex > idx) {
    state.activeIndex -= 1;
  }

  updatePlayButton();
  invalidatePointSets();
  renderMenu();
  // syncControlsFromState 定义在初始化块内，这里通过导出的钩子调用
  window._syncControlsFromState?.();
  if (state.sources.length === 0) setPanelDisabled(true);
  render();
};

// 素材列表弹层渲染（含缩略图、拖拽排序、删除按钮）
const renderMenu = () => {
  if (!menuList || !menuCount) return;
  if (isCreateMode()) {
    renderElementMenu();
    return;
  }
  const title = document.querySelector('[data-menu-title]');
  if (title) title.textContent = '已加载素材';
  const clearButton = menuFoot?.querySelector('[data-menu-clear]');
  if (clearButton) clearButton.textContent = '清空全部';
  const count = state.sources.length;
  menuCount.textContent = String(count);

  const dragOver = menuList.dataset.dragOver;
  const dragOverIdx = dragOver ? Number.parseInt(dragOver, 10) : -1;

  menuList.innerHTML = '';
  menuList.dataset.empty = '暂无素材';

  if (count === 0) {
    menuFoot?.setAttribute('hidden', '');
    return;
  }

  menuFoot?.removeAttribute('hidden');

  state.sources.forEach((item, idx) => {
    const li = document.createElement('li');
    li.className = 'popover-item' + (idx === state.activeIndex ? ' is-active' : '');
    li.setAttribute('role', 'menuitem');
    li.draggable = true;
    li.dataset.index = String(idx);
    if (idx === dragOverIdx) li.classList.add('is-drop-target');

    const thumb = document.createElement('div');
    thumb.className = 'popover-thumb';
    // 图像/视频有 src 可直接当缩略图；GIF 的 source 是 canvas，取一帧转成 dataURL 并缓存
    let thumbUrl = item.source?.src || '';
    if (!thumbUrl && item.kind === 'gif') {
      if (!item.thumbUrl) {
        try { item.thumbUrl = item.source.toDataURL('image/png'); } catch (_) {}
      }
      thumbUrl = item.thumbUrl || '';
    }
    if (thumbUrl) thumb.style.backgroundImage = `url("${thumbUrl}")`;

    const meta = document.createElement('div');
    meta.className = 'popover-meta';
    const name = document.createElement('span');
    name.className = 'popover-name';
    name.textContent = item.name || `素材 ${idx + 1}`;
    const sub = document.createElement('span');
    sub.className = 'popover-sub';
    const kindLabel = item.kind === 'video' ? '视频' : item.kind === 'gif' ? 'GIF' : '图像';
    const kindTag = document.createElement('span');
    kindTag.className = `popover-kind popover-kind--${item.kind === 'video' ? 'video' : item.kind === 'gif' ? 'gif' : 'image'}`;
    kindTag.textContent = kindLabel;
    sub.appendChild(kindTag);
    const dims = (() => {
      const w = item.source?.naturalWidth || item.source?.videoWidth || (item.kind === 'gif' ? item.source?.width : 0);
      const h = item.source?.naturalHeight || item.source?.videoHeight || (item.kind === 'gif' ? item.source?.height : 0);
      return w && h ? `${w}×${h}` : '';
    })();
    if (dims) {
      const dimSpan = document.createElement('span');
      dimSpan.className = 'popover-dims';
      dimSpan.textContent = dims;
      sub.appendChild(dimSpan);
    }
    meta.append(name, sub);

    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'popover-delete-btn';
    handle.setAttribute('aria-label', `删除 ${item.name}`);
    handle.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21q.512.078 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48 48 0 0 0-3.478-.397m-12 .562q.51-.088 1.022-.165m0 0a48 48 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a52 52 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a49 49 0 0 0-7.5 0"/></svg>';
    handle.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      removeSource(idx);
    });

    li.append(thumb, meta, handle);
    li.addEventListener('click', () => {
      if (state.activeIndex !== idx) {
        state.activeIndex = idx;
        invalidatePointSets();
        updatePlayButton();
        render();
        renderMenu();
      }
      closeMenu();
    });

    li.addEventListener('dragstart', (e) => {
      li.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(idx));
    });

    li.addEventListener('dragend', () => {
      li.classList.remove('is-dragging');
      menuList.dataset.dragOver = '';
      const items = menuList.querySelectorAll('.popover-item');
      items.forEach((el) => el.classList.remove('is-drop-target'));
    });

    li.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (menuList.dataset.dragOver !== String(idx)) {
        menuList.dataset.dragOver = String(idx);
        const items = menuList.querySelectorAll('.popover-item');
        items.forEach((el, i) => el.classList.toggle('is-drop-target', i === idx));
      }
    });

    li.addEventListener('drop', (e) => {
      e.preventDefault();
      const fromIdx = Number.parseInt(e.dataTransfer.getData('text/plain'), 10);
      const toIdx = idx;
      if (Number.isNaN(fromIdx) || fromIdx === toIdx) return;

      const [moved] = state.sources.splice(fromIdx, 1);
      state.sources.splice(toIdx, 0, moved);

      if (state.activeIndex === fromIdx) {
        state.activeIndex = toIdx;
      } else if (fromIdx < state.activeIndex && toIdx >= state.activeIndex) {
        state.activeIndex -= 1;
      } else if (fromIdx > state.activeIndex && toIdx <= state.activeIndex) {
        state.activeIndex += 1;
      }

      invalidatePointSets();
      render();
      renderMenu();
    });

    menuList.appendChild(li);
  });
};

// ==================== 弹层控制 ====================
let popoverBackdrop = null;
const showPopoverBackdrop = () => {
  if (popoverBackdrop) return;
  popoverBackdrop = document.createElement('div');
  popoverBackdrop.className = 'popover-backdrop';
  document.body.appendChild(popoverBackdrop);
};
const hidePopoverBackdrop = () => {
  if (!popoverBackdrop) return;
  popoverBackdrop.remove();
  popoverBackdrop = null;
};

// 通用弹层开合：主菜单 / 导出菜单 / 工具菜单共用同一套过渡与 aria 处理
const createPopover = (popover, toggle) => {
  if (!popover || !toggle) {
    return { open() {}, close() {}, toggle() {}, isOpen: () => false };
  }
  const open = () => {
    popover.removeAttribute('hidden');
    popover.classList.remove('is-closing');
    requestAnimationFrame(() => popover.classList.add('is-open'));
    toggle.setAttribute('aria-expanded', 'true');
  };
  const close = () => {
    popover.classList.remove('is-open');
    popover.classList.add('is-closing');
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      popover.removeEventListener('transitionend', onEnd);
      if (!popover.classList.contains('is-open')) {
        popover.setAttribute('hidden', '');
        popover.classList.remove('is-closing');
      }
    };
    const onEnd = () => settle();
    popover.addEventListener('transitionend', onEnd);
    // 过渡被禁用（prefers-reduced-motion）时 transitionend 不会触发，兜底收尾
    window.setTimeout(settle, 300);
    toggle.setAttribute('aria-expanded', 'false');
  };
  return { open, close, isOpen: () => !popover.hasAttribute('hidden'), toggle: () => (popover.hasAttribute('hidden') ? open() : close()) };
};

const menuController = createPopover(menuPopover, menuToggle);

const openMenu = () => {
  renderMenu();
  showPopoverBackdrop();
  menuController.open();
};

const closeMenu = () => {
  hidePopoverBackdrop();
  menuController.close();
};

const toggleMenu = () => {
  if (!menuPopover) return;
  if (menuPopover.hasAttribute('hidden')) openMenu();
  else closeMenu();
};

const controlPanel = document.querySelector('[data-panel]');

const setPanelDisabled = (disabled) => {
  if (!controlPanel) return;
  controlPanel.classList.toggle('is-disabled', disabled);
  controlPanel.querySelectorAll('button, input, select, textarea').forEach((el) => {
    if (el.closest('.popover-list')) return;
    el.disabled = disabled;
  });
  if (!disabled) updateSwatchAvailability();
};

// 通用确认对话框（Promise 风格，点击确定 resolve true，取消 resolve false）
const showConfirm = (message, opts = {}) => new Promise((resolve) => {
  const { title = '确认', danger = false, critical = false } = opts;
  const overlay = document.createElement('div');
  let overlayClass = 'confirm-overlay';
  if (critical) overlayClass += ' is-danger is-critical';
  else if (danger) overlayClass += ' is-danger';
  overlay.className = overlayClass;
  overlay.innerHTML = `
    <div class="confirm-dialog" role="dialog" aria-modal="true">
      <div class="confirm-title">${title}</div>
      <div class="confirm-body">${message}</div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-ghost" data-cancel>取消</button>
        <button type="button" class="btn btn-primary" data-ok>确定</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-visible'));
  const ok = overlay.querySelector('[data-ok]');
  const cancel = overlay.querySelector('[data-cancel]');
  let settled = false;
  const cleanup = (result) => {
    if (settled) return;
    settled = true;
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.remove('is-visible');
    setTimeout(() => { overlay.remove(); resolve(result); }, 300);
  };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    // 用捕获阶段拦下 Esc，避免把后面的设置/关于弹窗一起关掉
    e.stopPropagation();
    cleanup(false);
  };
  document.addEventListener('keydown', onKey, true);
  ok.addEventListener('click', () => cleanup(true));
  cancel.addEventListener('click', () => cleanup(false));
});

const APP_VERSION = 'build 5210';

// 单按钮提示弹窗（权限被拒绝等）
const showAlert = (message, title = '提示') => new Promise((resolve) => {
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="confirm-dialog" role="alertdialog" aria-modal="true">
      <div class="confirm-title">${title}</div>
      <div class="confirm-body">${message}</div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary" data-alert-ok>好</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const okButton = overlay.querySelector('[data-alert-ok]');
  // 用同字号的“确定”按钮实测宽度，保证单字按钮与两字按钮等宽
  const measureButton = document.createElement('button');
  measureButton.type = 'button';
  measureButton.className = 'btn btn-primary';
  measureButton.textContent = '确定';
  measureButton.setAttribute('aria-hidden', 'true');
  measureButton.style.cssText = 'visibility:hidden;pointer-events:none;';
  okButton.parentElement.appendChild(measureButton);
  const minWidth = measureButton.offsetWidth;
  measureButton.remove();
  if (minWidth > 0) okButton.style.minWidth = `${minWidth}px`;
  requestAnimationFrame(() => overlay.classList.add('is-visible'));
  let settled = false;
  const close = () => {
    if (settled) return;
    settled = true;
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.remove('is-visible');
    setTimeout(() => { overlay.remove(); resolve(); }, 300);
  };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    close();
  };
  document.addEventListener('keydown', onKey, true);
  okButton.addEventListener('click', close);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });
});

const showFontPermissionDenied = () => {
  setFontLoadButtonHidden(false);
  if (fontPermissionDeniedDialogOpen) return;
  fontPermissionDeniedDialogOpen = true;
  void showAlert(
    '访问本机字体权限已被手动拒绝。<br>请在浏览器设置中的 “隐私”（或权限）相关设置中，允许本站的字体访问权限。',
    '权限被拒绝'
  ).then(() => { fontPermissionDeniedDialogOpen = false; });
};

// 关于对话框
const showAbout = () => {
  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay is-about';
  overlay.innerHTML = `
    <div class="confirm-dialog about-dialog" role="dialog" aria-modal="true">
      <div class="about-header">
        <div class="about-logo" aria-hidden="true">
          <svg width="56" height="56" viewBox="0 0 200 200" fill="currentColor"><g><circle cx="15.85" cy="23.69" r="13.07"/><circle cx="15.85" cy="50.29" r="11.9"/><circle cx="15.85" cy="76.89" r="10.74"/><circle cx="15.85" cy="103.49" r="9.58"/><circle cx="15.85" cy="130.09" r="8.41"/><circle cx="15.85" cy="156.69" r="7.25"/><circle cx="15.85" cy="183.29" r="6.09"/></g><g><circle cx="49.51" cy="23.69" r="13.07"/><circle cx="49.51" cy="50.29" r="11.9"/><circle cx="49.51" cy="76.89" r="10.74"/><circle cx="49.51" cy="103.49" r="9.58"/><circle cx="49.51" cy="130.09" r="8.41"/><circle cx="49.51" cy="156.69" r="7.25"/><circle cx="49.51" cy="183.29" r="6.09"/></g><g><circle cx="83.17" cy="23.69" r="13.07"/><circle cx="83.17" cy="50.29" r="11.9"/><circle cx="83.17" cy="76.89" r="10.74"/><circle cx="83.17" cy="103.49" r="9.58"/><circle cx="83.17" cy="130.09" r="8.41"/><circle cx="83.17" cy="156.69" r="7.25"/><circle cx="83.17" cy="183.29" r="6.09"/></g><g><circle cx="116.83" cy="23.69" r="13.07"/><circle cx="116.83" cy="50.29" r="11.9"/><circle cx="116.83" cy="76.89" r="10.74"/><circle cx="116.83" cy="103.49" r="9.58"/><circle cx="116.83" cy="130.09" r="8.41"/><circle cx="116.83" cy="156.69" r="7.25"/><circle cx="116.83" cy="183.29" r="6.09"/></g><g><circle cx="150.49" cy="23.69" r="13.07"/><circle cx="150.49" cy="50.29" r="11.9"/><circle cx="150.49" cy="76.89" r="10.74"/><circle cx="150.49" cy="103.49" r="9.58"/><circle cx="150.49" cy="130.09" r="8.41"/><circle cx="150.49" cy="156.69" r="7.25"/><circle cx="150.49" cy="183.29" r="6.09"/></g><g><circle cx="184.15" cy="23.69" r="13.07"/><circle cx="184.15" cy="50.29" r="11.9"/><circle cx="184.15" cy="76.89" r="10.74"/><circle cx="184.15" cy="103.49" r="9.58"/><circle cx="184.15" cy="130.09" r="8.41"/><circle cx="184.15" cy="156.69" r="7.25"/><circle cx="184.15" cy="183.29" r="6.09"/></g></svg>
        </div>
        <div class="about-text">
          <div class="about-name">半调工厂</div>
          <div class="about-en">Halftone Factory</div>
          <div class="about-version">版本：${APP_VERSION}</div>
        </div>
      </div>
      <div class="about-credits">
        <div>本开源项目采用 <a href="https://github.com/AomiRaku/Halftone-Factory/blob/main/LICENSE" target="_blank" rel="noopener">Apache 2.0 协议</a></div>
        <div>Made with ♥ By 羽梦千景 Raku Inkyetta</div>
      </div>
      <div class="confirm-actions">
        <a href="https://github.com/AomiRaku/Halftone-Factory" target="_blank" rel="noopener" class="btn btn-link">在 GitHub 查看</a>
        <button type="button" class="btn btn-primary" data-about-done>完成</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-visible'));
  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.classList.remove('is-visible');
    setTimeout(() => overlay.remove(), 300);
  };
  overlay.querySelector('[data-about-done]').addEventListener('click', close);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
};

// ==================== 参数重置 ====================
const resetStaticParams = () => {
  state.shape = 'dot';
  state.colorMode = 'pure';
  state.step = 11;
  state.scale = 1;
  state.sizeWeight = 1;
  state.markRotation = 0;
  state.rotation = 0;
  state.threshold = 0;
  state.contrast = 1.2;
  state.detail = 0.5;
  state.highlightDetail = 0.5;
  state.shadowInk = '#23322d';
  state.midInk = '#2fb69a';
  state.highlightInk = '#e7e4d8';
  state.texture = false;
  state.invert = false;
  state.allowTransparency = false;
  state.canvasBase = 'width';
  state.canvasRes = 1000;
  state.canvasPadding = false;
  if (isCreateMode()) {
    // 创造模式的画布 section（尺寸/颜色/背景/透明）不参与重置
    state.creativeRevision += 1;
    state.creativeCanvasSig = '';
  } else {
    state.ink = '#7c4c09';
    state.paper = '#f7f3ec';
    state.transparent = false;
  }
  window._syncControlsFromState?.();
  invalidatePointSets();
  window._scheduleRender?.();
};

// ==================== 面板 Tab 切换（静态 / 动态） ====================
let _panelTabs = null;
let _panelSections = null;
let _panelNotice = null;

const initPanelTabRefs = () => {
  _panelTabs = document.querySelectorAll('.panel-tab');
  _panelSections = document.querySelectorAll('.panel-section');
  _panelNotice = document.querySelector('[data-notice]');
};

const switchPanelTab = (target) => {
  if (!_panelTabs) initPanelTabRefs();
  _panelTabs.forEach((t) => {
    const active = t.dataset.panelTab === target;
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  _panelSections.forEach((sec) => {
    if (!sec.dataset.tab) return;
    sec.style.display = sec.dataset.tab === target ? '' : 'none';
  });
  if (_panelNotice) _panelNotice.style.display = target === 'dynamic' ? '' : 'none';
  // 动态页只有视频导入与导出按钮，没有可重置的参数
  const resetButton = document.querySelector('[data-reset-params]');
  if (resetButton) resetButton.hidden = target === 'dynamic';
};

const setExperimentalEnabled = (enabled) => {
  state.experimental = enabled;
  saveSettingsToStorage();
  const tabsBar = document.querySelector('.panel-tabs');
  if (tabsBar) tabsBar.style.display = (enabled && !isCreateMode()) ? '' : 'none';
  if (!enabled) switchPanelTab('static');
};

const applySliderAntiMistouch = () => {
  const active = window.matchMedia('(max-width: 640px)').matches || state.sliderAntiMistouch;
  document.body.classList.toggle('slider-anti-mistouch', active);
};

// 设置对话框
const showSettings = () => {
  const sliderForcedOn = window.matchMedia('(max-width: 640px)').matches;

  const overlay = document.createElement('div');
  overlay.className = 'confirm-overlay is-about';
  overlay.innerHTML = `
    <div class="confirm-dialog about-dialog settings-dialog" role="dialog" aria-modal="true">
      <div class="settings-title">设置</div>
      <div class="confirm-body">
        <label class="toggle toggle-sm">
          <input type="checkbox" data-setting-load-demo>
          <span class="toggle-track"><span class="toggle-thumb"></span></span>
          <span class="toggle-label">启动时加载示例素材</span>
        </label>

        <div class="settings-divider"></div>

        <div class="settings-mode-row">
          <span class="settings-mode-label">启动时的模式</span>
          <div class="settings-radio-group" role="radiogroup" aria-label="启动时的模式">
            <label class="settings-radio">
              <input type="radio" name="setting-start-mode" value="image" data-setting-start-mode>
              <span>图像</span>
            </label>
            <label class="settings-radio">
              <input type="radio" name="setting-start-mode" value="create" data-setting-start-mode>
              <span>创造</span>
            </label>
          </div>
        </div>

        <div class="settings-divider"></div>

        <label class="toggle toggle-sm">
          <input type="checkbox" data-setting-slider-anti-mistouch${sliderForcedOn ? ' disabled' : ''}>
          <span class="toggle-track"><span class="toggle-thumb"></span></span>
          <span class="toggle-label">滑块防误触</span>
        </label>
        <div class="setting-desc">开启后，滑块将在二级页面调整，避免 Pad 等触屏设备上滑动时误触滑块。手机端强制开启。</div>

        <div class="settings-divider"></div>

        <button type="button" class="settings-advanced-toggle" data-settings-advanced aria-expanded="false" aria-controls="settings-advanced-body">
          <span>高级选项</span>
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4,6 8,10 12,6"/></svg>
        </button>

        <div class="settings-advanced-body" id="settings-advanced-body" data-settings-advanced-body hidden>
          <label class="toggle toggle-sm">
            <input type="checkbox" data-setting-experimental>
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
            <span class="toggle-label">启用实验性功能</span>
          </label>
          <div class="setting-desc">实验性功能为开发未完善的测试功能，可能存在大bug、卡顿和性能问题等，仅供体验。</div>

          <div class="settings-divider"></div>

          <button type="button" class="settings-action-btn" data-settings-reset>
            <span class="settings-action-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19.933 13.041a8 8 0 1 1-9.925-8.788c3.899-1 7.935 1.007 9.425 4.747"/><path d="M20 4v5h-5"/></svg>
            </span>
            <span class="toggle-label">初始化设置</span>
          </button>
          <div class="setting-desc">清除本地存储的配置。</div>
        </div>
      </div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary" data-settings-done>关闭</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-visible'));

  const expToggle = overlay.querySelector('[data-setting-experimental]');
  expToggle.checked = state.experimental;
  expToggle.addEventListener('change', async () => {
    if (expToggle.checked) {
      const ok = await showConfirm(
        '这些功能不在常规维护和适配范围内。开启后，可能出现大Bug 、卡顿和性能问题。是否确认开启？',
        { title: '开启实验性功能', critical: true }
      );
      if (!ok) {
        expToggle.checked = false;
        return;
      }
    }
    setExperimentalEnabled(expToggle.checked);
  });

  const sliderToggle = overlay.querySelector('[data-setting-slider-anti-mistouch]');
  sliderToggle.checked = sliderForcedOn || state.sliderAntiMistouch;
  sliderToggle.addEventListener('change', () => {
    state.sliderAntiMistouch = sliderToggle.checked;
    saveSettingsToStorage();
    applySliderAntiMistouch();
  });

  const demoToggle = overlay.querySelector('[data-setting-load-demo]');
  demoToggle.checked = state.loadDemoOnStart;
  demoToggle.addEventListener('change', () => {
    state.loadDemoOnStart = demoToggle.checked;
    saveSettingsToStorage();
  });

  const startModeRadios = [...overlay.querySelectorAll('[data-setting-start-mode]')];
  startModeRadios.forEach((radio) => {
    radio.checked = radio.value === state.startMode;
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      state.startMode = radio.value === 'create' ? 'create' : 'image';
      saveSettingsToStorage();
    });
  });

  // 高级选项：默认折叠，展开状态不持久化
  const advancedBtn = overlay.querySelector('[data-settings-advanced]');
  const advancedBody = overlay.querySelector('[data-settings-advanced-body]');
  advancedBtn?.addEventListener('click', () => {
    const expanded = advancedBtn.getAttribute('aria-expanded') === 'true';
    advancedBtn.setAttribute('aria-expanded', String(!expanded));
    if (advancedBody) advancedBody.hidden = expanded;
  });

  const resetBtn = overlay.querySelector('[data-settings-reset]');
  resetBtn?.addEventListener('click', async () => {
    const ok = await showConfirm(
      '确定要清除全部本地存储数据吗？所有设置将恢复为默认值，同时已导入的素材将被清空。',
      { title: '初始化设置', critical: true }
    );
    if (!ok) return;
    try {
      localStorage.clear();
    } catch (_) {}
    // 直接重置内存状态后刷新页面；这里不要再写回存储，否则刚清掉的数据又被写回去
    state.experimental = false;
    state.sliderAntiMistouch = false;
    state.loadDemoOnStart = true;
    state.startMode = 'image';
    location.reload();
  });

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.classList.remove('is-visible');
    setTimeout(() => overlay.remove(), 300);
  };
  overlay.querySelector('[data-settings-done]').addEventListener('click', close);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
};

// ==================== 画布清空 ====================
const clearCanvas = () => {
  if (!canvas || !context) return;
  // 清空前先复位变换，否则按上一次的缩放比例清不干净
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.restore();
};

// ==================== 图像适配 ====================
// 按 contain 策略计算 source 在目标矩形中的位置和尺寸（居中）
const getFit = (source, width, height) => {
  const sourceRatio = getSourceWidth(source) / getSourceHeight(source);
  const targetRatio = width / height;
  const drawWidth = sourceRatio > targetRatio ? width : height * sourceRatio;
  const drawHeight = sourceRatio > targetRatio ? width / sourceRatio : height;

  return {
    x: (width - drawWidth) * 0.5,
    y: (height - drawHeight) * 0.5,
    width: drawWidth,
    height: drawHeight
  };
};

// ==================== 点集签名 ====================
// 用于检测参数是否变化：相同签名时可复用上一次的点集，避免重算
const getPointSetSignature = (width, height, offsetX = 0, offsetY = 0) => [
  state.mode,
  width,
  height,
  offsetX,
  offsetY,
  state.step,
  state.rotation,
  state.threshold,
  state.contrast,
  state.detail,
  state.highlightDetail,
  state.invert,
  state.paper,
  state.transparent,
  state.mode === 'create' ? state.creativeRevision : '',
  state.sources.map((item) => item.name).join('|')
].join(':');

// ==================== 半调核心：构建点集 ====================
// 降采样 → 读取像素亮度 → 计算强度（含阈值/对比/暗部/亮部细节曲线） → 旋转
const buildPointSet = (source, width, height, offsetX = 0, offsetY = 0) => {
  // 拖拽期间也不降低点阵密度，保持与松手后完全一致的波点外观
  const step = state.step;
  const columns = Math.ceil(width / step);
  const rows = Math.ceil(height / step);
  const centerX = width * 0.5;
  const centerY = height * 0.5;
  const points = [];

  // 1) 创造模式的源图已经是采样网格的 2 倍，直接按 2×2 像素块平均采样，
  // 省掉整张源图的高质量缩小；图像模式仍走原来的高质量缩放。
  const directSample = isCreateMode()
    ? (source.width === columns * 2 && source.height === rows * 2 ? 2
      : (source.width === columns && source.height === rows ? 1 : 0))
    : 0;
  let pixels;
  if (directSample) {
    const sourceContext = source.getContext('2d', { willReadFrequently: true });
    pixels = sourceContext.getImageData(0, 0, source.width, source.height).data;
  } else {
    sampleCanvas.width = columns;
    sampleCanvas.height = rows;
    sampleContext.clearRect(0, 0, columns, rows);
    sampleContext.imageSmoothingEnabled = true;
    sampleContext.imageSmoothingQuality = 'high';
    const fit = getFit(source, columns, rows);
    sampleContext.drawImage(source, fit.x, fit.y, fit.width, fit.height);
    pixels = sampleContext.getImageData(0, 0, columns, rows).data;
  }

  // 创造模式下贴边的元素在缩小采样时，最外圈会和透明区域混合而变淡。
  // 2×2 直接采样不会引入透明边缘；只有非直接采样时才需要额外读取源图边缘像素。
  let edgePixels = null;
  if (!directSample && isCreateMode() && source.width > 0 && source.height > 0) {
    const edgeContext = source.getContext('2d', { willReadFrequently: true });
    const stripW = Math.max(1, Math.ceil((source.width / columns) * 2));
    const stripH = Math.max(1, Math.ceil((source.height / rows) * 2));
    edgePixels = {
      left: edgeContext.getImageData(0, 0, stripW, source.height).data,
      right: edgeContext.getImageData(source.width - stripW, 0, stripW, source.height).data,
      top: edgeContext.getImageData(0, 0, source.width, stripH).data,
      bottom: edgeContext.getImageData(0, source.height - stripH, source.width, stripH).data,
      stripW,
      stripH,
      sourceWidth: source.width,
      sourceHeight: source.height
    };
  }

  // 3) 预计算旋转三角函数（整体网格旋转）
  const rotRad = state.rotation * Math.PI / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  // 旋转后的点阵要覆盖整块画布：把循环范围扩到画布矩形在未旋转坐标系里的包围盒，
  // 否则旋转后四角会出现空白（点阵只覆盖了“初始角度下的画布”这块旋转矩形）
  const absCos = Math.abs(cosR);
  const absSin = Math.abs(sinR);
  const extraX = Math.max(0, (width * absCos + height * absSin - width) / 2);
  const extraY = Math.max(0, (width * absSin + height * absCos - height) / 2);
  const marginX = Math.ceil(extraX / step) + 1;
  const marginY = Math.ceil(extraY / step) + 1;
  const cullMargin = step * 2;
  const startColumn = -marginX;
  const endColumn = columns + marginX - 1;
  const startRow = -marginY;
  const endRow = rows + marginY - 1;

  // 循环外预先取出参数，避免每个点都重复读取 state / 计算常量
  const hasRotation = state.rotation !== 0;
  const invert = state.invert;
  const softThreshold = state.threshold * (1 - state.detail);
  const contrast = state.contrast;
  const highlightDetail = state.highlightDetail;
  const highlightExp = 1 - highlightDetail * 0.7;
  const minStrength = 0.025 * (1 - state.detail * 0.85);
  const colScale = columns / width;
  const rowScale = rows / height;
  const inv255 = 1 / 255;

  // 4) 遍历每个网格格点
  for (let row = startRow; row <= endRow; row += 1) {
    for (let column = startColumn; column <= endColumn; column += 1) {
      const gx = column * step + step * 0.5;
      const gy = row * step + step * 0.5;

      // 旋转坐标变换
      let ox = gx;
      let oy = gy;
      if (hasRotation) {
        const dx = gx - centerX;
        const dy = gy - centerY;
        ox = dx * cosR - dy * sinR + centerX;
        oy = dx * sinR + dy * cosR + centerY;
        // 旋转到离画布很远处的点会被画布裁掉，提前跳过
        if (ox < -cullMargin || ox > width + cullMargin || oy < -cullMargin || oy > height + cullMargin) continue;
      }

      // 采样原图像素
      // 采样下标要取点所在的采样格（floor），不能用 round：
      // round 会整体偏到右边/下边的格子，硬边元素（形状/文字）就会相对界定框偏移半格
      const sc = Math.max(0, Math.min(columns - 1, Math.floor(ox * colScale)));
      const sr = Math.max(0, Math.min(rows - 1, Math.floor(oy * rowScale)));

      let alpha, red, green, blue;
      if (directSample === 2) {
        const sx = sc * 2;
        const sy = sr * 2;
        const rowStride = source.width * 4;
        const i0 = sy * rowStride + sx * 4;
        const i1 = i0 + 4;
        const i2 = i0 + rowStride;
        const i3 = i2 + 4;
        const alphaSum = pixels[i0 + 3] + pixels[i1 + 3] + pixels[i2 + 3] + pixels[i3 + 3];
        if (alphaSum === 0) continue;
        alpha = alphaSum * 0.25 * inv255;
        red = Math.round((pixels[i0] + pixels[i1] + pixels[i2] + pixels[i3]) * 0.25);
        green = Math.round((pixels[i0 + 1] + pixels[i1 + 1] + pixels[i2 + 1] + pixels[i3 + 1]) * 0.25);
        blue = Math.round((pixels[i0 + 2] + pixels[i1 + 2] + pixels[i2 + 2] + pixels[i3 + 2]) * 0.25);
      } else if (directSample === 1) {
        const index = (sr * source.width + sc) * 4;
        alpha = pixels[index + 3] * inv255;
        red = pixels[index];
        green = pixels[index + 1];
        blue = pixels[index + 2];
      } else {
        let pixelData = pixels;
        let index = (sr * columns + sc) * 4;
        // 非直接采样时，贴近画布边缘的两格改用源图像素，避免缩小采样时边缘与透明区域混合变淡
        if (edgePixels && (sc < 2 || sc >= columns - 2 || sr < 2 || sr >= rows - 2)) {
          const sx = Math.max(0, Math.min(edgePixels.sourceWidth - 1,
            Math.floor(((sc + 0.5) / columns) * edgePixels.sourceWidth)));
          const sy = Math.max(0, Math.min(edgePixels.sourceHeight - 1,
            Math.floor(((sr + 0.5) / rows) * edgePixels.sourceHeight)));
          if (sr < 2) {
            pixelData = edgePixels.top;
            index = (sy * edgePixels.sourceWidth + sx) * 4;
          } else if (sr >= rows - 2) {
            pixelData = edgePixels.bottom;
            index = ((sy - (edgePixels.sourceHeight - edgePixels.stripH)) * edgePixels.sourceWidth + sx) * 4;
          } else if (sc < 2) {
            pixelData = edgePixels.left;
            index = (sy * edgePixels.stripW + sx) * 4;
          } else if (sc >= columns - 2) {
            pixelData = edgePixels.right;
            index = (sy * edgePixels.stripW + (sx - (edgePixels.sourceWidth - edgePixels.stripW))) * 4;
          }
        }
        alpha = pixelData[index + 3] * inv255;
        red = pixelData[index];
        green = pixelData[index + 1];
        blue = pixelData[index + 2];
      }
      if (alpha <= 0.01) continue;
      // BT.709 标准亮度公式
      const luminance = (red * 0.2126 + green * 0.7152 + blue * 0.0722) * inv255;
      const tone = invert ? luminance : 1 - luminance;

      // 强度曲线：阈值 + 对比 + 暗部细节 + 亮部细节（knee point 在 0.5）
      const rawStrength = (tone - softThreshold) * contrast + softThreshold;
      const knee = 0.5;
      let strength;
      if (rawStrength <= knee) {
        const t = rawStrength > 0 ? rawStrength / knee : 0;
        strength = highlightDetail
          ? knee * Math.pow(t, highlightExp)
          : knee * t;
      } else {
        strength = rawStrength;
      }
      if (strength < 0) strength = 0;
      else if (strength > 1) strength = 1;
      strength *= alpha;
      if (strength <= minStrength) continue;

      points.push({
        x: ox + offsetX,
        y: oy + offsetY,
        red,
        green,
        blue,
        luminance,
        strength
      });
    }
  }

  return points;
};

// 构建当前所有素材的点集（视频/GIF 每帧重建，静态素材签名缓存）
const rebuildPointSets = (width, height, offsetX = 0, offsetY = 0) => {
  const signature = getPointSetSignature(width, height, offsetX, offsetY);
  if (isCreateMode()) {
    if (state.pointSetSignature === signature && state.pointSets.length === 1) return;
    // 直接在采样网格尺寸上合成元素，避免每次拖拽都先画 3000×3000 再高质量缩小到采样网格。
    // 元素全部使用归一化坐标，因此合成结果与“全尺寸绘制后再缩小”的网点采样一致。
    const sampleW = Math.max(1, Math.ceil(width / state.step));
    const sampleH = Math.max(1, Math.ceil(height / state.step));
    // 常规情况 2 倍超采样保留细节；点阵极大时改为 1 倍，避免采样画布和像素读取量爆炸
    const supersample = sampleW * sampleH > 400000 ? 1 : 2;
    const composed = getCreativeCanvas(sampleW * supersample, sampleH * supersample);
    state.pointSets = [buildPointSet(composed, width, height, 0, 0)];
    state.pointSetSignature = signature;
    return;
  }

  const needsFullRebuild = state.pointSetSignature !== signature
    || state.pointSets.length !== state.sources.length;
  if (!needsFullRebuild && !isActiveDynamic()) return;

  state.pointSets = state.sources.map((item, index) => {
    if (needsFullRebuild || index === state.activeIndex) {
      return buildPointSet(item.source, width, height, offsetX, offsetY);
    }
    return state.pointSets[index];
  });
  state.pointSetSignature = signature;
};

const invalidatePointSets = () => {
  state.pointSetSignature = '';
};

// ==================== 绘制点集 ====================
// 性能关键：使用 Path2D + batches 分桶，相同颜色/透明度/线宽的点聚合到同一个 Path2D，一次 fill/stroke
// CHUNK=20000：单个 Path2D 过大时拆分成多个，避免浏览器卡顿
const drawPointSet = (points, paper, ink, colourCtx, opacity = 1) => {
  // 点大小始终按正常点阵步长计算，不随拖拽/预览改变
  const baseRadius = state.step * 0.5 * state.scale;
  const shape = state.shape;
  const allowTransparency = state.allowTransparency;
  const batches = new Map();
  const CHUNK = 20000;
  const markRad = state.markRotation * Math.PI / 180;
  const markCos = Math.cos(markRad);
  const markSin = Math.sin(markRad);
  const hasMarkRot = state.markRotation !== 0;
  const triWCos = 0.8660254 * markCos;
  const triWSin = 0.8660254 * markSin;
  const triHalfSin = 0.5 * markSin;
  const triHalfCos = 0.5 * markCos;
  const pureMode = state.colorMode === 'pure';
  let preQR = 0, preQG = 0, preQB = 0, preFillStr = '';

  // 纯单色模式下颜色固定，提前量化避免每个点重复计算
  if (pureMode) {
    preQR = (ink.r >> 5) * 32;
    preQG = (ink.g >> 5) * 32;
    preQB = (ink.b >> 5) * 32;
    preFillStr = `rgb(${preQR} ${preQG} ${preQB})`;
  }

  // 创造模式默认是纯色 + 不启用半透明点：全部点可以合进同一个 Path2D，
  // 跳过每个点的颜色计算、字符串 batch key 和 Map 查找。
  const fastFillBatch = pureMode && !allowTransparency
    && (shape === 'dot' || shape === 'square' || shape === 'triangle');
  const fastBatch = fastFillBatch
    ? { paths: [new Path2D()], count: 0 }
    : null;

  for (let i = 0, len = points.length; i < len; i += 1) {
    const point = points[i];
    if (point.strength <= 0.018) continue;

    const radius = Math.max(0.05, baseRadius * (1 - state.sizeWeight + point.strength * state.sizeWeight));
    const x = point.x;
    const y = point.y;

    let path;
    if (fastBatch) {
      if (fastBatch.count > 0 && fastBatch.count % CHUNK === 0) {
        fastBatch.paths.push(new Path2D());
      }
      path = fastBatch.paths[fastBatch.paths.length - 1];
      fastBatch.count++;
    } else {
      // 颜色量化：RGB 各右移 5 位再乘 32，量化到 32 级
      let fillStr, QR, QG, QB;
      if (pureMode) {
        fillStr = preFillStr;
        QR = preQR; QG = preQG; QB = preQB;
      } else {
        const colour = getMarkColour(point, paper, ink, point.strength, colourCtx);
        QR = (colour.r >> 5) * 32;
        QG = (colour.g >> 5) * 32;
        QB = (colour.b >> 5) * 32;
        fillStr = `rgb(${QR} ${QG} ${QB})`;
      }

      const alpha = allowTransparency
        ? clamp(0.18 + point.strength * 0.92, 0, 1)
        : 1;
      const alphaBucket = Math.round(alpha * 20) / 20;

      // 构造 batch key：颜色 + alpha + (线形额外)线宽
      let batchKey;
      let extra = 0;
      if (shape !== 'dot' && shape !== 'square' && shape !== 'triangle') {
        extra = Math.max(1, Math.round(radius * (shape === 'slash' ? 0.88 : shape === 'plus' ? 0.66 : 0.44)) * 10);
        batchKey = `${QR}|${QG}|${QB}|${alphaBucket}|${extra}`;
      } else {
        batchKey = `${QR}|${QG}|${QB}|${alphaBucket}`;
      }

      let batch = batches.get(batchKey);
      if (!batch) {
        batch = { paths: [new Path2D()], fillStr, alpha: alphaBucket, lineWidth: extra ? extra / 10 : 0, count: 0 };
        batches.set(batchKey, batch);
      }

      if (batch.count > 0 && batch.count % CHUNK === 0) {
        batch.paths.push(new Path2D());
      }
      path = batch.paths[batch.paths.length - 1];
      batch.count++;
    }

    // 根据形状向 Path2D 添加路径
    if (shape === 'dot') {
      path.moveTo(x + radius, y);
      path.arc(x, y, radius, 0, Math.PI * 2);
    } else if (shape === 'square') {
      if (hasMarkRot) {
        const k = radius * 0.91;
        const a = markCos * k;
        const b = markSin * k;
        path.moveTo(x - a - b, y - b + a);
        path.lineTo(x + a - b, y + b + a);
        path.lineTo(x + a + b, y + b - a);
        path.lineTo(x - a + b, y - b - a);
      } else {
        const size = radius * 1.82;
        path.rect(x - size * 0.5, y - size * 0.5, size, size);
      }
    } else if (shape === 'triangle') {
      const r = radius;
      if (hasMarkRot) {
        path.moveTo(x + r * markSin, y - r * markCos);
        path.lineTo(x - r * triWCos - r * triHalfSin, y - r * triWSin + r * triHalfCos);
        path.lineTo(x + r * triWCos - r * triHalfSin, y + r * triWSin + r * triHalfCos);
      } else {
        const w = r * 0.8660254;
        path.moveTo(x, y - r);
        path.lineTo(x - w, y + r * 0.5);
        path.lineTo(x + w, y + r * 0.5);
      }
    } else if (shape === 'slash') {
      if (hasMarkRot) {
        const k = radius * (markSin - markCos);
        const m = radius * (markSin + markCos);
        path.moveTo(x + k, y - m);
        path.lineTo(x - k, y + m);
      } else {
        path.moveTo(x - radius, y - radius);
        path.lineTo(x + radius, y + radius);
      }
    } else if (shape === 'plus') {
      if (hasMarkRot) {
        const hx = radius * markCos;
        const hy = radius * markSin;
        path.moveTo(x - hx, y - hy);
        path.lineTo(x + hx, y + hy);
        path.moveTo(x + hy, y - hx);
        path.lineTo(x - hy, y + hx);
      } else {
        path.moveTo(x - radius, y);
        path.lineTo(x + radius, y);
        path.moveTo(x, y - radius);
        path.lineTo(x, y + radius);
      }
    } else {
      if (hasMarkRot) {
        const k = radius * (markSin - markCos);
        const m = radius * (markSin + markCos);
        path.moveTo(x + k, y - m);
        path.lineTo(x - k, y + m);
        path.moveTo(x - m, y - k);
        path.lineTo(x + m, y + k);
      } else {
        path.moveTo(x - radius, y - radius);
        path.lineTo(x + radius, y + radius);
        path.moveTo(x + radius, y - radius);
        path.lineTo(x - radius, y + radius);
      }
    }
  }

  // 按 batch 批量绘制
  if (fastBatch) {
    context.fillStyle = preFillStr;
    context.globalAlpha = opacity;
    for (const path of fastBatch.paths) context.fill(path);
  }

  for (const batch of batches.values()) {
    context.fillStyle = batch.fillStr;
    context.strokeStyle = batch.fillStr;
    context.globalAlpha = batch.alpha * opacity;

    if (shape === 'dot' || shape === 'square' || shape === 'triangle') {
      for (const p of batch.paths) context.fill(p);
    } else {
      context.lineWidth = Math.max(1, batch.lineWidth);
      if (shape === 'plus') context.lineCap = 'butt';
      for (const p of batch.paths) context.stroke(p);
      if (shape === 'plus') context.lineCap = 'round';
    }
  }
};

// ==================== 视图控制 ====================
const CANVAS_SCROLLBAR_GUTTER = 80;
const CANVAS_SCROLLBAR_ARROW = 14;

const updateCanvasScrollbars = () => {
  if (!canvas || !canvasScrollbarX || !canvasScrollbarY) return;
  const wrap = canvas.parentElement;
  if (!wrap) return;
  const dims = getCanvasDimensions(null);
  const vw = wrap.clientWidth;
  const vh = wrap.clientHeight;
  const contentW = dims.width * state.viewScale;
  const contentH = dims.height * state.viewScale;
  const rawOverflowX = contentW - vw;
  const rawOverflowY = contentH - vh;
  // 滚到两端时各留出一段空间，避免悬浮滚动条盖住画布边缘
  const overflowX = rawOverflowX > 0.5 ? rawOverflowX + CANVAS_SCROLLBAR_GUTTER * 2 : 0;
  const overflowY = rawOverflowY > 0.5 ? rawOverflowY + CANVAS_SCROLLBAR_GUTTER * 2 : 0;
  canvasScrollbarCorner?.classList.toggle('is-visible', overflowX > 0.5 || overflowY > 0.5);

  const updateAxis = (track, thumb, overflow, viewportSize, contentSize, viewOffset, axis) => {
    const visible = overflow > 0.5;
    track.classList.toggle('is-visible', visible);
    if (!visible) return;
    const trackSize = axis === 'x' ? track.clientWidth : track.clientHeight;
    const usable = Math.max(0, trackSize - CANVAS_SCROLLBAR_ARROW * 2);
    const thumbSize = Math.min(usable, Math.max(16, usable * (viewportSize / contentSize)));
    const travel = Math.max(0, usable - thumbSize);
    const scroll = clamp(CANVAS_SCROLLBAR_GUTTER - viewOffset, 0, overflow);
    const pos = overflow > 0 ? (scroll / overflow) * travel : 0;
    const startArrow = track.querySelector('[data-scroll-arrow="-1"]');
    const endArrow = track.querySelector('[data-scroll-arrow="1"]');
    if (startArrow) startArrow.disabled = scroll <= 0.5;
    if (endArrow) endArrow.disabled = scroll >= overflow - 0.5;
    if (axis === 'x') {
      thumb.style.width = `${thumbSize}px`;
      thumb.style.transform = `translateX(${CANVAS_SCROLLBAR_ARROW + pos}px)`;
    } else {
      thumb.style.height = `${thumbSize}px`;
      thumb.style.transform = `translateY(${CANVAS_SCROLLBAR_ARROW + pos}px)`;
    }
  };

  updateAxis(canvasScrollbarX, canvasScrollbarThumbX, overflowX, vw, contentW, state.viewX, 'x');
  updateAxis(canvasScrollbarY, canvasScrollbarThumbY, overflowY, vh, contentH, state.viewY, 'y');
};

const applyView = () => {
  if (!canvas) return;
  const transform = `translate(${state.viewX}px, ${state.viewY}px) scale(${state.viewScale})`;
  canvas.style.transformOrigin = '0 0';
  canvas.style.transform = transform;
  const renderScale = state.vectorZoom ? state.viewScale : 1;
  if (state.canvasScale !== renderScale) {
    state.canvasScale = renderScale;
    render();
  }
  updateStatusbar();
  updateCanvasScrollbars();
  updateOverlay();
};

const updateStatusbar = () => {
  const zoomPercent = Math.round(state.viewScale * 100);
  if (zoomLabel) zoomLabel.textContent = `${zoomPercent}%`;
  if (zoomPopoverValue) zoomPopoverValue.textContent = `${zoomPercent}%`;
  if (zoomSlider) {
    const min = Number(zoomSlider.min);
    const max = Number(zoomSlider.max);
    if (document.activeElement !== zoomSlider) {
      zoomSlider.value = String(clamp(zoomPercent, min, max));
    }
    const value = Number(zoomSlider.value);
    const pct = getRangePct(zoomSlider, value);
    zoomSlider.style.setProperty('--val-pct', `${pct.toFixed(2)}%`);
  }
  if (sizeLabel && canvas) sizeLabel.textContent = `${canvas.offsetWidth} × ${canvas.offsetHeight}`;
};

// 根节点用了 CSS zoom（.app-root 的 1.1 倍放大），getBoundingClientRect 返回的是缩放后的
// 视觉像素，而 canvas 的 transform / viewX / viewY 用的是缩放前的布局像素。
// 这里统一换算，否则滚轮缩放与捏合的锚点会偏移约 10%。
const getViewMetrics = (wrap) => {
  const rect = wrap.getBoundingClientRect();
  const layoutWidth = wrap.offsetWidth || rect.width || 1;
  const ratio = layoutWidth > 0 ? rect.width / layoutWidth : 1;
  const zoom = ratio > 0 ? ratio : 1;
  return {
    rect,
    zoom,
    toLocal(clientX, clientY) {
      return { x: (clientX - rect.left) / zoom, y: (clientY - rect.top) / zoom };
    }
  };
};

// 自动 fit 到画布容器中（首次加载 / 重置视图时调用）
const FIT_MARGIN = 12;

const resetView = () => {
  state.viewScale = 1;
  state.viewX = 0;
  state.viewY = 0;

  const wrap = canvas?.parentElement;
  const activeSource = state.sources[state.activeIndex]?.source || state.sources[0]?.source;
  const dims = getCanvasDimensions(activeSource);
  if (wrap && wrap.clientWidth > 0 && wrap.clientHeight > 0 && dims.width > 0 && dims.height > 0) {
    const availableWidth = Math.max(1, wrap.clientWidth - FIT_MARGIN * 2);
    const availableHeight = Math.max(1, wrap.clientHeight - FIT_MARGIN * 2);
    const fitScale = Math.min(availableWidth / dims.width, availableHeight / dims.height, 1);
    state.viewScale = fitScale;
    state.viewX = (wrap.clientWidth - dims.width * fitScale) * 0.5;
    state.viewY = (wrap.clientHeight - dims.height * fitScale) * 0.5;
  }

  applyView();
};

// 保持当前缩放比例，只把画布重新居中（窗口尺寸变化时使用）
const centerCanvasAtCurrentZoom = () => {
  const wrap = canvas?.parentElement;
  if (!wrap || wrap.clientWidth <= 0) return;
  const activeSource = state.sources[state.activeIndex]?.source || state.sources[0]?.source;
  const dims = getCanvasDimensions(activeSource);
  state.viewX = (wrap.clientWidth - dims.width * state.viewScale) * 0.5;
  state.viewY = (wrap.clientHeight - dims.height * state.viewScale) * 0.5;
};

// 渲染签名：决定是否需要重新绘制（命中缓存则直接贴回）
const buildRenderSignature = (width, height, ratio) => [
  state.mode,
  width, height, ratio.toFixed(5),
  state.activeIndex,
  state.shape, state.colorMode,
  state.step, state.scale, state.sizeWeight, state.markRotation, state.rotation, state.threshold, state.contrast,
  state.detail, state.highlightDetail, state.invert,
  state.paper, state.ink, state.shadowInk, state.midInk, state.highlightInk,
  state.allowTransparency, state.texture, state.transparent,
  state.canvasEditMode ? 1 : 0,
  state.draggingElement ? 1 : 0,
  state.mode === 'create' ? state.creativeRevision : '',
  state.sources.map((s) => s.name).join('|')
].join(':');

const buildRenderCaption = () => {
  const points = isCreateMode()
    ? (state.pointSets[0]?.length || 0)
    : (state.pointSets[state.activeIndex]?.length || 0);
  return `${points} 点`;
};

// ==================== 主渲染函数 ====================
const render = () => {
  if (!canvas || !context) return;
  const createMode = isCreateMode();
  const hasSources = createMode || state.sources.length > 0;
  canvas.classList.toggle('is-hidden', !hasSources);
  if (zoomLabel) zoomLabel.parentElement?.classList.toggle('is-hidden', !hasSources);
  if (sizeLabel) sizeLabel.parentElement?.classList.toggle('is-hidden', !hasSources);
  if (!hasSources) {
    state.pointSets = [];
    state.pointSetSignature = '';
    clearCanvas();
    updateOverlay();
    setCaption('导入素材来开始');
    return;
  }

  const activeSource = createMode ? null : (state.sources[state.activeIndex]?.source || state.sources[0]?.source);
  const dims = getCanvasDimensions(activeSource);
  const width = dims.width;
  const height = dims.height;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const sampleScale = Math.max(1, state.canvasScale || 1);
  const fullRatio = pixelRatio * sampleScale;
  // 拖拽时按当前屏幕显示倍率渲染，画布上的波点数量/大小不变，
  // 但不必把 3000×3000 的整张点阵画到屏幕外的分辨率；松手后恢复完整分辨率。
  // 仅当屏幕上的点距已经小于 3px（超密点阵）时才降低物理分辨率，正常密度保持全分辨率。
  const screenStep = state.viewScale * state.step;
  const ratio = state.draggingElement && screenStep < 3
    ? Math.max(0.75, Math.min(fullRatio, state.viewScale * pixelRatio * 2))
    : fullRatio;
  const deviceWidth = Math.max(1, Math.round(width * ratio));
  const deviceHeight = Math.max(1, Math.round(height * ratio));

  if (canvas.style.width !== `${width}px`) canvas.style.width = `${width}px`;
  if (canvas.style.height !== `${height}px`) canvas.style.height = `${height}px`;
  if (createMode) ensureOverlayViewport();

  if (canvas.width !== deviceWidth || canvas.height !== deviceHeight) {
    canvas.width = deviceWidth;
    canvas.height = deviceHeight;
  }

  applyView();
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);

  const isAnimated = state.playing && isActiveDynamic();
  const sig = buildRenderSignature(width, height, ratio);

  // 静态画面命中缓存：直接把 renderCache.canvas 贴回，省去重算
  if (!isAnimated && renderCache.signature === sig) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, deviceWidth, deviceHeight);
    context.drawImage(renderCache.canvas, 0, 0, deviceWidth, deviceHeight, 0, 0, deviceWidth, deviceHeight);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    updateOutputs();
    if (caption) setCaption(state.exportStatus || buildRenderCaption());
    return;
  }

  const paper = hexToRgb(state.paper);
  const ink = hexToRgb(state.ink);
  const colourCtx = buildColourCtx();

  // 1) 纸色背景
  if (!state.transparent) {
    context.fillStyle = state.paper;
    context.fillRect(0, 0, width, height);
  }

  // 2) 可选网格纹理
  paintBackgroundTexture(width, height);

  // 3) 构建点集（签名缓存 / 动态每帧重建）
  context.lineCap = 'round';
  context.lineJoin = 'round';
  rebuildPointSets(dims.contentW, dims.contentH, dims.offsetX, dims.offsetY);

  // 4) 绘制当前素材的点集
  drawPointSet(state.pointSets[state.activeIndex] || [], paper, ink, colourCtx, state.canvasEditMode ? 0.6 : 1);

  context.globalAlpha = 1;

  // 5) 写入渲染缓存
  // 拖拽过程中跳过整张画布到缓存画布的拷贝（大画布上这一步很贵），松手后再写入。
  context.setTransform(1, 0, 0, 1, 0, 0);
  if (!state.draggingElement) {
    if (!renderCache.canvas || renderCache.canvas.width !== deviceWidth || renderCache.canvas.height !== deviceHeight) {
      renderCache.canvas = document.createElement('canvas');
      renderCache.canvas.width = deviceWidth;
      renderCache.canvas.height = deviceHeight;
      renderCache.ctx = renderCache.canvas.getContext('2d');
    }
    renderCache.ctx.setTransform(1, 0, 0, 1, 0, 0);
    renderCache.ctx.clearRect(0, 0, deviceWidth, deviceHeight);
    renderCache.ctx.drawImage(canvas, 0, 0, deviceWidth, deviceHeight, 0, 0, deviceWidth, deviceHeight);
    renderCache.signature = sig;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  updateOutputs();

  if (caption) {
    if (state.exportStatus) {
      setCaption(state.exportStatus);
      return;
    }
    setCaption(buildRenderCaption());
  }
};

// ==================== 渲染循环 ====================
const requestRenderLoop = () => {
  if (state.frameId) return;

  const tick = () => {
    render();
    state.frameId = state.playing ? window.requestAnimationFrame(tick) : 0;
  };

  state.frameId = window.requestAnimationFrame(tick);
};
// ==================== 文件类型判断 ====================
const isGifFile = (file) => file?.type === 'image/gif' || file?.name?.toLowerCase().endsWith('.gif');
const isImageFile = (file) => file?.type.startsWith('image/') || /\.(gif|png|jpe?g|webp|avif)$/i.test(file?.name || '');
const isVideoFile = (file) => file?.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file?.name || '');

// ==================== GIF 加载 ====================
// 动态从 CDN 加载 gifler 库，解析 GIF 每一帧并在内部 canvas 上播放
const loadGifler = () => {
  if (window.gifler) return Promise.resolve(window.gifler);
  if (giflerLoader) return giflerLoader;

  giflerLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIFLER_SCRIPT_URL;
    script.async = true;
    script.addEventListener('load', () => {
      if (window.gifler) resolve(window.gifler);
      else reject(new Error('GIF player unavailable'));
    }, { once: true });
    script.addEventListener('error', () => reject(new Error('GIF player failed to load')), { once: true });
    document.head.appendChild(script);
  });

  return giflerLoader;
};

const loadGifFile = (file) => new Promise((resolve) => {
  if (!file || !isGifFile(file)) {
    resolve(null);
    return;
  }

  const url = URL.createObjectURL(file);
  state.objectUrls.push(url);

  let settled = false;
  const dropUrl = () => {
    URL.revokeObjectURL(url);
    const at = state.objectUrls.indexOf(url);
    if (at !== -1) state.objectUrls.splice(at, 1);
  };
  const succeed = (item) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    resolve(item);
  };
  const fail = () => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    dropUrl();
    resolve(null);
  };
  // gifler 遇到损坏文件可能永远不回调，超时放弃，避免整批导入一直挂着
  const timer = window.setTimeout(fail, 15000);

  loadGifler()
    .then((gifler) => {
      gifler(url).get((animator) => {
        if (settled) {
          animator?.stop?.();
          return;
        }
        const gifCanvas = document.createElement('canvas');
        gifCanvas.width = animator.width || 1;
        gifCanvas.height = animator.height || 1;
        appendMediaElement(gifCanvas);
        animator.animateInCanvas(gifCanvas);
        succeed({
          source: gifCanvas,
          name: file.name,
          kind: 'gif',
          dynamic: true,
          animator,
          objectUrl: url
        });
      });
    })
    .catch(fail);
});

// 静态图片加载
const loadImageFile = (file) => new Promise((resolve) => {
  if (!file || !isImageFile(file)) {
    resolve(null);
    return;
  }

  const url = URL.createObjectURL(file);
  state.objectUrls.push(url);
  const fail = () => {
    URL.revokeObjectURL(url);
    const at = state.objectUrls.indexOf(url);
    if (at !== -1) state.objectUrls.splice(at, 1);
    resolve(null);
  };

  const image = new Image();
  image.decoding = 'async';
  image.addEventListener('load', () => {
    resolve({
      source: image,
      name: file.name,
      kind: 'image',
      dynamic: false,
      objectUrl: url
    });
  }, { once: true });
  image.addEventListener('error', fail, { once: true });
  image.src = url;
});

// 视频加载：自动静音循环播放，后续在每帧中被采样
const loadVideoFile = (file) => new Promise((resolve) => {
  if (!file || !isVideoFile(file)) {
    resolve(null);
    return;
  }

  const url = URL.createObjectURL(file);
  state.objectUrls.push(url);
  const fail = () => {
    URL.revokeObjectURL(url);
    const at = state.objectUrls.indexOf(url);
    if (at !== -1) state.objectUrls.splice(at, 1);
    resolve(null);
  };

  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;

  video.addEventListener('loadeddata', () => {
    appendMediaElement(video);
    video.play().catch(() => {});
    resolve({
      source: video,
      name: file.name,
      kind: 'video',
      dynamic: true,
      objectUrl: url
    });
  }, { once: true });

  video.addEventListener('error', fail, { once: true });
});

// 单文件分发：根据类型调用对应加载器
const loadMediaFile = (file) => {
  if (isVideoFile(file)) return loadVideoFile(file);
  if (isGifFile(file)) return loadGifFile(file);
  return loadImageFile(file);
};

// 批量加载：把多文件并发读入，塞入 state.sources，自动开始动画
const loadMediaFiles = async (files) => {
  const allFiles = Array.from(files || []);
  if (allFiles.length === 0) return;
  const mediaFiles = allFiles.filter((file) => isImageFile(file) || isVideoFile(file));
  if (mediaFiles.length === 0) {
    setExportStatus('不支持的文件格式，请选择图片或视频。');
    clearExportStatusSoon();
    return;
  }

  const loaded = (await Promise.all(mediaFiles.map(loadMediaFile))).filter(Boolean);
  if (loaded.length === 0) {
    setExportStatus('无法读取所选素材，请确认格式后重试。');
    clearExportStatusSoon();
    return;
  }
  if (loaded.length < mediaFiles.length) {
    setExportStatus(`已导入 ${loaded.length} 个素材，其余文件无法读取。`);
    clearExportStatusSoon();
  }

  state.sources.unshift(...loaded);
  state.activeIndex = 0;
  state.playing = isActiveDynamic();
  setMediaPlayback(state.playing);
  updatePlayButton();
  renderMenu();
  setPanelDisabled(false);
  invalidatePointSets();
  resetView();
  render();
  if (state.playing) requestRenderLoop();
};

// ==================== UI 辅助 ====================
const EXPORT_HIGHLIGHT_KEYWORDS = ['GIF', 'WebM', '录制', '编码', '采样'];

// 底部状态栏：点数/缩放/画布尺寸，以及当前导出状态
const setCaption = (message) => {
  if (!caption) return;
  caption.textContent = message;
  const shouldHighlight = EXPORT_HIGHLIGHT_KEYWORDS.some((kw) => message.includes(kw));
  caption.classList.toggle('is-exporting', shouldHighlight);
};

const setExportStatus = (message) => {
  state.exportStatus = message;
  setCaption(message);
};

const clearExportStatusSoon = (message = '') => {
  const finalMessage = message || state.exportStatus;
  window.setTimeout(() => {
    if (state.exportStatus === finalMessage) {
      state.exportStatus = '';
      render();
    }
  }, 1400);
};

// 按钮 busy 状态：导出过程中锁住按钮并更换文字
const setButtonBusy = (button, busy, label = '') => {
  if (!button) return;
  const main = button.querySelector('.btn-main');
  if (busy) {
    if (!button.dataset.idleText) {
      button.dataset.idleText = main?.textContent || '';
    }
    button.classList.add('is-busy');
    button.disabled = false;
    if (main && label) main.textContent = label;
  } else {
    button.classList.remove('is-busy');
    button.disabled = false;
    if (main && button.dataset.idleText) main.textContent = button.dataset.idleText;
  }
};

// 导出文件名：取当前素材名去掉扩展名
const getExportBaseName = () => {
  if (isCreateMode()) return 'create';
  const src = state.sources[state.activeIndex];
  const name = src?.name || 'halftone';
  return name.replace(/\.[^.]+$/, '');
};

// 触发下载 Blob
const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  // Safari 要求链接在文档里才能触发下载
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
};

// ==================== 导出：时长、PNG、SVG、GIF、WebM ====================
// 自动决定导出时长：当前素材是视频时取视频长度，否则给固定长度
const getExportDurationMs = () => {
  const active = state.sources[state.activeIndex];
  if (active?.kind === 'video' && Number.isFinite(active.source.duration)) {
    return clamp(active.source.duration * 1000, 2200, EXPORT_MAX_MS);
  }
  return isActiveDynamic() ? 6000 : 3000;
};

// 导出前让视频/GIF 进入播放状态；返回快照以便还原
const beginExportPlayback = () => {
  const snapshot = { playing: state.playing };

  if (!state.playing && isActiveDynamic()) {
    state.playing = true;
    setMediaPlayback(true);
    updatePlayButton();
    requestRenderLoop();
  }

  return snapshot;
};

const restoreExportPlayback = (snapshot) => {
  if (!snapshot || snapshot.playing) return;
  state.playing = false;
  setMediaPlayback(false);
  updatePlayButton();
  render();
};

// 挑选浏览器支持的最佳 WebM 编码器（vp9 > vp8 > 默认）
const getSupportedWebmType = () => {
  if (!window.MediaRecorder) return '';
  const types = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) || '';
};

// WebM 导出：直接从 canvas.captureStream + MediaRecorder 录制
const exportWebm = async () => {
  if (!canvas?.captureStream || !window.MediaRecorder) {
    setExportStatus('当前浏览器不支持 WebM 录制。');
    clearExportStatusSoon();
    return;
  }

  const mimeType = getSupportedWebmType();
  if (!mimeType) {
    setExportStatus('当前浏览器没有可用的 WebM 编码器。');
    clearExportStatusSoon();
    return;
  }

  if (downloadWebmButton?.classList.contains('is-busy')) {
    webmAbort = true;
    return;
  }

  webmAbort = false;
  setButtonBusy(downloadWebmButton, true, '录制中...');
  const duration = getExportDurationMs();
  const snapshot = beginExportPlayback();
  setExportStatus(`正在录制 WebM，约 ${(duration / 1000).toFixed(1)} 秒...`);
  render();

  let recorder = null;
  let stream = null;

  try {
    stream = canvas.captureStream(EXPORT_WEBM_FPS);
    const chunks = [];
    recorder = new MediaRecorder(stream, { mimeType });
    const stopped = new Promise((resolve, reject) => {
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data?.size) chunks.push(event.data);
      });
      recorder.addEventListener('stop', resolve, { once: true });
      recorder.addEventListener('error', () => reject(recorder.error), { once: true });
    });

    recorder.start(250);
    const deadline = Date.now() + duration;
    while (!webmAbort && Date.now() < deadline) {
      await wait(100);
    }
    if (webmAbort) {
      recorder.stop();
      await stopped;
      stream.getTracks().forEach((track) => track.stop());
      setExportStatus('录制已取消。');
      clearExportStatusSoon();
      setButtonBusy(downloadWebmButton, false);
      return;
    }
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((track) => track.stop());

    if (chunks.length === 0) throw new Error('empty recording');
    downloadBlob(new Blob(chunks, { type: mimeType }), `WEBM_dot_${getExportBaseName()}.webm`);
    setExportStatus('WebM 已生成并开始下载。');
    clearExportStatusSoon();
  } catch (error) {
    setExportStatus('WebM 导出失败，请换 Chrome / Edge 再试。');
    clearExportStatusSoon();
    if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch {} }
    if (stream) stream.getTracks().forEach((track) => track.stop());
  } finally {
    restoreExportPlayback(snapshot);
    setButtonBusy(downloadWebmButton, false);
  }
};

// GIF 导出：gif.js 编码 + Worker 脚本内联
const ensureGifWorkerScript = async () => {
  if (gifWorkerScriptUrl) return gifWorkerScriptUrl;
  const workerSource = await fetch(GIF_WORKER_URL).then((response) => {
    if (!response.ok) throw new Error('GIF worker unavailable');
    return response.text();
  });
  gifWorkerScriptUrl = URL.createObjectURL(new Blob([workerSource], { type: 'application/javascript' }));
  return gifWorkerScriptUrl;
};

const loadGifEncoder = () => {
  if (window.GIF) return ensureGifWorkerScript().then(() => window.GIF);
  if (gifEncoderLoader) return gifEncoderLoader;

  gifEncoderLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIF_SCRIPT_URL;
    script.async = true;
    script.addEventListener('load', async () => {
      try {
        if (!window.GIF) throw new Error('GIF encoder unavailable');
        await ensureGifWorkerScript();
        resolve(window.GIF);
      } catch (error) {
        reject(error);
      }
    }, { once: true });
    script.addEventListener('error', () => reject(new Error('GIF encoder failed to load')), { once: true });
    document.head.appendChild(script);
  });

  return gifEncoderLoader;
};

const exportGif = async () => {
  if (downloadGifButton?.classList.contains('is-busy')) {
    gifAbort = true;
    // 已经进入编码阶段时，采样循环不会再检查标志，必须让编码器自己中止
    try { activeGifEncoder?.abort(); } catch (_) {}
    return;
  }

  gifAbort = false;
  setButtonBusy(downloadGifButton, true, '编码中...');
  setExportStatus('正在加载 GIF 编码器...');
  let snapshot = null;

  try {
    const GIFEncoder = await loadGifEncoder();
    if (gifAbort) throw new Error('cancelled');
    const duration = Math.min(getExportDurationMs(), 8000);
    const frameDelay = Math.round(1000 / EXPORT_GIF_FPS);
    const frameCount = Math.max(8, Math.round(duration / frameDelay));
    const maxWidth = 960;
    const scale = Math.min(1, maxWidth / Math.max(1, canvas.width));
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = Math.max(2, Math.round(canvas.width * scale));
    frameCanvas.height = Math.max(2, Math.round(canvas.height * scale));
    const frameContext = frameCanvas.getContext('2d', { willReadFrequently: true });
    snapshot = beginExportPlayback();

    const gif = new GIFEncoder({
      workers: 2,
      quality: 12,
      width: frameCanvas.width,
      height: frameCanvas.height,
      workerScript: gifWorkerScriptUrl || GIF_WORKER_URL
    });
    activeGifEncoder = gif;

    gif.on('progress', (progress) => {
      setExportStatus(`正在编码 GIF ${(progress * 100).toFixed(0)}%...`);
    });

    const finished = new Promise((resolve, reject) => {
      gif.on('finished', resolve);
      gif.on('abort', () => reject(new Error('aborted')));
    });

    for (let index = 0; index < frameCount; index += 1) {
      if (gifAbort) {
        gif.abort();
        throw new Error('cancelled');
      }
      setExportStatus(`正在采样 GIF ${index + 1}/${frameCount}...`);
      render();
      frameContext.clearRect(0, 0, frameCanvas.width, frameCanvas.height);
      frameContext.drawImage(canvas, 0, 0, frameCanvas.width, frameCanvas.height);
      gif.addFrame(frameCanvas, { copy: true, delay: frameDelay });
      await wait(frameDelay);
    }

    if (gifAbort) throw new Error('cancelled');
    setExportStatus('正在编码 GIF 0%...');
    gif.render();
    const blob = await finished;
    if (gifAbort) throw new Error('cancelled');
    downloadBlob(blob, `GIF_dot_${getExportBaseName()}.gif`);
    setExportStatus('GIF 已生成并开始下载。');
    clearExportStatusSoon();
  } catch (error) {
    if (gifAbort || error?.message === 'cancelled' || error?.message === 'aborted') {
      setExportStatus('GIF 编码已取消。');
      clearExportStatusSoon();
    } else {
      setExportStatus('GIF 导出失败，可能是编码器加载受限，请先导出 WebM。');
      clearExportStatusSoon();
    }
  } finally {
    activeGifEncoder = null;
    restoreExportPlayback(snapshot);
    setButtonBusy(downloadGifButton, false);
  }
};

// ==================== SVG 导出 ====================
// 根据点的形状 / 颜色生成单个 SVG 元素（circle/rect/line）
const buildSvgMark = (x, y, strength, paper, ink, point, colourCtx) => {
  if (strength <= 0.018) return '';

  const baseRadius = state.step * 0.5 * state.scale;
  const radius = Math.max(0.05, baseRadius * (1 - state.sizeWeight + strength * state.sizeWeight));
  const colour = getMarkColour(point, paper, ink, strength, colourCtx);

  const fillColor = rgbToHex(colour);
  const opacity = state.allowTransparency
    ? clamp(0.18 + strength * 0.92, 0, 1)
    : 1;
  const rotateAttr = state.markRotation ? ` transform="rotate(${state.markRotation.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})"` : '';

  if (state.shape === 'dot') {
    return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${radius.toFixed(2)}" fill="${fillColor}" opacity="${opacity.toFixed(3)}"/>`;
  }

  if (state.shape === 'square') {
    const size = radius * 1.82;
    const half = size * 0.5;
    return `<rect x="${(x - half).toFixed(2)}" y="${(y - half).toFixed(2)}" width="${size.toFixed(2)}" height="${size.toFixed(2)}" fill="${fillColor}" opacity="${opacity.toFixed(3)}"${rotateAttr}/>`;
  }

  if (state.shape === 'triangle') {
    const r = radius;
    const w = r * 0.8660254;
    const p1 = `${x.toFixed(2)},${(y - r).toFixed(2)}`;
    const p2 = `${(x - w).toFixed(2)},${(y + r * 0.5).toFixed(2)}`;
    const p3 = `${(x + w).toFixed(2)},${(y + r * 0.5).toFixed(2)}`;
    return `<polygon points="${p1} ${p2} ${p3}" fill="${fillColor}" opacity="${opacity.toFixed(3)}"${rotateAttr}/>`;
  }

  if (state.shape === 'slash') {
    const halfDiag = radius;
    const strokeWidth = Math.max(1, radius * 0.88);
    return `<line x1="${(x - halfDiag).toFixed(2)}" y1="${(y - halfDiag).toFixed(2)}" x2="${(x + halfDiag).toFixed(2)}" y2="${(y + halfDiag).toFixed(2)}" stroke="${fillColor}" stroke-width="${strokeWidth.toFixed(2)}" stroke-linecap="round" opacity="${opacity.toFixed(3)}"${rotateAttr}/>`;
  }

  if (state.shape === 'plus') {
    const half = radius;
    const strokeWidth = Math.max(1, radius * 0.66);
    return (
      `<line x1="${(x - half).toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x + half).toFixed(2)}" y2="${y.toFixed(2)}" stroke="${fillColor}" stroke-width="${strokeWidth.toFixed(2)}" stroke-linecap="butt" opacity="${opacity.toFixed(3)}"${rotateAttr}/>` +
      `<line x1="${x.toFixed(2)}" y1="${(y - half).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(y + half).toFixed(2)}" stroke="${fillColor}" stroke-width="${strokeWidth.toFixed(2)}" stroke-linecap="butt" opacity="${opacity.toFixed(3)}"${rotateAttr}/>`
    );
  }

  const halfDiag = radius;
  const strokeWidth = Math.max(1, radius * 0.44);
  const strokeColor = fillColor;
  return (
    `<line x1="${(x - halfDiag).toFixed(2)}" y1="${(y - halfDiag).toFixed(2)}" x2="${(x + halfDiag).toFixed(2)}" y2="${(y + halfDiag).toFixed(2)}" stroke="${strokeColor}" stroke-width="${strokeWidth.toFixed(2)}" stroke-linecap="round" opacity="${opacity.toFixed(3)}"${rotateAttr}/>` +
    `<line x1="${(x + halfDiag).toFixed(2)}" y1="${(y - halfDiag).toFixed(2)}" x2="${(x - halfDiag).toFixed(2)}" y2="${(y + halfDiag).toFixed(2)}" stroke="${strokeColor}" stroke-width="${strokeWidth.toFixed(2)}" stroke-linecap="round" opacity="${opacity.toFixed(3)}"${rotateAttr}/>`
  );
};

// 收集当前素材所有点对应的 SVG 标记字符串
const collectSvgMarks = (paper, ink, colourCtx) => {
  const marks = [];
  for (const point of state.pointSets[state.activeIndex] || []) {
    marks.push(buildSvgMark(point.x, point.y, point.strength, paper, ink, point, colourCtx));
  }
  return marks.filter(Boolean);
};

// 组装完整的 SVG 文件字符串并触发下载
const exportSvg = () => {
  if (!isCreateMode() && state.sources.length === 0) {
    setExportStatus('请先上传或加载素材后再导出 SVG。');
    clearExportStatusSoon();
    return;
  }

  setExportStatus('正在生成 SVG...');

  const activeSource = state.sources[state.activeIndex]?.source || state.sources[0]?.source;
  const dims = getCanvasDimensions(activeSource);
  const width = dims.width;
  const height = dims.height;

  const wasPlaying = state.playing;
  if (wasPlaying) {
    state.playing = false;
    setMediaPlayback(false);
    updatePlayButton();
  }

  rebuildPointSets(dims.contentW, dims.contentH, dims.offsetX, dims.offsetY);

  const paper = hexToRgb(state.paper);
  const ink = hexToRgb(state.ink);
  const colourCtx = buildColourCtx();
  const marks = collectSvgMarks(paper, ink, colourCtx);

  const svgParts = [];
  svgParts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`);

  if (!state.transparent) {
    svgParts.push(`<rect width="${width}" height="${height}" fill="${state.paper}"/>`);
  }

  if (state.texture && !state.transparent) {
    const { grid, cx, cy, half, startX, endX, startY, endY } = buildTextureMetrics(width, height);
    const mid = hexToRgb(state.midInk);
    const stroke = `rgba(${mid.r},${mid.g},${mid.b},0.15)`;
    const dotFill = `rgba(${mid.r},${mid.g},${mid.b},0.1)`;
    const rotAttr = state.rotation ? ` transform="rotate(${state.rotation.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)})"` : '';

    svgParts.push(`<g stroke="${stroke}" stroke-width="1" fill="none"${rotAttr}>`);
    for (let x = startX; x < endX; x += grid) {
      svgParts.push(`<line x1="${x.toFixed(1)}" y1="${(cy - half).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(cy + half).toFixed(1)}"/>`);
    }
    for (let y = startY; y < endY; y += grid) {
      svgParts.push(`<line x1="${(cx - half).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(cx + half).toFixed(1)}" y2="${y.toFixed(1)}"/>`);
    }
    svgParts.push('</g>');

    svgParts.push(`<g fill="${dotFill}"${rotAttr}>`);
    for (let y = startY; y < endY; y += grid) {
      for (let x = startX; x < endX; x += grid) {
        svgParts.push(`<rect x="${Math.round(x)}" y="${Math.round(y)}" width="1" height="1"/>`);
      }
    }
    svgParts.push('</g>');
  }

  svgParts.push('<g>');
  for (const mark of marks) svgParts.push(mark);
  svgParts.push('</g>');
  svgParts.push('</svg>');

  const svgContent = svgParts.join('');
  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, `SVG_dot_${getExportBaseName()}.svg`);

  if (wasPlaying) {
    state.playing = true;
    updatePlayButton();
    setMediaPlayback(true);
    requestRenderLoop();
  } else {
    render();
  }

  setExportStatus('SVG 已生成并开始下载。');
  clearExportStatusSoon();
};

// ==================== 参数控件更新 ====================
// 从一个 input/control 元素同步对应 state 字段，并决定是否需要让点集失效
const updateControl = (control) => {
  const key = control.dataset.control;
  if (!key) return;

  if (control.type === 'checkbox') state[key] = control.checked;
  else if (control.type === 'range') {
    const raw = Number(control.value);
    state[key] = key === 'step' ? (23 - raw) : raw;
  } else state[key] = control.value;

  // 这些参数影响点集本身，修改后必须 rebuildPointSets
  if (['step', 'rotation', 'threshold', 'contrast', 'detail', 'highlightDetail', 'invert'].includes(key)) invalidatePointSets();
  if (['canvasRes', 'canvasPadding'].includes(key)) {
    resetView();
    invalidatePointSets();
  }
};

// ==================== 初始化 & 事件绑定 ====================
if (canvas && context) {
  loadSettingsFromStorage();

  let pendingRender = 0;
  let lastRenderAt = 0;
  // 合并短时间内多次 render 调用（同一帧内只触发一次）。
  // 拖拽时限制渲染频率，避免大画布上每个 pointermove 都重建整张点阵；点阵密度保持一致。
  const scheduleRender = () => {
    if (pendingRender) return;
    const run = () => {
      pendingRender = 0;
      lastRenderAt = performance.now();
      render();
      if (state.playing) requestRenderLoop();
    };
    const area = state.canvasW * state.canvasH;
    const interactiveDelay = area > 4_000_000 ? 45 : 30;
    const delay = state.draggingElement
      ? Math.max(0, interactiveDelay - (performance.now() - lastRenderAt))
      : 0;
    pendingRender = delay > 0 ? window.setTimeout(run, delay) : window.requestAnimationFrame(run);
  };

  window._scheduleRender = scheduleRender;

  updateOutputs();
  updatePlayButton();

  const canvasWrap = canvas.parentElement;

  // 把导入图像/添加元素、素材/元素列表移到顶栏右侧操作区
  const topbarLeft = document.querySelector('.topbar-left');
  const topbarRight = document.querySelector('.topbar-right');
  if (topbarLeft && topbarRight) {
    const desktopUpload = topbarLeft.querySelector('.btn-upload--desktop');
    const addWrap = topbarLeft.querySelector('.add-element-wrap');
    const elementWrap = topbarLeft.querySelector('.menu-wrap:not(.add-element-wrap)');
    const mobileUpload = topbarRight.querySelector('.btn-upload--mobile');
    const exportWrap = topbarRight.querySelector('.export-menu-wrap');
    const panelToggle = topbarRight.querySelector('.btn-panel-toggle');
    if (desktopUpload && mobileUpload) topbarRight.insertBefore(desktopUpload, mobileUpload);
    if (addWrap && exportWrap) topbarRight.insertBefore(addWrap, exportWrap);
    if (elementWrap && exportWrap) topbarRight.insertBefore(elementWrap, exportWrap);
    if (panelToggle) topbarLeft.appendChild(panelToggle);
    addWrap?.classList.add('is-right');
    elementWrap?.classList.add('is-right');
    topbarLeft.querySelector('.topbar-divider')?.remove();
  }

  // overlay 跟随预览区尺寸变化（面板折叠、窗口缩放等）
  if (typeof ResizeObserver !== 'undefined') {
    const overlayObserver = new ResizeObserver(() => {
      updateOverlay();
      updateCanvasScrollbars();
    });
    overlayObserver.observe(canvasWrap);
  }

  // 面板折叠切换（html.panel-collapsed 由 CSS 处理宽/高折叠）
  if (panelToggle) {
    const isMobile = () => window.matchMedia('(max-width: 640px)').matches;
    panelToggle.addEventListener('click', () => {
      document.documentElement.classList.toggle('panel-collapsed');
      // 桌面端：不重置，保持画布原位置和缩放
      // 移动端：等 CSS 过渡结束后再 resetView，确保 clientWidth 是最终值
      if (isMobile()) {
        const panel = document.querySelector('.control-panel');
        const handler = (e) => {
          if (e.propertyName === 'transform' || e.propertyName === 'margin-left') {
            panel.removeEventListener('transitionend', handler);
            resetView();
          }
        };
        panel.addEventListener('transitionend', handler);
        setTimeout(() => {
          panel.removeEventListener('transitionend', handler);
          resetView();
        }, 300);
      }
    });
  }

  // 移动端提示横幅：关闭只在当前页面生效，刷新后重新显示
  const mobileTip = document.querySelector('[data-mobile-tip]');
  const closeBtn = mobileTip?.querySelector('[data-mobile-tip-close]');
  // 兼容旧版本：清掉之前持久化的“已关闭”标记，让横幅重新出现
  try { localStorage.removeItem('halftone-factory:v1:mobileTipClosed'); } catch (_) {}
  closeBtn?.addEventListener('click', () => {
    mobileTip?.classList.add('hidden');
  });

  // 创作区域禁用浏览器右键菜单
  canvasWrap.addEventListener('contextmenu', (event) => event.preventDefault());

  // 画布交互：滚轮缩放（以鼠标位置为中心）
  canvasWrap.addEventListener('wheel', (event) => {
    event.preventDefault();
    const { x: mx, y: my } = getViewMetrics(canvasWrap).toLocal(event.clientX, event.clientY);

    const zoomFactor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
    const newScale = clamp(state.viewScale * zoomFactor, 0.1, 6);

    const localX = (mx - state.viewX) / state.viewScale;
    const localY = (my - state.viewY) / state.viewScale;

    state.viewScale = newScale;
    state.viewX = mx - localX * newScale;
    state.viewY = my - localY * newScale;
    applyView();
  }, { passive: false });

  // 悬浮滚动条：仅在对应轴溢出时显示，可拖动滑块平移画布
  const beginCanvasScrollDrag = (axis, event) => {
    const track = axis === 'x' ? canvasScrollbarX : canvasScrollbarY;
    const thumb = axis === 'x' ? canvasScrollbarThumbX : canvasScrollbarThumbY;
    if (!track || !thumb) return;
    const wrap = canvas?.parentElement;
    if (!wrap) return;
    const dims = getCanvasDimensions(null);
    const viewportSize = axis === 'x' ? wrap.clientWidth : wrap.clientHeight;
    const contentSize = (axis === 'x' ? dims.width : dims.height) * state.viewScale;
    const rawOverflow = contentSize - viewportSize;
    const overflow = rawOverflow > 0.5 ? rawOverflow + CANVAS_SCROLLBAR_GUTTER * 2 : 0;
    if (overflow <= 0.5) return;
    event.preventDefault();
    event.stopPropagation();
    const trackSize = axis === 'x' ? track.clientWidth : track.clientHeight;
    const usable = Math.max(0, trackSize - CANVAS_SCROLLBAR_ARROW * 2);
    const thumbSize = axis === 'x' ? thumb.offsetWidth : thumb.offsetHeight;
    const travel = Math.max(0, usable - thumbSize);
    const viewOffset = axis === 'x' ? state.viewX : state.viewY;
    canvasScrollDrag = {
      axis,
      startClient: axis === 'x' ? event.clientX : event.clientY,
      startScroll: clamp(CANVAS_SCROLLBAR_GUTTER - viewOffset, 0, overflow),
      overflow,
      trackSize,
      thumbSize,
      travel,
      track
    };
    track.classList.add('is-dragging');
    thumb.setPointerCapture?.(event.pointerId);
  };

  const bindCanvasScrollbar = (axis, track) => {
    track?.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      if (!event.target.classList.contains('canvas-scrollbar-thumb')) return;
      beginCanvasScrollDrag(axis, event);
    });
  };
  bindCanvasScrollbar('x', canvasScrollbarX);
  bindCanvasScrollbar('y', canvasScrollbarY);

  // 轨道两端箭头：按住连续平滑滚动
  let arrowScrollFrame = 0;
  let arrowScrollState = null;

  const stopArrowScroll = () => {
    if (arrowScrollFrame) cancelAnimationFrame(arrowScrollFrame);
    arrowScrollFrame = 0;
    arrowScrollState = null;
  };

  const scrollCanvasByArrow = (axis, direction, dt) => {
    const wrap = canvas?.parentElement;
    if (!wrap) return false;
    const dims = getCanvasDimensions(null);
    const viewportSize = axis === 'x' ? wrap.clientWidth : wrap.clientHeight;
    const contentSize = (axis === 'x' ? dims.width : dims.height) * state.viewScale;
    const rawOverflow = contentSize - viewportSize;
    if (rawOverflow <= 0.5) return false;
    const minView = -(rawOverflow + CANVAS_SCROLLBAR_GUTTER);
    const maxView = CANVAS_SCROLLBAR_GUTTER;
    const current = axis === 'x' ? state.viewX : state.viewY;
    const speed = 480;
    const step = clamp(speed * dt, 4, 12);
    const next = clamp(current - direction * step, minView, maxView);
    if (Math.abs(next - current) < 0.1) return false;
    if (axis === 'x') state.viewX = next;
    else state.viewY = next;
    applyView();
    return true;
  };

  const startArrowScroll = (axis, direction, event) => {
    event.preventDefault();
    event.stopPropagation();
    stopArrowScroll();
    const state = { last: performance.now() };
    arrowScrollState = state;
    const tick = (now) => {
      if (arrowScrollState !== state) return;
      const dt = Math.min(0.05, Math.max(0, (now - state.last) / 1000));
      state.last = now;
      if (scrollCanvasByArrow(axis, direction, dt)) {
        arrowScrollFrame = requestAnimationFrame(tick);
      } else {
        stopArrowScroll();
      }
    };
    arrowScrollFrame = requestAnimationFrame(tick);
  };

  document.querySelectorAll('[data-scroll-arrow]').forEach((arrow) => {
    arrow.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const track = arrow.closest('.canvas-scrollbar');
      if (!track) return;
      const axis = track.classList.contains('canvas-scrollbar-x') ? 'x' : 'y';
      arrow.setPointerCapture?.(event.pointerId);
      startArrowScroll(axis, Number(arrow.dataset.scrollArrow), event);
    });
  });

  window.addEventListener('pointerup', stopArrowScroll);
  window.addEventListener('pointercancel', stopArrowScroll);
  window.addEventListener('blur', stopArrowScroll);

  window.addEventListener('pointermove', (event) => {
    if (!canvasScrollDrag) return;
    const drag = canvasScrollDrag;
    const travel = drag.travel;
    if (travel <= 0) return;
    event.preventDefault();
    const client = drag.axis === 'x' ? event.clientX : event.clientY;
    const scroll = clamp(
      drag.startScroll + ((client - drag.startClient) / travel) * drag.overflow,
      0,
      drag.overflow
    );
    if (drag.axis === 'x') state.viewX = CANVAS_SCROLLBAR_GUTTER - scroll;
    else state.viewY = CANVAS_SCROLLBAR_GUTTER - scroll;
    applyView();
  }, { passive: false });

  const endCanvasScrollDrag = () => {
    if (!canvasScrollDrag) return;
    canvasScrollDrag.track.classList.remove('is-dragging');
    canvasScrollDrag = null;
  };
  window.addEventListener('pointerup', endCanvasScrollDrag);
  window.addEventListener('pointercancel', endCanvasScrollDrag);

  // 画布交互：指针拖拽平移 / 双指捏合缩放
  // 用 Map 追踪所有活动指针（支持触屏多指）
  const pointers = new Map();
  let gestureMode = null; // 'pan' | 'pinch' | null
  let spaceHeld = false;
  let lastCanvasHover = null;

  // 捏合手势的起始基准（用于按比例缩放且保持捏合中心位置不变）
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let pinchStartMidX = 0;
  let pinchStartMidY = 0;
  let pinchStartViewX = 0;
  let pinchStartViewY = 0;

  // 触屏/手写笔：判断落点是否在选中元素的手柄或界定框内
  const getTouchSelectedTarget = (event) => {
    const selected = getSelectedElement();
    if (!selected) return null;
    const p = canvasPointFromEvent(event);
    const dims = getCanvasDimensions(null);
    const grab = 10 / Math.max(0.05, p.scale);

    if (selected.type === 'gradient') {
      const handles = getGradientHandles(selected, dims.width, dims.height);
      const nearHandle = [handles.p1, handles.p2, handles.midPoint]
        .some((point) => distanceBetween(p, point) <= grab);
      return nearHandle ? 'handle' : null;
    }

    const h = getElementHandles(selected, dims.width, dims.height);
    const controlPoints = [h.rotate, ...h.handles];
    if (selected.shape === 'polygon') controlPoints.push(h.plus, h.minus);
    if (controlPoints.some((point) => distanceBetween(p, point) <= grab)) return 'handle';

    const dx = p.x - h.cx;
    const dy = p.y - h.cy;
    const cos = Math.cos(-h.rotation);
    const sin = Math.sin(-h.rotation);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    if (Math.abs(lx) <= h.rx + grab && Math.abs(ly) <= h.ry + grab) return 'box';
    return null;
  };

  canvasWrap.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // 创造模式按住空格：从任意位置平移画布，不选中/移动元素
    if (isCreateMode() && spaceHeld && event.pointerType !== 'touch') {
      gestureMode = null;
      state.draggingElement = false;
      state.dragChanged = false;
      canvasWrap.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvasWrap.style.cursor = 'grabbing';
      return;
    }
    // 画布尺寸编辑模式：拖拽边框手柄调整尺寸，空白处仅空格平移
    if (isCreateMode() && state.canvasEditMode) {
      if (editPointerId === null) {
        if (beginCanvasEdit(event)) {
          editPointerId = event.pointerId;
          state.draggingElement = true;
          state.dragChanged = false;
          canvasWrap.setPointerCapture(event.pointerId);
          canvasWrap.style.cursor = editDragCursor;
          return;
        }
      }
      if (event.pointerType === 'mouse') return;
      // 触屏在手柄之外仍可空白拖动平移
      canvasWrap.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvasWrap.style.cursor = 'grabbing';
      return;
    }
    // 创造模式：先尝试选中/拖拽元素或手柄
    if (isCreateMode() && editPointerId === null) {
      const touchLike = event.pointerType === 'touch' || event.pointerType === 'pen';
      if (touchLike) {
        const target = getTouchSelectedTarget(event);
        if (target === 'handle' && beginCanvasEdit(event)) {
          editPointerId = event.pointerId;
          state.draggingElement = true;
          state.dragChanged = false;
          canvasWrap.setPointerCapture(event.pointerId);
          canvasWrap.style.cursor = editDragCursor;
          return;
        }
        if (target === 'box') {
          const selected = getSelectedElement();
          if (selected) {
            const p = canvasPointFromEvent(event);
            selectElement(selected.id);
            editDrag = {
              kind: 'move',
              id: selected.id,
              start: p,
              origin: { x: selected.x, y: selected.y }
            };
            editDragCursor = 'grabbing';
            editPointerId = event.pointerId;
            state.draggingElement = true;
            state.dragChanged = false;
            canvasWrap.setPointerCapture(event.pointerId);
            canvasWrap.style.cursor = 'grabbing';
            return;
          }
        }
        // 没有选中元素，或落点在界定框外：直接平移画布
        gestureMode = null;
        state.draggingElement = false;
        state.dragChanged = false;
        canvasWrap.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        canvasWrap.style.cursor = 'grabbing';
        return;
      }
      if (beginCanvasEdit(event)) {
        editPointerId = event.pointerId;
        state.draggingElement = true;
        state.dragChanged = false;
        canvasWrap.setPointerCapture(event.pointerId);
        canvasWrap.style.cursor = editDragCursor;
        return;
      }
      // 鼠标未按空格时，空白处不平移
      return;
    }
    canvasWrap.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvasWrap.style.cursor = 'grabbing';
  });

  canvasWrap.addEventListener('pointermove', (event) => {
    lastCanvasHover = event;
    if (pointers.size === 0 && editPointerId === null && isCreateMode()) {
      canvasWrap.style.cursor = spaceHeld ? 'grab' : getCanvasHoverCursor(event);
    }
    if (!pointers.has(event.pointerId)) return;

    const prev = pointers.get(event.pointerId);
    prev.x = event.clientX;
    prev.y = event.clientY;

    if (pointers.size === 1) {
      // 单指模式：超过 3px 阈值后视为平移（避免与点击冲突）
      const [p] = pointers.values();
      const zoom = getViewMetrics(canvasWrap).zoom;
      if (gestureMode !== 'pan') {
        gestureMode = 'pan';
        p._panStartX = event.clientX;
        p._panStartY = event.clientY;
        p._panMoved = false;
      }
      if (!p._panMoved) {
        const dx = event.clientX - p._panStartX;
        const dy = event.clientY - p._panStartY;
        if (Math.abs(dx) + Math.abs(dy) > 3) {
          p._panMoved = true;
          p._panPrevX = event.clientX;
          p._panPrevY = event.clientY;
        }
      } else {
        state.viewX += (event.clientX - (p._panPrevX ?? event.clientX)) / zoom;
        state.viewY += (event.clientY - (p._panPrevY ?? event.clientY)) / zoom;
        p._panPrevX = event.clientX;
        p._panPrevY = event.clientY;
        applyView();
      }
    } else if (pointers.size === 2) {
      // 双指模式：捏合缩放（以两指中点为锚点）
      const pts = [...pointers.values()];
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      const dist = Math.hypot(dx, dy);
      const { x: midX, y: midY } = getViewMetrics(canvasWrap).toLocal(
        (pts[0].x + pts[1].x) / 2,
        (pts[0].y + pts[1].y) / 2
      );

      if (gestureMode !== 'pinch') {
        // 进入捏合：记录当前两指距离、中心点和视口作为基准
        gestureMode = 'pinch';
        pinchStartDist = dist;
        pinchStartScale = state.viewScale;
        pinchStartMidX = midX;
        pinchStartMidY = midY;
        pinchStartViewX = state.viewX;
        pinchStartViewY = state.viewY;
      } else {
        // 捏合中：按距离比例缩放，保持起始中心点不变
        const ratio = pinchStartDist > 0 ? dist / pinchStartDist : 1;
        const newScale = clamp(pinchStartScale * ratio, 0.1, 6);
        const localX = (pinchStartMidX - pinchStartViewX) / pinchStartScale;
        const localY = (pinchStartMidY - pinchStartViewY) / pinchStartScale;
        state.viewScale = newScale;
        state.viewX = midX - localX * newScale;
        state.viewY = midY - localY * newScale;
        applyView();
      }
    }
  });

  const endPointer = (event) => {
    const pointer = pointers.get(event.pointerId);
    const touchTap = isCreateMode()
      && pointer
      && event.pointerType !== 'mouse'
      && pointers.size === 1
      && gestureMode !== 'pinch'
      && !pointer._panMoved;
    endCanvasEdit(event);
    pointers.delete(event.pointerId);
    if (pointers.size === 0) {
      gestureMode = null;
      canvasWrap.style.cursor = isCreateMode()
        ? (spaceHeld ? 'grab' : getCanvasHoverCursor(event))
        : '';
    } else if (pointers.size === 1) {
      // 双指松手变单指：重置为平移起点，避免跳变
      const [p] = pointers.values();
      gestureMode = null;
      p._panStartX = p.x;
      p._panStartY = p.y;
      p._panMoved = false;
      p._panPrevX = p.x;
      p._panPrevY = p.y;
    }
    if (touchTap) {
      const p = canvasPointFromEvent({ clientX: pointer.x, clientY: pointer.y });
      const dims = getCanvasDimensions(null);
      let hit = null;
      for (let i = state.elements.length - 1; i >= 0; i -= 1) {
        const el = state.elements[i];
        if (el.type !== 'shape' && el.type !== 'text') continue;
        if (hitTestElement(el, p.x, p.y, dims.width, dims.height)) {
          hit = el;
          break;
        }
      }
      selectElement(hit?.id ?? null);
    }
  };

  canvasWrap.addEventListener('pointerup', endPointer);
  canvasWrap.addEventListener('pointercancel', endPointer);
  canvasWrap.addEventListener('pointerleave', (event) => {
    // 按住手柄拖到画布外时，pointerleave 不应结束拖拽（window 上会继续跟踪）
    if (editPointerId === event.pointerId) return;
    // 指针已登记为拖拽，或已被画布捕获时，不因离开画布而结束
    if (pointers.has(event.pointerId)) return;
    if (canvasWrap.hasPointerCapture?.(event.pointerId)) return;
    endPointer(event);
  });

  // 手柄拖拽统一在 window 上跟踪：即使指针移出画布区域、或 pointer capture 未生效，也能继续
  window.addEventListener('pointermove', (event) => {
    if (editPointerId !== null && event.pointerId === editPointerId) {
      updateCanvasEdit(event);
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (editPointerId !== null && event.pointerId === editPointerId) {
      endCanvasEdit(event);
      if (canvasWrap) canvasWrap.style.cursor = '';
    }
  });
  window.addEventListener('pointercancel', (event) => {
    if (editPointerId !== null && event.pointerId === editPointerId) {
      endCanvasEdit(event);
      if (canvasWrap) canvasWrap.style.cursor = '';
    }
  });

  // 缩放百分比浮层：滑块调缩放，适应按钮恢复画布适配视图
  const zoomItem = zoomLabel?.closest('.footer-zoom-item');
  const zoomPopoverController = createPopover(zoomPopover, zoomLabel);
  const setZoomPercent = (pct) => {
    const wrap = canvas?.parentElement;
    if (!wrap) return;
    const nextScale = clamp(pct / 100, 0.1, 6);
    const cx = wrap.clientWidth / 2;
    const cy = wrap.clientHeight / 2;
    const localX = (cx - state.viewX) / state.viewScale;
    const localY = (cy - state.viewY) / state.viewScale;
    state.viewScale = nextScale;
    state.viewX = cx - localX * nextScale;
    state.viewY = cy - localY * nextScale;
    applyView();
  };
  const closeZoomPopover = () => {
    zoomPopoverController.close();
  };
  const openZoomPopover = () => {
    if (!zoomPopover) return;
    updateStatusbar();
    zoomPopoverController.open();
  };
  zoomLabel?.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!zoomPopover) return;
    if (zoomPopover.classList.contains('is-open')) closeZoomPopover();
    else openZoomPopover();
  });
  zoomSlider?.addEventListener('input', () => {
    setZoomPercent(Number(zoomSlider.value));
  });
  zoomFitButton?.addEventListener('click', (event) => {
    event.stopPropagation();
    resetView();
    closeZoomPopover();
  });
  document.addEventListener('click', (event) => {
    if (!zoomPopover || !zoomPopover.classList.contains('is-open')) return;
    if (zoomItem?.contains(event.target) || zoomPopover.contains(event.target)) return;
    closeZoomPopover();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !zoomPopover || !zoomPopover.classList.contains('is-open')) return;
    event.preventDefault();
    event.stopPropagation();
    closeZoomPopover();
  }, true);

  // 画布交互：Ctrl+0 重置视图
  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === '0') {
      event.preventDefault();
      resetView();
      closeZoomPopover();
    }
  });

  applyView();
  updateSwatchAvailability();

  // 绑定所有 input/checkbox/range 的 change 事件
  controls.forEach((control) => {
    updateControl(control);
    control.addEventListener('input', () => {
      updateControl(control);
      if (control.type === 'range') {
        const pct = getRangePct(control);
        control.style.setProperty('--val-pct', pct.toFixed(2) + '%');
        const row = control.closest('.slider-row');
        if (row) row.style.setProperty('--val-pct', pct.toFixed(2) + '%');
      }
      scheduleRender();
    });
  });

  // 移动端或开启"滑块防误触"：点击 slider-head 弹出浮层大滑块
  const shouldUseSliderPopup = () =>
    window.matchMedia('(max-width: 640px)').matches || state.sliderAntiMistouch;

  document.querySelectorAll('.slider-row').forEach((row) => {
    const nativeRange = row.querySelector('input[type="range"]');
    const head = row.querySelector('.slider-head');
    if (!nativeRange || !head) return;

    head.addEventListener('click', () => {
      if (!shouldUseSliderPopup()) return;

      const label = head.querySelector('span')?.textContent || '';

      const popover = document.createElement('div');
      popover.className = 'slider-popover';
      popover.innerHTML = `
        <div class="slider-popover__backdrop"></div>
        <div class="slider-popover__panel">
          <div class="slider-popover__label">
            <span>${label}</span>
            <output></output>
          </div>
        </div>
      `;
      document.body.appendChild(popover);
      requestAnimationFrame(() => popover.classList.add('is-open'));

      const panel = popover.querySelector('.slider-popover__panel');
      const popOutput = popover.querySelector('output');
      popOutput.textContent = nativeRange.value;

      panel.appendChild(nativeRange);
      nativeRange.style.display = 'block';
      nativeRange.style.width = '100%';
      nativeRange.style.height = '44px';

      // 浮层里的滑块与原行是同一个节点，输入时同步浮层数值和行内进度
      const syncPopoverOutput = () => {
        popOutput.textContent = nativeRange.value;
        const pct = getRangePct(nativeRange);
        row.style.setProperty('--val-pct', pct.toFixed(2) + '%');
      };
      nativeRange.addEventListener('input', syncPopoverOutput);

      let closing = false;
      let restored = false;
      const restore = () => {
        if (restored) return;
        restored = true;
        nativeRange.removeEventListener('input', syncPopoverOutput);
        row.appendChild(nativeRange);
        nativeRange.style.display = '';
        nativeRange.style.width = '';
        nativeRange.style.height = '';
        popover.remove();
        document.removeEventListener('keydown', onKey);
      };
      const close = () => {
        if (closing) return;
        closing = true;
        popover.classList.remove('is-open');
        panel.addEventListener('transitionend', restore, { once: true });
        // 过渡被禁用（prefers-reduced-motion）时 transitionend 不会触发，兜底收尾
        window.setTimeout(restore, 400);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') close();
      };
      document.addEventListener('keydown', onKey);
      popover.querySelector('.slider-popover__backdrop').addEventListener('click', close);
    });
  });

  // 绑定 segmented button（形状/颜色/过渡/路径/画布基准）
  const bindSegmented = (buttons, datasetKey, stateKey, { onChange = () => {} } = {}) => {
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        state[stateKey] = btn.dataset[datasetKey];
        buttons.forEach((item) => item.classList.toggle('is-active', item === btn));
        onChange();
        scheduleRender();
      });
    });
  };

  bindSegmented(shapeButtons, 'shape', 'shape');
  bindSegmented(colorModeButtons, 'colorMode', 'colorMode', { onChange: updateSwatchAvailability });
  bindSegmented(canvasBaseButtons, 'canvasBase', 'canvasBase', { onChange: () => {
    resetView();
    invalidatePointSets();
  }});

  // 文件上传：每个 input 独立处理（可能有多入口）
  fileInputs.forEach(input => {
    input.addEventListener('change', () => {
      void loadMediaFiles(input.files);
      // 清空 value，否则连续选择同一个文件不会再触发 change
      input.value = '';
    });
  });

  // 主菜单 / 导出 / 工具菜单的开关逻辑
  menuToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (addPopover && !addPopover.hasAttribute('hidden')) closeAddMenu();
    if (exportPopover && !exportPopover.hasAttribute('hidden')) closeExportMenu();
    if (utilMenuPopover && !utilMenuPopover.hasAttribute('hidden')) closeUtilMenu();
    toggleMenu();
  });
  document.querySelector('[data-menu-close]')?.addEventListener('click', closeMenu);
  document.querySelector('[data-menu-clear]')?.addEventListener('click', async () => {
    if (isCreateMode()) {
      if (state.elements.length === 0) return;
      const ok = await showConfirm('确定要清空全部元素吗？此操作不可撤销。', { title: '清空全部元素', danger: true });
      if (!ok) return;
      state.elements = [];
      state.selectedElementId = null;
      state.creativeRevision += 1;
      state.creativeCanvas = null;
      state.creativeCanvasSig = '';
      state.pointSets = [];
      state.pointSetSignature = '';
      state.exportStatus = '';
      markCreativeContentChanged();
      renderMenu();
      render();
      closeMenu();
      return;
    }
    const ok = await showConfirm('确定要清空全部素材吗？此操作不可撤销。', { title: '清空全部素材', danger: true });
    if (!ok) return;
    // 先停播放再清素材，否则视频元素会带着播放状态被直接移除
    setMediaPlayback(false);
    clearObjectUrls();
    state.sources = [];
    state.activeIndex = 0;
    state.playing = false;
    state.pointSets = [];
    state.pointSetSignature = '';
    state.exportStatus = '';
    updatePlayButton();
    renderMenu();
    window._syncControlsFromState?.();
    render();
    setPanelDisabled(true);
    closeMenu();
  });

  // 导出菜单
  const exportController = createPopover(exportPopover, exportToggle);
  const openExportMenu = () => {
    if (!exportPopover || !exportToggle) return;
    showPopoverBackdrop();
    exportController.open();
  };
  const closeExportMenu = () => {
    if (!exportPopover || !exportToggle) return;
    hidePopoverBackdrop();
    exportController.close();
  };
  const toggleExportMenu = () => {
    if (!exportPopover) return;
    if (exportPopover.hasAttribute('hidden')) openExportMenu();
    else closeExportMenu();
  };
  exportToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (addPopover && !addPopover.hasAttribute('hidden')) closeAddMenu();
    if (menuPopover && !menuPopover.hasAttribute('hidden')) closeMenu();
    if (utilMenuPopover && !utilMenuPopover.hasAttribute('hidden')) closeUtilMenu();
    toggleExportMenu();
  });

  // 工具菜单（关于 / 设置）
  const utilController = createPopover(utilMenuPopover, utilMenuToggle);
  const openUtilMenu = () => {
    if (!utilMenuPopover || !utilMenuToggle) return;
    showPopoverBackdrop();
    utilController.open();
  };
  const closeUtilMenu = () => {
    if (!utilMenuPopover || !utilMenuToggle) return;
    hidePopoverBackdrop();
    utilController.close();
  };
  const toggleUtilMenu = () => {
    if (!utilMenuPopover) return;
    if (utilMenuPopover.hasAttribute('hidden')) openUtilMenu();
    else closeUtilMenu();
  };
  utilMenuToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (addPopover && !addPopover.hasAttribute('hidden')) closeAddMenu();
    if (menuPopover && !menuPopover.hasAttribute('hidden')) closeMenu();
    if (exportPopover && !exportPopover.hasAttribute('hidden')) closeExportMenu();
    toggleUtilMenu();
  });
  document.querySelector('[data-about]')?.addEventListener('click', () => {
    closeUtilMenu();
    showAbout();
  });
  document.querySelector('[data-settings]')?.addEventListener('click', () => {
    closeUtilMenu();
    showSettings();
  });

  // 添加元素菜单（创造模式）
  const addPopover = document.querySelector('[data-add-popover]');
  const addToggle = document.querySelector('[data-add-toggle]');
  const addController = createPopover(addPopover, addToggle);
  const openAddMenu = () => {
    if (!addPopover || !addToggle) return;
    showPopoverBackdrop();
    addController.open();
  };
  const closeAddMenu = () => {
    if (!addPopover || !addToggle) return;
    hidePopoverBackdrop();
    addController.close();
  };
  const toggleAddMenu = () => {
    if (!addPopover) return;
    if (addPopover.hasAttribute('hidden')) openAddMenu();
    else closeAddMenu();
  };
  addToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menuPopover && !menuPopover.hasAttribute('hidden')) closeMenu();
    if (exportPopover && !exportPopover.hasAttribute('hidden')) closeExportMenu();
    if (utilMenuPopover && !utilMenuPopover.hasAttribute('hidden')) closeUtilMenu();
    toggleAddMenu();
  });
  document.querySelectorAll('[data-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeAddMenu();
      addElement(btn.dataset.add);
    });
  });

  // 模式切换（图像 / 创造）
  document.querySelectorAll('[data-mode-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void switchMode(btn.dataset.modeSwitch);
    });
  });

  // 元素属性
  document.querySelector('[data-el-density]')?.addEventListener('input', (e) => {
    const el = getSelectedElement();
    if (!el || (el.type !== 'shape' && el.type !== 'text')) return;
    el.density = clamp(Number(e.target.value) || 0, 0, 1);
    markCreativeContentChanged();
  });
  document.querySelector('[data-el-mid]')?.addEventListener('input', (e) => {
    const el = getSelectedElement();
    if (!el || el.type !== 'gradient') return;
    el.mid = clamp(Number(e.target.value) || 0.5, 0.05, 0.95);
    markCreativeContentChanged();
  });
  document.querySelector('[data-el-softness]')?.addEventListener('input', (e) => {
    const el = getSelectedElement();
    if (!el || (el.type !== 'shape' && el.type !== 'text')) return;
    el.softness = clamp(Number(e.target.value) || 0, 0, 1);
    markCreativeContentChanged();
  });
  document.querySelector('[data-el-text]')?.addEventListener('input', (e) => {
    const el = getSelectedElement();
    if (!el || el.type !== 'text') return;
    el.text = e.target.value;
    markCreativeContentChanged();
  });
  document.querySelector('[data-el-font]')?.addEventListener('change', (e) => {
    const el = getSelectedElement();
    if (!el || el.type !== 'text') return;
    el.fontFamily = e.target.value || 'system';
    markCreativeContentChanged();
  });
  const fontsizeInput = document.querySelector('[data-el-fontsize]');
  fontsizeInput?.addEventListener('input', (e) => {
    const el = getSelectedElement();
    if (!el || el.type !== 'text') return;
    const raw = Number(e.target.value);
    if (!Number.isFinite(raw) || raw < 8) return;
    const dims = getCanvasDimensions(null);
    el.fontSize = raw / Math.max(1, dims.height);
    markCreativeContentChanged();
  });
  fontsizeInput?.addEventListener('change', (e) => {
    const el = getSelectedElement();
    if (!el || el.type !== 'text') return;
    const dims = getCanvasDimensions(null);
    const px = Math.max(8, Math.round(Number(e.target.value) || 8));
    el.fontSize = px / Math.max(1, dims.height);
    e.target.value = String(px);
    markCreativeContentChanged();
  });
  document.querySelector('[data-el-font-load]')?.addEventListener('click', () => {
    void loadLocalFonts(true);
  });
  void syncLocalFontAccess();
  document.querySelector('[data-el-sides]')?.addEventListener('input', (e) => {
    const el = getSelectedElement();
    if (!el || el.shape !== 'polygon') return;
    el.sides = clamp(Math.round(Number(e.target.value) || ELEMENT_MIN_SIDES), ELEMENT_MIN_SIDES, ELEMENT_MAX_SIDES);
    markCreativeContentChanged();
  });

  // 创造模式的画布颜色
  document.querySelectorAll('[data-create-color]').forEach((input) => {
    input.addEventListener('input', (e) => {
      if (input.dataset.createColor === 'ink') state.ink = e.target.value;
      else state.paper = e.target.value;
      invalidatePointSets();
      window._scheduleRender?.();
    });
  });

  // 创造模式的画布尺寸
  document.querySelectorAll('[data-canvas-size]').forEach((input) => {
    input.addEventListener('change', () => {
      const value = clamp(Math.round(Number(input.value) || 800), ELEMENT_MIN_SIZE, ELEMENT_MAX_SIZE);
      const oldW = state.canvasW;
      const oldH = state.canvasH;
      const nextW = input.dataset.canvasSize === 'w' ? value : oldW;
      const nextH = input.dataset.canvasSize === 'h' ? value : oldH;
      resizeElementsForCanvasChange(oldW, oldH, nextW, nextH, 0, 0);
      state.canvasW = nextW;
      state.canvasH = nextH;
      input.value = String(value);
      invalidatePointSets();
      updateElementPanel();
      window._scheduleRender?.();
    });
  });

  document.querySelector('[data-canvas-edit]')?.addEventListener('click', () => {
    if (!state.canvasEditMode) setCanvasEditMode(true);
  });

  document.querySelector('[data-canvas-edit-confirm]')?.addEventListener('click', () => {
    flushCanvasSizeInput();
    confirmCanvasEditMode();
  });

  document.querySelector('[data-canvas-edit-cancel]')?.addEventListener('click', () => {
    flushCanvasSizeInput();
    cancelCanvasEditMode();
  });

  // 全局点击/Esc：点击外部或按 Esc 关闭所有弹层
  document.addEventListener('click', (e) => {
    if (menuPopover && !menuPopover.hasAttribute('hidden') && !menuPopover.contains(e.target) && !menuToggle?.contains(e.target)) {
      closeMenu();
    }
    if (exportPopover && !exportPopover.hasAttribute('hidden') && !exportPopover.contains(e.target) && !exportToggle?.contains(e.target)) {
      closeExportMenu();
    }
    if (utilMenuPopover && !utilMenuPopover.hasAttribute('hidden') && !utilMenuPopover.contains(e.target) && !utilMenuToggle?.contains(e.target)) {
      closeUtilMenu();
    }
    if (addPopover && !addPopover.hasAttribute('hidden') && !addPopover.contains(e.target) && !addToggle?.contains(e.target)) {
      closeAddMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && isCreateMode()) {
      const active = document.activeElement;
      const tag = active?.tagName;
      const typing = active?.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (!typing) {
        spaceHeld = true;
        canvasWrap.classList.add('is-space-pan');
        if (canvasWrap.matches(':hover')) e.preventDefault();
        if (pointers.size > 0) canvasWrap.style.cursor = 'grabbing';
        else if (editPointerId === null) canvasWrap.style.cursor = 'grab';
      }
    }
    if (e.key === 'Escape') {
      if (state.canvasEditMode && !document.querySelector('.confirm-overlay')) {
        e.preventDefault();
        exitCanvasEditByKeyboard();
      } else {
        if (menuPopover && !menuPopover.hasAttribute('hidden')) closeMenu();
        if (exportPopover && !exportPopover.hasAttribute('hidden')) closeExportMenu();
        if (utilMenuPopover && !utilMenuPopover.hasAttribute('hidden')) closeUtilMenu();
        if (addPopover && !addPopover.hasAttribute('hidden')) closeAddMenu();
        if (isCreateMode() && state.selectedElementId) selectElement(null);
      }
    }
    if (e.key === 'Enter' && state.canvasEditMode && !document.querySelector('.confirm-overlay')) {
      e.preventDefault();
      flushCanvasSizeInput();
      confirmCanvasEditMode();
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && isCreateMode() && !state.canvasEditMode) {
      const tag = document.activeElement?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (!typing && !document.querySelector('.confirm-overlay') && state.selectedElementId) {
        e.preventDefault();
        deleteSelectedElement();
      }
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.code !== 'Space' || !spaceHeld) return;
    spaceHeld = false;
    canvasWrap.classList.remove('is-space-pan');
    if (pointers.size > 0) {
      canvasWrap.style.cursor = 'grabbing';
    } else if (editPointerId === null) {
      canvasWrap.style.cursor = lastCanvasHover ? getCanvasHoverCursor(lastCanvasHover) : '';
    }
  });

  window.addEventListener('blur', () => {
    spaceHeld = false;
    canvasWrap.classList.remove('is-space-pan');
  });

  // 播放/暂停按钮（视频/GIF 素材）
  playButton?.addEventListener('click', () => {
    state.playing = !state.playing;
    updatePlayButton();
    setMediaPlayback(state.playing);
    if (state.playing) requestRenderLoop();
    else render();
  });

  // 矢量缩放开关：缩放时 canvas 物理分辨率也跟着提升，让导出更清晰
  const vectorZoomToggle = document.querySelector('[data-vector-zoom]');
  if (vectorZoomToggle) {
    vectorZoomToggle.checked = state.vectorZoom;
    const vectorConfirm = document.querySelector('[data-vector-confirm]');
    const vectorConfirmOk = document.querySelector('[data-vector-ok]');
    const vectorConfirmCancel = document.querySelector('[data-vector-cancel]');
    const vectorConfirmController = createPopover(vectorConfirm, vectorZoomToggle);
    const closeVectorConfirm = (revert = true) => {
      if (revert) vectorZoomToggle.checked = state.vectorZoom;
      vectorConfirmController.close();
    };
    vectorZoomToggle.addEventListener('change', () => {
      if (vectorZoomToggle.checked) {
        if (state.vectorZoom) return;
        if (vectorConfirm) {
          vectorConfirmController.open();
          return;
        }
        state.vectorZoom = true;
        applyView();
        return;
      }
      closeVectorConfirm(false);
      state.vectorZoom = false;
      applyView();
    });
    vectorConfirmOk?.addEventListener('click', (event) => {
      event.stopPropagation();
      vectorConfirmController.close();
      vectorZoomToggle.checked = true;
      state.vectorZoom = true;
      applyView();
    });
    vectorConfirmCancel?.addEventListener('click', (event) => {
      event.stopPropagation();
      closeVectorConfirm(true);
    });
    document.addEventListener('click', (event) => {
      if (!vectorConfirm || vectorConfirm.hasAttribute('hidden')) return;
      if (vectorConfirm.contains(event.target) || vectorZoomToggle.closest('.vector-zoom-wrap')?.contains(event.target)) return;
      closeVectorConfirm(true);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !vectorConfirm || vectorConfirm.hasAttribute('hidden')) return;
      event.preventDefault();
      event.stopPropagation();
      closeVectorConfirm(true);
    }, true);
  }

  // PNG 导出：直接用 canvas.toDataURL，最简单
  const leaveCanvasEditForExport = () => {
    if (!state.canvasEditMode) return;
    setCanvasEditMode(false);
    render();
  };

  downloadPngButton?.addEventListener('click', () => {
    leaveCanvasEditForExport();
    if (!isCreateMode() && state.sources.length === 0) {
      setExportStatus('请先上传或加载素材后再导出。');
      clearExportStatusSoon();
      return;
    }
    const link = document.createElement('a');
    link.download = `PNG_dot_${getExportBaseName()}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

  downloadWebmButton?.addEventListener('click', () => {
    leaveCanvasEditForExport();
    void exportWebm();
  });

  downloadGifButton?.addEventListener('click', () => {
    leaveCanvasEditForExport();
    void exportGif();
  });

  downloadSvgButton?.addEventListener('click', () => {
    leaveCanvasEditForExport();
    exportSvg();
  });

  // ==================== 双向同步：state → 控件 ====================
  const syncControlsFromState = () => {
    controls.forEach((control) => {
      const key = control.dataset.control;
      if (!key) return;
      if (!(key in state)) return;
      const val = state[key];
      if (control.type === 'checkbox') control.checked = !!val;
      else if (control.type === 'range' || control.type === 'number') control.value = key === 'step' ? (23 - val) : val;
      else if (control.type === 'color') control.value = val;
      else control.value = val;
      const valueEl = control.parentElement?.querySelector('[data-value]');
      if (valueEl) valueEl.textContent = typeof val === 'number' ? +val.toFixed(2) : val;
    });
    [[shapeButtons, 'shape', 'shape'], [colorModeButtons, 'colorMode', 'colorMode'], [canvasBaseButtons, 'canvasBase', 'canvasBase']]
      .forEach(([btns, dk, sk]) => btns.forEach((btn) => btn.classList.toggle('is-active', btn.dataset[dk] === state[sk])));
    syncCanvasSizeInputs();
    syncCreateColorInputs();
    updateSwatchAvailability();
  };

  window._syncControlsFromState = syncControlsFromState;

  // 重置参数按钮
  document.querySelector('[data-reset-params]')?.addEventListener('click', async () => {
    const message = isCreateMode()
      ? '确定要重置参数吗？已放置的元素和画布设置不会被重置。'
      : '确定要重置本页参数吗？素材不会被清空。';
    const ok = await showConfirm(message, { title: '重置参数', danger: true });
    if (!ok) return;
    resetStaticParams();
  });

  // 禁用浏览器默认拖放；图像模式下允许把图片文件拖入打开
  let fileDragDepth = 0;
  const hasFileDrag = (event) => {
    const dt = event.dataTransfer;
    if (!dt) return false;
    if (Array.from(dt.types || []).includes('Files')) return true;
    return Array.from(dt.items || []).some((item) => item.kind === 'file');
  };
  const hasImageDrag = (event) => {
    const items = Array.from(event.dataTransfer?.items || []).filter((item) => item.kind === 'file');
    if (items.length === 0) return true;
    return items.some((item) => !item.type || item.type.startsWith('image/'));
  };
  const showDropHint = () => canvasDropHint?.classList.add('is-active');
  const hideDropHint = () => canvasDropHint?.classList.remove('is-active');

  document.addEventListener('dragenter', (event) => {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    fileDragDepth += 1;
    if (!isCreateMode() && hasImageDrag(event)) showDropHint();
    else hideDropHint();
  });
  document.addEventListener('dragover', (event) => {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    const accept = !isCreateMode() && hasImageDrag(event);
    if (event.dataTransfer) event.dataTransfer.dropEffect = accept ? 'copy' : 'none';
    if (accept) showDropHint();
    else hideDropHint();
  });
  document.addEventListener('dragleave', (event) => {
    if (event.relatedTarget === null) {
      fileDragDepth = 0;
      hideDropHint();
      return;
    }
    if (!hasFileDrag(event)) return;
    fileDragDepth = Math.max(0, fileDragDepth - 1);
    if (fileDragDepth === 0) hideDropHint();
  });
  document.addEventListener('drop', (event) => {
    event.preventDefault();
    fileDragDepth = 0;
    hideDropHint();
    if (isCreateMode()) return;
    const files = Array.from(event.dataTransfer?.files || []).filter(isImageFile);
    if (files.length === 0) return;
    event.stopPropagation();
    void loadMediaFiles(files);
  });
  document.addEventListener('dragend', () => {
    fileDragDepth = 0;
    hideDropHint();
  });
  document.addEventListener('dragstart', (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest('[draggable="true"]')) return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    fileDragDepth = 0;
    hideDropHint();
  });

  // 窗口 resize 只重绘，不重置缩放；保持当前缩放并重新居中
  let resizeRenderFrame = 0;
  window.addEventListener('resize', () => {
    applySliderAntiMistouch();
    if (resizeRenderFrame) return;
    resizeRenderFrame = window.requestAnimationFrame(() => {
      resizeRenderFrame = 0;
      centerCanvasAtCurrentZoom();
      render();
    });
  }, { passive: true });

  window.hfSwitchPanelTab = switchPanelTab;

  applySliderAntiMistouch();
  syncModeUi();
  syncCanvasSizeInputs();
  updateElementPanel();
  updateOverlay();

  // 按设置里的“启动时的模式”进入对应模式（创造模式不依赖素材）
  const startInCreate = state.startMode === 'create';
  if (startInCreate) {
    applyMode('create');
    setPanelDisabled(false);
  }

  // 最后：加载默认示例素材（内嵌的默认图 / 演示图）
  if (state.loadDemoOnStart) {
    void loadDemoSources();
  } else if (!startInCreate) {
    setPanelDisabled(true);
    render();
  }

  showWelcome();
}