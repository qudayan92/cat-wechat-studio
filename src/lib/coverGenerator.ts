import { TONE_META } from '../constants';
import type { GeminiAspectRatio } from './geminiImage';
import type { ThemeKey, Tone } from '../types';

export interface CoverCardOptions {
  title: string;
  accountName: string;
  tone: Tone;
  theme: ThemeKey;
  subtitle?: string;
  aspectRatio?: GeminiAspectRatio;
  width?: number;
  height?: number;
  platformName?: string;
}

export function resolveCoverCanvasDimensions(
  aspectRatio: GeminiAspectRatio = '21:9',
  customWidth?: number,
  customHeight?: number,
): {
  width: number;
  height: number;
  portrait: boolean;
} {
  if (
    typeof customWidth === 'number' &&
    typeof customHeight === 'number' &&
    Number.isFinite(customWidth) &&
    Number.isFinite(customHeight) &&
    customWidth >= 240 &&
    customHeight >= 240
  ) {
    const width = Math.min(2400, Math.round(customWidth));
    const height = Math.min(2400, Math.round(customHeight));
    return { width, height, portrait: height > width };
  }
  const map: Record<string, { width: number; height: number }> = {
    '21:9': { width: 900, height: 383 },
    '16:9': { width: 960, height: 540 },
    '3:2': { width: 900, height: 600 },
    '4:3': { width: 880, height: 660 },
    '5:4': { width: 900, height: 720 },
    '1:1': { width: 720, height: 720 },
    '4:5': { width: 720, height: 900 },
    '3:4': { width: 720, height: 960 },
    '2:3': { width: 640, height: 960 },
    '9:16': { width: 540, height: 960 },
  };
  const dim = map[aspectRatio] || { width: 900, height: 383 };
  return { ...dim, portrait: dim.height > dim.width };
}

const COVER_PALETTES: Record<
  ThemeKey,
  { bgTop: string; bgBottom: string; accent: string; text: string; muted: string; chipBg: string; border: string }
> = {
  minimal: {
    bgTop: '#FAF9F6',
    bgBottom: '#F1EFEA',
    accent: '#18181B',
    text: '#18181B',
    muted: '#6B6B73',
    chipBg: '#EAE7E0',
    border: 'rgba(24, 24, 27, 0.12)',
  },
  warm: {
    bgTop: '#FFF7F0',
    bgBottom: '#FCE8D5',
    accent: '#D95D24',
    text: '#2B1F18',
    muted: '#7B6254',
    chipBg: 'rgba(217, 93, 36, 0.12)',
    border: 'rgba(217, 93, 36, 0.22)',
  },
  emerald: {
    bgTop: '#F3FBF7',
    bgBottom: '#E0F2EA',
    accent: '#0F6E52',
    text: '#142922',
    muted: '#4C6B60',
    chipBg: 'rgba(15, 110, 82, 0.12)',
    border: 'rgba(15, 110, 82, 0.22)',
  },
  apricot: {
    bgTop: '#FDF9F3',
    bgBottom: '#F5E8D7',
    accent: '#B86B35',
    text: '#332922',
    muted: '#7D6A5B',
    chipBg: 'rgba(184, 107, 53, 0.13)',
    border: 'rgba(184, 107, 53, 0.22)',
  },
  radio: {
    bgTop: '#F4F7FA',
    bgBottom: '#E2EBF3',
    accent: '#3E5C76',
    text: '#1D2833',
    muted: '#5A6C7E',
    chipBg: 'rgba(62, 92, 118, 0.13)',
    border: 'rgba(62, 92, 118, 0.22)',
  },
};

