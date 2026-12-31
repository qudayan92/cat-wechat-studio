import { resolveCoverCanvasDimensions, wrapCoverLines } from './coverGenerator';
import type { GeminiAspectRatio } from './geminiImage';
import type { CatProfile, ThemeKey } from '../types';

export type EmotionCardKind = 'cover_hook' | 'dialogue_os' | 'healing_quote';

export interface EmotionStoryCardSpec {
  index: number;
  total: number;
  kind: EmotionCardKind;
  badge: string;
  headline: string;
  humanBubble?: string;
  catBubble?: string;
  quoteText?: string;
  footerNote: string;
}

const CARD_PALETTES: Record<
  ThemeKey,
  {
    bgTop: string;
    bgBottom: string;
    accent: string;
    text: string;
    muted: string;
    humanBg: string;
    catBg: string;
    catBorder: string;
    border: string;
  }
> = {
  minimal: {
    bgTop: '#FAF9F6',
    bgBottom: '#EFECE6',
    accent: '#18181B',
    text: '#18181B',
    muted: '#6E6E77',
    humanBg: '#FFFFFF',
    catBg: '#F3EFE8',
    catBorder: 'rgba(24, 24, 27, 0.22)',
    border: 'rgba(24, 24, 27, 0.12)',
  },
  warm: {
    bgTop: '#FFF8F2',
    bgBottom: '#FBE7D3',
    accent: '#D95D24',
    text: '#2A1E17',
    muted: '#7A6052',
    humanBg: '#FFFFFF',
    catBg: '#FFF1E4',
    catBorder: 'rgba(217, 93, 36, 0.32)',
    border: 'rgba(217, 93, 36, 0.18)',
  },
  emerald: {
    bgTop: '#F3FBF7',
    bgBottom: '#E0F2EA',
    accent: '#0F6E52',
    text: '#132821',
    muted: '#4C6B60',
    humanBg: '#FFFFFF',
    catBg: '#E7F6EF',
    catBorder: 'rgba(15, 110, 82, 0.30)',
    border: 'rgba(15, 110, 82, 0.18)',
  },
  apricot: {
    bgTop: '#FDF9F3',
    bgBottom: '#F5E8D7',
    accent: '#B86B35',
    text: '#332922',
    muted: '#7D6A5B',
    humanBg: '#FFFFFF',
    catBg: '#F9EFE2',
    catBorder: 'rgba(184, 107, 53, 0.30)',
    border: 'rgba(184, 107, 53, 0.18)',
  },
  radio: {
    bgTop: '#F4F7FA',
    bgBottom: '#E2EBF3',
    accent: '#3E5C76',
    text: '#1D2833',
    muted: '#5A6C7E',
    humanBg: '#FFFFFF',
    catBg: '#E8EFF6',
    catBorder: 'rgba(62, 92, 118, 0.30)',
    border: 'rgba(62, 92, 118, 0.18)',
  },
};

function stripMd(line: string): string {
  return line
    .replace(/^#+\s*/, '')
    .replace(/^>\s*/, '')
    .replace(/^[-*•]\s+/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/^["“]|["”]$/g, '')
    .trim();
}

function clampText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const arr = Array.from(clean);
  if (arr.length <= maxChars) return clean;
  return `${arr.slice(0, maxChars - 1).join('')}…`;
}

/**
 * 从当前草稿正文中智能提炼「情绪故事套卡」结构（纯函数，可在 Node 单测验证）：
 *  - 第 1 张：情绪反差封面卡（cover_hook）
 *  - 第 2 张：人猫双气泡内心 OS 反差梗图卡（dialogue_os）
 *  - 第 3 张（及后续）：治愈金句与评论区晒猫互动尾卡（healing_quote）
 */
