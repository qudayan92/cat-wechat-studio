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