/** 将中英文标题按视觉宽度折行（纯函数，便于单测） */
export function wrapCoverLines(text: string, maxUnitsPerLine = 16, maxLines = 2): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return ['猫宠精选推文'];

  const lines: string[] = [];
  let current = '';
  let units = 0;

  for (const ch of Array.from(clean)) {
    const w = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1 : 0.55;
    if (units + w > maxUnitsPerLine && current) {
      lines.push(current);
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
        return lines;
      }
      current = ch;
      units = w;
    } else {
      current += ch;
      units += w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * 使用 HTML5 Canvas 离线生成适配多平台比例的杂志风封面/兴趣卡 PNG Data URL
 */
export function renderEditorialCoverDataUrl(opts: CoverCardOptions): string {
  const { width, height, portrait } = resolveCoverCanvasDimensions(
    opts.aspectRatio || '21:9',
    opts.width,
    opts.height,
  );
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas 封面渲染');

  const palette = COVER_PALETTES[opts.theme] ?? COVER_PALETTES.warm;
  const toneLabel = TONE_META[opts.tone]?.label ?? '科普干货';
  const chipText = `${opts.platformName ? `${opts.platformName} · ` : ''}${toneLabel} · ${opts.accountName.trim() || '猫宠创作台'}`;

  // 1. 柔和纸感渐变背景
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. 装饰构图（竖版放下半部，横版放右侧）
  const cx = portrait ? width / 2 : width - 96;
  const cy = portrait ? height - 190 : height / 2 + 4;
  ctx.save();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, portrait ? 116 : 138, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, portrait ? 78 : 96, 0, Math.PI * 2);
  ctx.stroke();

  // 极简猫咪剪影线稿
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy - 10);
  ctx.lineTo(cx - 30, cy - 44);
  ctx.lineTo(cx - 10, cy - 26);
  ctx.quadraticCurveTo(cx, cy - 30, cx + 10, cy - 26);
  ctx.lineTo(cx + 30, cy - 44);
  ctx.lineTo(cx + 34, cy - 10);
  ctx.quadraticCurveTo(cx + 42, cy + 32, cx, cy + 38);
  ctx.quadraticCurveTo(cx - 42, cy + 32, cx - 34, cy - 10);
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(cx - 13, cy + 2, 3.2, 0, Math.PI * 2);
  ctx.arc(cx + 13, cy + 2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (portrait) {
    // 竖版/兴趣卡排版
    ctx.fillStyle = palette.accent;
    ctx.fillRect(54, 60, width - 108, 5);

    ctx.font = '600 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    const chipW = Math.min(ctx.measureText(chipText).width + 32, width - 108);
    ctx.fillStyle = palette.chipBg;
    ctx.beginPath();
    ctx.roundRect(54, 92, chipW, 38, 19);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.textBaseline = 'middle';
    ctx.fillText(chipText, 70, 111, width - 140);

    const maxUnits = width <= 560 ? 9 : 11;
    const titleLines = wrapCoverLines(opts.title, maxUnits, 3);
    ctx.fillStyle = palette.text;
    ctx.font = `700 ${width <= 560 ? 40 : 46}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = 'top';
    titleLines.forEach((line, i) => {
      ctx.fillText(line, 54, 176 + i * 66, width - 108);
    });

    const sub = (opts.subtitle || '').trim();
    if (sub) {
      const subLines = wrapCoverLines(sub, width <= 560 ? 18 : 22, 2);
      ctx.fillStyle = palette.muted;
      ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
      subLines.forEach((line, i) => {
        ctx.fillText(line, 54, 410 + i * 34, width - 108);
      });
    }
  } else {
    // 横版/方形排版
    ctx.fillStyle = palette.accent;
    ctx.fillRect(54, 54, 5, height - 108);

    ctx.font = '600 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    const chipW = Math.min(ctx.measureText(chipText).width + 32, 520);
    ctx.fillStyle = palette.chipBg;
    ctx.beginPath();
    ctx.roundRect(84, 56, chipW, 36, 18);
    ctx.fill();

    ctx.fillStyle = palette.accent;
    ctx.textBaseline = 'middle';
    ctx.fillText(chipText, 100, 74, 490);

    const titleLines = wrapCoverLines(opts.title, 14, 2);
    ctx.fillStyle = palette.text;
    ctx.font = '700 42px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'top';
    titleLines.forEach((line, i) => {
      ctx.fillText(line, 84, 128 + i * 62, width - 300);
    });

    const sub = (opts.subtitle || '').trim();
    if (sub) {
      const subLine = wrapCoverLines(sub, 28, 1)[0];
      ctx.fillStyle = palette.muted;
      ctx.font = '400 20px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(subLine, 84, Math.min(height - 96, 282), width - 300);
    }
  }

  // 细边框收口
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  return canvas.toDataURL('image/png');
}

export type OverlayTemplate = 'bottom_cinema' | 'top_magazine' | 'center_glass' | 'cat_os_bubble';

export const OVERLAY_TEMPLATE_META: Record<OverlayTemplate, { label: string; desc: string }> = {
  bottom_cinema: { label: '底部暗角大字', desc: '小红书/抖音高点击电影感底部渐变' },
  top_magazine: { label: '顶部杂志报头', desc: '完整保留下半部猫咪主体画面' },
  center_glass: { label: '居中金句浮卡', desc: '高级毛玻璃卡片，适合兴趣卡与贴图' },
  cat_os_bubble: { label: '猫片OS双气泡', desc: '实拍猫片头顶小猫内心OS气泡 + 底部铲屎官吐槽字幕' },
};

export interface PhotoOverlayOptions {
  sourceUrl: string;
  title: string;
  badge?: string;
  /** 仅 cat_os_bubble 模式可选：底部铲屎官画外音吐槽字幕 */
  ownerCaption?: string;
  footer?: string;
  template: OverlayTemplate;
  accentColor?: string;
  targetWidth?: number;
  targetHeight?: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('加载底图失败（如为外链图片可能受跨域限制，建议使用本地上传或 AI 生图）'));
    img.src = src;
  });
}

/**
 * 将大字标题、角标与底部水印叠加到实拍图或 AI 生成图上，输出高清成品 PNG Data URL
 */
export async function composePhotoCardDataUrl(opts: PhotoOverlayOptions): Promise<string> {
  const img = await loadImageElement(opts.sourceUrl);
  const width = Math.min(2048, Math.max(480, Math.round(opts.targetWidth || img.naturalWidth || 1080)));
  const height = Math.min(2048, Math.max(320, Math.round(opts.targetHeight || img.naturalHeight || 1080)));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas 叠字渲染');

  // 1. 等比裁切铺满画布 (object-cover)
  const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dstRatio = width / height;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

  const accent = opts.accentColor || '#F08A3C';
  const padX = Math.round(width * 0.065);
  const maxTextWidth = width - padX * 2;
  const baseFont = Math.round(Math.min(width, height) * (height > width ? 0.068 : 0.088));
  const titleFontSize = Math.max(26, Math.min(64, baseFont));
  const unitsPerLine = Math.max(9, Math.floor(maxTextWidth / (titleFontSize * 1.02)));
  const titleLines = wrapCoverLines(opts.title, unitsPerLine, height > width ? 3 : 2);
  const lineHeight = Math.round(titleFontSize * 1.32);
  const badgeText = (opts.badge || '').trim();
  const footerText = (opts.footer || '').trim();

  if (opts.template === 'bottom_cinema') {
    // 底部柔和暗角渐变
    const grad = ctx.createLinearGradient(0, height * 0.42, 0, height);
    grad.addColorStop(0, 'rgba(10, 11, 16, 0)');
    grad.addColorStop(0.55, 'rgba(10, 11, 16, 0.56)');
    grad.addColorStop(1, 'rgba(10, 11, 16, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height * 0.42, width, height * 0.58);

    const footerH = footerText ? Math.round(titleFontSize * 0.65) : 0;
    const blockH = titleLines.length * lineHeight + footerH + (badgeText ? 46 : 0);
    let cursorY = height - Math.round(height * 0.065) - blockH;

    if (badgeText) {
      const badgeFont = Math.max(15, Math.round(titleFontSize * 0.38));
      ctx.font = `600 ${badgeFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const bw = Math.min(ctx.measureText(badgeText).width + 28, maxTextWidth);
      const bh = Math.round(badgeFont * 1.85);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(padX, cursorY, bw, bh, bh / 2);
      ctx.fill();
      ctx.fillStyle = '#14100C';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, padX + 14, cursorY + bh / 2, bw - 28);
      cursorY += bh + 14;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${titleFontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    titleLines.forEach((line, i) => {
      ctx.fillText(line, padX, cursorY + i * lineHeight, maxTextWidth);
    });
    ctx.shadowBlur = 0;

    if (footerText) {
      const fSize = Math.max(14, Math.round(titleFontSize * 0.36));
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = `500 ${fSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillText(footerText, padX, cursorY + titleLines.length * lineHeight + 8, maxTextWidth);
    }
  } else if (opts.template === 'top_magazine') {
    const headerH = Math.min(height * 0.44, Math.round(titleLines.length * lineHeight + (badgeText ? 76 : 48) + 28));
    ctx.fillStyle = 'rgba(250, 248, 244, 0.94)';
    ctx.fillRect(0, 0, width, headerH);
    ctx.fillStyle = accent;
    ctx.fillRect(0, headerH - 4, width, 4);

    let cursorY = 24;
    if (badgeText) {
      const badgeFont = Math.max(14, Math.round(titleFontSize * 0.36));
      ctx.font = `600 ${badgeFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillStyle = accent;
      ctx.textBaseline = 'top';
      ctx.fillText(badgeText, padX, cursorY, maxTextWidth);
      cursorY += Math.round(badgeFont * 1.65);
    }

    ctx.fillStyle = '#18181B';
    ctx.font = `700 ${titleFontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = 'top';
    titleLines.forEach((line, i) => {
      ctx.fillText(line, padX, cursorY + i * lineHeight, maxTextWidth);
    });

    if (footerText) {
      const fSize = Math.max(13, Math.round(titleFontSize * 0.34));
      ctx.font = `600 ${fSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const fw = ctx.measureText(footerText).width + 24;
      const fh = Math.round(fSize * 1.9);
      ctx.fillStyle = 'rgba(18, 19, 24, 0.72)';
      ctx.beginPath();
      ctx.roundRect(width - padX - fw, height - fh - 22, fw, fh, fh / 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(footerText, width - padX - fw + 12, height - fh / 2 - 22);
    }
  } else if (opts.template === 'cat_os_bubble') {
    // F07：实拍猫片「头顶小猫内心 OS 对话气泡 + 底部铲屎官画外音吐槽字幕」
    const bubblePadX = Math.round(width * 0.05);
    const bubbleW = width - padX * 2;
    const osFont = Math.max(20, Math.min(44, Math.round(Math.min(width, height) * 0.044)));
    const osLineH = Math.round(osFont * 1.42);
    const osLines = wrapCoverLines(opts.title, Math.max(11, Math.floor((bubbleW - bubblePadX * 2) / (osFont * 1.02))), 3);
    const tagH = Math.round(osFont * 1.25);
    const bubbleH = tagH + osLines.length * osLineH + 34;
    const bubbleX = padX;
    const bubbleY = Math.round(height * 0.055);

    // 暖奶油毛玻璃对话框主体 + 指向画面中央猫咪的小尾巴
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(255, 250, 244, 0.94)';
    ctx.beginPath();
    ctx.roundRect(bubbleX, bubbleY, bubbleW, bubbleH, 22);
    ctx.fill();

    // 气泡底部三角小尾巴
    const tailCenterX = Math.round(width * 0.48);
    ctx.beginPath();
    ctx.moveTo(tailCenterX - 14, bubbleY + bubbleH - 1);
    ctx.lineTo(tailCenterX + 14, bubbleY + bubbleH - 1);
    ctx.lineTo(tailCenterX - 2, bubbleY + bubbleH + 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bubbleX, bubbleY, bubbleW, bubbleH, 22);
    ctx.stroke();

    // 气泡顶部角色胶囊
    const roleLabel = badgeText || '小猫真实内心 OS';
    const roleFont = Math.max(13, Math.round(osFont * 0.56));
    ctx.font = `700 ${roleFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillStyle = accent;
    ctx.textBaseline = 'top';
    ctx.fillText(roleLabel, bubbleX + bubblePadX, bubbleY + 14, bubbleW - bubblePadX * 2);

    // 小猫内心 OS 正文
    ctx.fillStyle = '#1C1613';
    ctx.font = `700 ${osFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    osLines.forEach((line, idx) => {
      ctx.fillText(line, bubbleX + bubblePadX, bubbleY + 18 + tagH + idx * osLineH, bubbleW - bubblePadX * 2);
    });

    // 底部电影感铲屎官画外音吐槽字幕条
    const ownerText = (opts.ownerCaption || '').trim() || '铲屎官画外音：表面一脸无辜，背地里心眼比谁都多';
    const grad = ctx.createLinearGradient(0, height * 0.72, 0, height);
    grad.addColorStop(0, 'rgba(10, 11, 16, 0)');
    grad.addColorStop(1, 'rgba(10, 11, 16, 0.86)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height * 0.72, width, height * 0.28);

    const subFont = Math.max(16, Math.round(osFont * 0.72));
    const subLines = wrapCoverLines(ownerText, Math.max(14, Math.floor(maxTextWidth / (subFont * 1.02))), 2);
    const subStartY = height - Math.round(height * 0.055) - subLines.length * Math.round(subFont * 1.4);
    ctx.fillStyle = '#FFF6EC';
    ctx.font = `600 ${subFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 8;
    subLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, subStartY + idx * Math.round(subFont * 1.4), maxTextWidth);
    });
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  } else {
    // center_glass：居中高级毛玻璃浮卡
    const cardPadX = Math.round(width * 0.06);
    const cardPadY = Math.round(titleFontSize * 0.75);
    const cardW = Math.round(width * 0.84);
    const cardInnerW = cardW - cardPadX * 2;
    const badgeH = badgeText ? Math.round(titleFontSize * 0.75) : 0;
    const footerH = footerText ? Math.round(titleFontSize * 0.65) : 0;
    const cardH = Math.min(height * 0.72, cardPadY * 2 + badgeH + titleLines.length * lineHeight + footerH + 16);
    const cardX = Math.round((width - cardW) / 2);
    const cardY = Math.round((height - cardH) / 2);

    ctx.fillStyle = 'rgba(16, 17, 23, 0.72)';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();

    let cursorY = cardY + cardPadY;
    ctx.textAlign = 'center';

    if (badgeText) {
      const badgeFont = Math.max(14, Math.round(titleFontSize * 0.36));
      ctx.font = `600 ${badgeFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillStyle = accent;
      ctx.textBaseline = 'top';
      ctx.fillText(badgeText, width / 2, cursorY, cardInnerW);
      cursorY += badgeH;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${titleFontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = 'top';
    titleLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, cursorY + i * lineHeight, cardInnerW);
    });

    if (footerText) {
      const fSize = Math.max(14, Math.round(titleFontSize * 0.34));
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = `500 ${fSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillText(footerText, width / 2, cursorY + titleLines.length * lineHeight + 10, cardInnerW);
    }
    ctx.textAlign = 'left';
  }

  return canvas.toDataURL('image/png');
}

export interface CarouselSlide {
  index: number;
  total: number;
  heading: string;
  bullets: string[];
}

/** 从当前草稿自动提取 3–6 张轮播干货卡内容结构（纯函数） */
export function extractCarouselSlides(args: {
  title: string;
  summary?: string;
  article: string;
  count?: number;
}): CarouselSlide[] {
  const total = Math.max(2, Math.min(6, args.count || 3));
  const cleanLine = (s: string) =>
    s
      .replace(/^#+\s*/, '')
      .replace(/^[-*•]\s+/, '')
      .replace(/^>\s*/, '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .trim();

  const lines = (args.article || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  const sections: { heading: string; bullets: string[] }[] = [];
  let cur: { heading: string; bullets: string[] } | null = null;

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (cur) sections.push(cur);
      cur = { heading: cleanLine(line), bullets: [] };
    } else if (!/^!\[/.test(line) && line !== '---') {
      const cleaned = cleanLine(line);
      if (!cleaned) continue;
      if (!cur) cur = { heading: '核心要点', bullets: [] };
      if (cur.bullets.length < 4) {
        cur.bullets.push(cleaned.length > 52 ? `${cleaned.slice(0, 52)}…` : cleaned);
      }
    }
  }
  if (cur) sections.push(cur);

  const slides: CarouselSlide[] = [
    {
      index: 1,
      total,
      heading: args.title.trim() || '养猫实操干货卡',
      bullets: [args.summary?.trim() || '右滑查看完整避坑要点，建议先点赞收藏。'],
    },
  ];

  for (let i = 1; i < total; i++) {
    const sec = sections[i - 1];
    slides.push({
      index: i + 1,
      total,
      heading: sec?.heading || `核心要点 0${i}`,
      bullets:
        sec && sec.bullets.length > 0
          ? sec.bullets
          : ['观察日常进食、饮水与猫砂团变化', '环境与饮食调整预留 7 天过渡期', '异常持续超过 24 小时及时就医'],
    });
  }
  return slides;
}

/** 离线 Canvas 渲染单张杂志风轮播干货卡（支持 3:4 / 9:16 等平台尺寸） */
export function renderCarouselSlideDataUrl(
  slide: CarouselSlide,
  opts: {
    accountName: string;
    theme: ThemeKey;
    aspectRatio?: GeminiAspectRatio;
    width?: number;
    height?: number;
    platformName?: string;
  },
): string {
  const { width, height } = resolveCoverCanvasDimensions(opts.aspectRatio || '3:4', opts.width, opts.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas 渲染');

  const palette = COVER_PALETTES[opts.theme] ?? COVER_PALETTES.warm;
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const pad = Math.round(width * 0.08);
  const innerW = width - pad * 2;
  const fontStack = '"PingFang SC", "Microsoft YaHei", sans-serif';

  // 顶部账号与页码
  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${Math.max(18, Math.round(width * 0.024))}px ${fontStack}`;
  ctx.textBaseline = 'top';
  ctx.fillText(`${opts.platformName || '猫宠干货卡'} · ${opts.accountName || '猫宠创作台'}`, pad, pad);

  const pageTag = `${String(slide.index).padStart(2, '0')} / ${String(slide.total).padStart(2, '0')}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.muted;
  ctx.fillText(pageTag, width - pad, pad);
  ctx.textAlign = 'left';

  // 分隔细线
  ctx.fillStyle = palette.border;
  ctx.fillRect(pad, pad + 38, innerW, 2);

  // 卡片主标题
  const titleSize = Math.max(30, Math.round(width * 0.052));
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${titleSize}px ${fontStack}`;
  const titleLines = wrapCoverLines(slide.heading, 12, 3);
  let cursorY = pad + 68;
  for (const line of titleLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += Math.round(titleSize * 1.38);
  }
  cursorY += 24;

  // 要点卡片列表
  const itemFontSize = Math.max(20, Math.round(width * 0.03));
  ctx.font = `400 ${itemFontSize}px ${fontStack}`;
  for (let i = 0; i < slide.bullets.length; i++) {
    const bLines = wrapCoverLines(slide.bullets[i], 18, 3);
    const boxH = bLines.length * Math.round(itemFontSize * 1.48) + 34;
    if (cursorY + boxH > height - pad - 48) break;

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    ctx.roundRect(pad, cursorY, innerW, boxH, 18);
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.fillRect(pad + 16, cursorY + 18, 5, boxH - 36);

    ctx.fillStyle = palette.text;
    let ly = cursorY + 17;
    for (const bl of bLines) {
      ctx.fillText(bl, pad + 34, ly);
      ly += Math.round(itemFontSize * 1.48);
    }
    cursorY += boxH + 18;
  }

  // 底部滑屏提示
  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${Math.max(16, Math.round(width * 0.022))}px ${fontStack}`;
  ctx.fillText(
    slide.index < slide.total ? '左滑查看下一张要点 →' : '点赞收藏防走丢 · 评论区晒你家主子',
    pad,
    height - pad - 24,
  );

  return canvas.toDataURL('image/png');
}

/** 为透明背景猫咪图自动添加贴纸白色描边 + 柔光投影 + 可选短标签（PNG Data URL） */
export async function applyStickerOutlineDataUrl(
  imageUrl: string,
  opts: { borderPx?: number; label?: string } = {},
): Promise<string> {
  const img = await loadImageElement(imageUrl);
  const border = Math.max(6, Math.min(28, opts.borderPx ?? 14));
  const pad = border * 2 + 20;
  const width = (img.naturalWidth || 720) + pad * 2;
  const height = (img.naturalHeight || 720) + pad * 2 + (opts.label?.trim() ? 48 : 0);

  // 先生成纯白色剪影用于多角度描边
  const silCanvas = document.createElement('canvas');
  silCanvas.width = img.naturalWidth || 720;
  silCanvas.height = img.naturalHeight || 720;
  const sctx = silCanvas.getContext('2d');
  if (!sctx) throw new Error('当前浏览器不支持 Canvas 描边处理');
  sctx.drawImage(img, 0, 0, silCanvas.width, silCanvas.height);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#FFFFFF';
  sctx.fillRect(0, 0, silCanvas.width, silCanvas.height);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化贴纸画布');

  const steps = 16;
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  for (let i = 0; i < steps; i++) {
    const angle = (Math.PI * 2 * i) / steps;
    const dx = Math.cos(angle) * border;
    const dy = Math.sin(angle) * border;
    ctx.drawImage(silCanvas, pad + dx, pad + dy);
  }
  ctx.restore();

  // 叠加清晰的原始主体
  ctx.drawImage(img, pad, pad);

  // 可选底部贴纸胶囊标签
  const label = (opts.label || '').trim();
  if (label) {
    const fontSize = Math.max(20, Math.round(width * 0.036));
    ctx.font = `700 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const tw = ctx.measureText(label).width;
    const pillW = Math.min(width - 48, tw + 44);
    const pillH = fontSize + 22;
    const px = Math.round((width - pillW) / 2);
    const py = height - pillH - 18;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.strokeStyle = '#F08A3C';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#18181B';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, py + pillH / 2, pillW - 24);
  }

  return canvas.toDataURL('image/png');
}

/** 估算 Data URL 图片的字节大小（纯函数） */
export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return 0;
  const b64 = dataUrl.slice(commaIdx + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

/** 格式化图片字节体积为易读字符串 */
export function formatByteSize(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** 智能瘦身压缩图片（限制最长边并转为高质量 JPEG，大幅缩小公众号/小红书上传体积） */
export async function compressImageDataUrl(
  imageUrl: string,
  opts: { maxEdge?: number; quality?: number } = {},
): Promise<string> {
  const img = await loadImageElement(imageUrl);
  const maxEdge = opts.maxEdge ?? 1440;
  const quality = opts.quality ?? 0.85;
  let w = img.naturalWidth || 1080;
  let h = img.naturalHeight || 1080;
  if (Math.max(w, h) > maxEdge) {
    const scale = maxEdge / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas 图片压缩');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}