export function extractEmotionStoryDeck(args: {
  title: string;
  summary: string;
  article: string;
  catProfile?: CatProfile | null;
  count?: number;
}): EmotionStoryCardSpec[] {
  const total = Math.max(1, Math.min(6, args.count ?? 3));
  const rawLines = args.article
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^#[^\s#]+/.test(l) && !/^!\[/.test(l));

  const quotes = rawLines
    .filter((l) => l.startsWith('>'))
    .map(stripMd)
    .filter((l) => l.length >= 8);

  const paragraphs = rawLines
    .filter((l) => !l.startsWith('#') && !l.startsWith('>'))
    .map(stripMd)
    .filter((l) => l.length >= 10);

  const questionLine =
    [...paragraphs].reverse().find((l) => /[？?]/.test(l)) ||
    '你家猫主子平时也有同款瞬间吗？评论区晒出它的名字吧！';

  const openingHook =
    paragraphs[0] ||
    args.summary.trim() ||
    '外人以为养猫是岁月静好，只有铲屎官懂那些又气又心软的瞬间。';

  const roastCandidate =
    paragraphs.find((l) => /吐槽|逆子|滤镜|卑微|离谱|两脚兽|凌晨|嫌弃|血压/.test(l)) ||
    quotes[0] ||
    '本来以为养了只高冷天使，结果每天都在给这只小祖宗收拾残局。';

  const catMonoCandidate =
    quotes.find((l) => /本喵|两脚兽|呼噜|肚皮|陪|等你|心软|爱/.test(l)) ||
    quotes[quotes.length - 1] ||
    paragraphs.find((l) => /治愈|心软|呼噜|陪伴|门口|接住|温柔/.test(l)) ||
    '我不会说人类的漂亮话，但只要你推开门，我的全世界就亮了。';

  const healingQuote =
    quotes[quotes.length - 1] ||
    paragraphs.find((l) => /十几年|世界|回家|治愈|温柔|珍惜|偏爱/.test(l)) ||
    catMonoCandidate;

  const catTag = args.catProfile
    ? `${args.catProfile.name} · ${args.catProfile.age}${args.catProfile.breed}`
    : '猫语情绪企划';

  const cards: EmotionStoryCardSpec[] = [];

  for (let i = 0; i < total; i++) {
    if (i === 0) {
      cards.push({
        index: 1,
        total,
        kind: 'cover_hook',
        badge: `情绪故事 · ${catTag}`,
        headline: clampText(args.title || '养猫后才懂的温柔与槽点', 32),
        quoteText: clampText(openingHook, 66),
        footerNote: clampText(args.summary || '左滑解锁人猫真实内心 OS →', 38),
      });
    } else if (i === 1) {
      cards.push({
        index: 2,
        total,
        kind: 'dialogue_os',
        badge: `人猫内心 OS 反差 · ${catTag}`,
        headline: '同一个现场，两套内心戏',
        humanBubble: clampText(roastCandidate, 58),
        catBubble: clampText(catMonoCandidate, 62),
        footerNote: '看似离谱的迷惑行为，藏着小猫最别扭的在乎',
      });
    } else {
      cards.push({
        index: i + 1,
        total,
        kind: 'healing_quote',
        badge: `猫宠金句签 · ${catTag}`,
        headline: clampText(healingQuote, 64),
        quoteText: clampText(questionLine.replace(/^(?:今日互动|评论区聊聊|替所有小猫问一句)[：:]\s*/, ''), 56),
        footerNote: args.catProfile ? `—— 来自「${args.catProfile.name}」的日常备忘` : '—— 写给每一个认真爱猫的人',
      });
    }
  }

  return cards;
}

/**
 * 使用 HTML5 Canvas 离线渲染「情绪故事卡 / 人猫双气泡反差卡 / 治愈金句签」PNG Data URL
 */
export function renderEmotionStoryCardDataUrl(
  card: EmotionStoryCardSpec,
  opts: {
    accountName: string;
    theme: ThemeKey;
    aspectRatio?: GeminiAspectRatio;
    width?: number;
    height?: number;
    platformName?: string;
  },
): string {
  const { width, height, portrait } = resolveCoverCanvasDimensions(
    opts.aspectRatio || '3:4',
    opts.width,
    opts.height,
  );
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas 情绪故事卡渲染');

  const p = CARD_PALETTES[opts.theme] ?? CARD_PALETTES.warm;
  const padX = Math.round(width * (portrait ? 0.08 : 0.065));
  const padY = Math.round(height * (portrait ? 0.075 : 0.09));

  // 1. 柔和纸感渐变背景
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, p.bgTop);
  grad.addColorStop(1, p.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. 细腻暖光晕装饰
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(width - padX * 0.6, padY * 1.1, Math.round(Math.min(width, height) * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. 外层杂志细线框
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    Math.round(padX * 0.55),
    Math.round(padY * 0.55),
    width - Math.round(padX * 1.1),
    height - Math.round(padY * 1.1),
  );

  // 4. 顶部胶囊标签 + 页码
  const badgeFont = Math.max(13, Math.round(Math.min(width, height) * 0.025));
  ctx.font = `600 ${badgeFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`;
  const badgeText = `${opts.platformName ? `${opts.platformName} · ` : ''}${card.badge}`;
  const badgeW = Math.min(width - padX * 2 - 80, Math.ceil(ctx.measureText(badgeText).width) + 26);
  const badgeH = badgeFont + 14;
  ctx.fillStyle = p.catBg;
  ctx.beginPath();
  ctx.roundRect(padX, padY, badgeW, badgeH, badgeH / 2);
  ctx.fill();
  ctx.strokeStyle = p.catBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = p.accent;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(badgeText, padX + 13, padY + badgeH / 2, badgeW - 24);

  if (card.total > 1) {
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'right';
    ctx.font = `600 ${badgeFont}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(`0${card.index} / 0${card.total}`, width - padX, padY + badgeH / 2);
    ctx.textAlign = 'left';
  }

  // 5. 主体内容按卡片类型差异化精细排版
  const contentTop = padY + badgeH + Math.round(height * 0.055);
  const contentBottom = height - padY - Math.round(height * 0.08);
  const innerW = width - padX * 2;

  if (card.kind === 'dialogue_os') {
    // 标题
    const titleSize = Math.max(20, Math.round(Math.min(width, height) * (portrait ? 0.046 : 0.052)));
    ctx.fillStyle = p.text;
    ctx.font = `700 ${titleSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(card.headline, padX, contentTop, innerW);

    const areaTop = contentTop + titleSize + Math.round(height * 0.035);
    const availH = Math.max(120, contentBottom - areaTop);
    const bubbleGap = Math.round(availH * 0.08);
    const bubbleH = Math.floor((availH - bubbleGap) / 2);
    const bodyFont = Math.max(14, Math.round(Math.min(width, height) * (portrait ? 0.029 : 0.034)));
    const maxUnits = portrait ? 18 : 26;

    // 气泡 1：铲屎官吐槽
    ctx.fillStyle = p.humanBg;
    ctx.beginPath();
    ctx.roundRect(padX, areaTop, innerW, bubbleH, 18);
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = p.muted;
    ctx.font = `600 ${Math.max(12, bodyFont - 3)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillText('铲屎官第一反应（槽点现场）', padX + 20, areaTop + 16);

    ctx.fillStyle = p.text;
    ctx.font = `500 ${bodyFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const humanLines = wrapCoverLines(card.humanBubble || '', maxUnits, portrait ? 3 : 2);
    humanLines.forEach((line, idx) => {
      ctx.fillText(line, padX + 20, areaTop + 18 + bodyFont * 1.35 + idx * Math.round(bodyFont * 1.48), innerW - 40);
    });

    // 气泡 2：小猫真实内心 OS
    const catTop = areaTop + bubbleH + bubbleGap;
    ctx.fillStyle = p.catBg;
    ctx.beginPath();
    ctx.roundRect(padX, catTop, innerW, bubbleH, 18);
    ctx.fill();
    ctx.strokeStyle = p.catBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = p.accent;
    ctx.font = `700 ${Math.max(12, bodyFont - 3)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillText('小猫真实内心 OS（柔软真相）', padX + 20, catTop + 16);

    ctx.fillStyle = p.text;
    ctx.font = `600 ${bodyFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const catLines = wrapCoverLines(`“${card.catBubble || ''}”`, maxUnits, portrait ? 3 : 2);
    catLines.forEach((line, idx) => {
      ctx.fillText(line, padX + 20, catTop + 18 + bodyFont * 1.35 + idx * Math.round(bodyFont * 1.48), innerW - 40);
    });
  } else if (card.kind === 'healing_quote') {
    // 大号装饰引号 + 杂志留白金句 + 底部评论互动框
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = 0.22;
    const markSize = Math.round(Math.min(width, height) * 0.14);
    ctx.font = `700 ${markSize}px Georgia, serif`;
    ctx.textBaseline = 'top';
    ctx.fillText('“', padX - 4, contentTop - Math.round(markSize * 0.18));
    ctx.globalAlpha = 1;

    const quoteSize = Math.max(19, Math.round(Math.min(width, height) * (portrait ? 0.043 : 0.048)));
    ctx.fillStyle = p.text;
    ctx.font = `700 ${quoteSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`;
    const qLines = wrapCoverLines(card.headline, portrait ? 14 : 21, portrait ? 4 : 3);
    const lineStep = Math.round(quoteSize * 1.5);
    const qStartY = contentTop + Math.round(markSize * 0.35);
    qLines.forEach((line, idx) => {
      ctx.fillText(line, padX, qStartY + idx * lineStep, innerW);
    });

    if (card.quoteText) {
      const boxH = Math.max(66, Math.round(height * (portrait ? 0.15 : 0.2)));
      const boxY = contentBottom - boxH;
      ctx.fillStyle = p.humanBg;
      ctx.beginPath();
      ctx.roundRect(padX, boxY, innerW, boxH, 16);
      ctx.fill();
      ctx.strokeStyle = p.catBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const ctaFont = Math.max(13, Math.round(Math.min(width, height) * 0.026));
      ctx.fillStyle = p.accent;
      ctx.font = `700 ${ctaFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillText('评论区晒猫话题', padX + 18, boxY + 14);

      ctx.fillStyle = p.text;
      ctx.font = `500 ${ctaFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const ctaLines = wrapCoverLines(card.quoteText, portrait ? 20 : 28, 2);
      ctaLines.forEach((line, idx) => {
        ctx.fillText(line, padX + 18, boxY + 16 + Math.round(ctaFont * 1.45) * (idx + 1) - 4, innerW - 36);
      });
    }
  } else {
    // cover_hook：情绪反差大标题 + 黄金开篇钩子卡片
    const titleSize = Math.max(24, Math.round(Math.min(width, height) * (portrait ? 0.058 : 0.068)));
    ctx.fillStyle = p.text;
    ctx.textBaseline = 'top';
    ctx.font = `700 ${titleSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`;
    const tLines = wrapCoverLines(card.headline, portrait ? 11 : 17, portrait ? 3 : 2);
    const tStep = Math.round(titleSize * 1.36);
    tLines.forEach((line, idx) => {
      ctx.fillText(line, padX, contentTop + idx * tStep, innerW);
    });

    const accentY = contentTop + tLines.length * tStep + Math.round(height * 0.025);
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.roundRect(padX, accentY, Math.round(width * 0.11), 4, 2);
    ctx.fill();

    if (card.quoteText) {
      const hookY = accentY + Math.round(height * 0.04);
      const hookFont = Math.max(15, Math.round(Math.min(width, height) * (portrait ? 0.032 : 0.038)));
      ctx.fillStyle = p.muted;
      ctx.font = `500 ${hookFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const hLines = wrapCoverLines(`“${card.quoteText}”`, portrait ? 17 : 25, portrait ? 4 : 2);
      hLines.forEach((line, idx) => {
        ctx.fillText(line, padX, hookY + idx * Math.round(hookFont * 1.52), innerW);
      });
    }
  }

  // 6. 底部署名栏
  const footerFont = Math.max(12, Math.round(Math.min(width, height) * 0.023));
  ctx.fillStyle = p.muted;
  ctx.textBaseline = 'bottom';
  ctx.font = `500 ${footerFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.fillText(card.footerNote, padX, height - padY, Math.round(innerW * 0.68));

  ctx.fillStyle = p.accent;
  ctx.textAlign = 'right';
  ctx.font = `600 ${footerFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.fillText(`@${opts.accountName.trim() || '猫宠创作台'}`, width - padX, height - padY);

  return canvas.toDataURL('image/png');
}
