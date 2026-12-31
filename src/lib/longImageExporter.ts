import { DEFAULT_FOOTER_CTA } from '../constants';
import type { Draft, WechatTheme } from '../types';
import { formatDate } from './text';

export interface ArticleBlock {
  type: 'h2' | 'h3' | 'quote' | 'bullet' | 'paragraph' | 'table';
  text: string;
  rows?: string[][];
}

export interface ReadingStats {
  chars: number;
  minutes: number;
}

/** 计算正文有效字数与预计阅读分钟数（按中文 400 字/分钟估算） */
export function computeReadingStats(article: string): ReadingStats {
  const plain = (article || '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/[`*_>#~-]/g, '')
    .replace(/\s+/g, '');
  const chars = Array.from(plain).length;
  const minutes = Math.max(1, Math.ceil(chars / 400));
  return { chars, minutes };
}

function stripInlineMd(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .trim();
}

/** 将 Markdown 正文解析为适合长图排版的语义块（原生支持 Markdown 管道表格） */
export function parseArticleBlocks(article: string): ArticleBlock[] {
  const lines = (article || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: ArticleBlock[] = [];
  let tableBuf: string[] = [];

  const flushTable = () => {
    if (tableBuf.length === 0) return;
    const rows = tableBuf
      .filter((r) => !/^\|[\s:-]+(?:\|[\s:-]+)*\|$/.test(r))
      .map((r) =>
        r
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => stripInlineMd(c)),
      )
      .filter((cells) => cells.length > 0);
    if (rows.length > 0) {
      blocks.push({ type: 'table', text: rows[0].join(' | '), rows });
    }
    tableBuf = [];
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '---' || /^!\[.*?\]\(.*?\)$/.test(trimmed)) {
      flushTable();
      continue;
    }

    if (/^\|.+\|$/.test(trimmed)) {
      tableBuf.push(trimmed);
      continue;
    }
    flushTable();

    if (trimmed.startsWith('## ')) {
      const text = stripInlineMd(trimmed.slice(3));
      if (text) blocks.push({ type: 'h2', text });
    } else if (trimmed.startsWith('### ')) {
      const text = stripInlineMd(trimmed.slice(4));
      if (text) blocks.push({ type: 'h3', text });
    } else if (trimmed.startsWith('> ')) {
      const text = stripInlineMd(trimmed.slice(2));
      if (text) blocks.push({ type: 'quote', text });
    } else if (/^[-*•]\s+/.test(trimmed)) {
      const text = stripInlineMd(trimmed.replace(/^[-*•]\s+/, ''));
      if (text) blocks.push({ type: 'bullet', text });
    } else {
      const text = stripInlineMd(trimmed);
      if (text) blocks.push({ type: 'paragraph', text });
    }
  }
  flushTable();
  return blocks;
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const candidate = current + ch;
    if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const FONT_STACK =
  "'Noto Sans SC', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";

/** 将当前稿件离线渲染为高清长图海报（PNG Data URL） */
export function renderDraftLongImageDataUrl(args: {
  draft: Draft;
  account: string;
  footerCta?: string;
  theme: WechatTheme;
}): string {
  const { draft, account, theme } = args;
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || '未命名推文').trim();
  const dateStr = formatDate(new Date(draft.createdAt || Date.now()));
  const cta = (args.footerCta || DEFAULT_FOOTER_CTA).trim();
  const blocks = parseArticleBlocks(draft.article);

  const canvasWidth = 900;
  const outerPad = 40;
  const cardX = outerPad;
  const cardW = canvasWidth - outerPad * 2;
  const innerPadX = 52;
  const contentW = cardW - innerPadX * 2;

  // 先用离屏测量画布计算精确高度
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('当前浏览器不支持 Canvas 2D 渲染');

  mctx.font = `700 34px ${FONT_STACK}`;
  const titleLines = wrapTextLines(mctx, title, contentW);

  mctx.font = `400 20px ${FONT_STACK}`;
  const summaryLines = draft.summary?.trim()
    ? wrapTextLines(mctx, `导读：${draft.summary.trim()}`, contentW - 36)
    : [];

  const measuredBlocks = blocks.map((b) => {
    if (b.type === 'h2') {
      mctx.font = `700 25px ${FONT_STACK}`;
      return { ...b, lines: wrapTextLines(mctx, b.text, contentW - 22) };
    }
    if (b.type === 'h3') {
      mctx.font = `600 22px ${FONT_STACK}`;
      return { ...b, lines: wrapTextLines(mctx, b.text, contentW) };
    }
    if (b.type === 'quote') {
      mctx.font = `400 20px ${FONT_STACK}`;
      return { ...b, lines: wrapTextLines(mctx, b.text, contentW - 36) };
    }
    if (b.type === 'bullet') {
      mctx.font = `400 21px ${FONT_STACK}`;
      return { ...b, lines: wrapTextLines(mctx, b.text, contentW - 28) };
    }
    if (b.type === 'table') {
      return { ...b, lines: [] };
    }
    mctx.font = `400 21px ${FONT_STACK}`;
    return { ...b, lines: wrapTextLines(mctx, b.text, contentW) };
  });

  mctx.font = `400 18px ${FONT_STACK}`;
  const ctaLines = wrapTextLines(mctx, cta, contentW - 40);

  let y = outerPad + 56;
  y += titleLines.length * 48 + 18;
  y += 32 + 28; // meta row
  if (summaryLines.length > 0) {
    y += summaryLines.length * 32 + 34 + 26;
  }
  for (const b of measuredBlocks) {
    if (b.type === 'h2') y += 16 + b.lines.length * 36 + 22;
    else if (b.type === 'h3') y += 12 + b.lines.length * 32 + 16;
    else if (b.type === 'quote') y += b.lines.length * 32 + 30 + 20;
    else if (b.type === 'bullet') y += b.lines.length * 34 + 12;
    else if (b.type === 'table' && b.rows) y += b.rows.length * 46 + 24;
    else y += b.lines.length * 35 + 18;
  }
  const footerBoxH = ctaLines.length * 28 + 64;
  y += 20 + footerBoxH + 48;

  const totalHeight = Math.min(8200, Math.max(720, y + outerPad));
  const dpr = totalHeight > 4500 ? 1.5 : 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(canvasWidth * dpr);
  canvas.height = Math.round(totalHeight * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化长图画布');

  ctx.scale(dpr, dpr);

  // 1. 柔和画纸底色
  ctx.fillStyle = '#F2F3F5';
  ctx.fillRect(0, 0, canvasWidth, totalHeight);

  // 2. 白色主体卡片
  const cardH = totalHeight - outerPad * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // 顶部主题装饰细条
  ctx.save();
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 24);
  ctx.clip();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(cardX, outerPad, cardW, 8);
  ctx.restore();

  let cursorY = outerPad + 56;
  const contentX = cardX + innerPadX;

  // 3. 标题
  ctx.fillStyle = '#111827';
  ctx.font = `700 34px ${FONT_STACK}`;
  ctx.textBaseline = 'top';
  for (const line of titleLines) {
    ctx.fillText(line, contentX, cursorY);
    cursorY += 48;
  }
  cursorY += 14;

  // 4. 元信息行（原创徽标 + 公众号名 + 日期）
  drawRoundedRect(ctx, contentX, cursorY, 48, 26, 6);
  ctx.fillStyle = theme.tagBg;
  ctx.fill();
  ctx.fillStyle = theme.tagColor;
  ctx.font = `600 14px ${FONT_STACK}`;
  ctx.fillText('原创', contentX + 10, cursorY + 5);

  ctx.fillStyle = '#576B95';
  ctx.font = `500 16px ${FONT_STACK}`;
  ctx.fillText(account || '猫宠创作台', contentX + 60, cursorY + 4);
  const accountW = ctx.measureText(account || '猫宠创作台').width;

  ctx.fillStyle = '#9CA3AF';
  ctx.font = `400 15px ${FONT_STACK}`;
  ctx.fillText(dateStr, contentX + 74 + accountW, cursorY + 5);
  cursorY += 54;

  // 5. 导读卡片
  if (summaryLines.length > 0) {
    const boxH = summaryLines.length * 32 + 30;
    drawRoundedRect(ctx, contentX, cursorY, contentW, boxH, 12);
    ctx.fillStyle = theme.quoteBg;
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.fillRect(contentX, cursorY + 10, 4, boxH - 20);

    ctx.fillStyle = '#3F3F46';
    ctx.font = `400 20px ${FONT_STACK}`;
    let sy = cursorY + 15;
    for (const line of summaryLines) {
      ctx.fillText(line, contentX + 20, sy);
      sy += 32;
    }
    cursorY += boxH + 26;
  }

  // 6. 正文语义块
  const maxBodyY = totalHeight - outerPad - footerBoxH - 44;
  for (const b of measuredBlocks) {
    if (cursorY > maxBodyY) break;

    if (b.type === 'h2') {
      cursorY += 14;
      const barH = b.lines.length * 36;
      ctx.fillStyle = theme.accent;
      ctx.fillRect(contentX, cursorY + 4, 5, barH - 8);
      ctx.fillStyle = '#111827';
      ctx.font = `700 25px ${FONT_STACK}`;
      for (const line of b.lines) {
        ctx.fillText(line, contentX + 18, cursorY);
        cursorY += 36;
      }
      cursorY += 20;
    } else if (b.type === 'h3') {
      cursorY += 10;
      ctx.fillStyle = '#18181B';
      ctx.font = `600 22px ${FONT_STACK}`;
      for (const line of b.lines) {
        ctx.fillText(line, contentX, cursorY);
        cursorY += 32;
      }
      cursorY += 14;
    } else if (b.type === 'quote') {
      const boxH = b.lines.length * 32 + 26;
      drawRoundedRect(ctx, contentX, cursorY, contentW, boxH, 10);
      ctx.fillStyle = theme.quoteBg;
      ctx.fill();
      ctx.fillStyle = '#52525B';
      ctx.font = `400 20px ${FONT_STACK}`;
      let qy = cursorY + 13;
      for (const line of b.lines) {
        ctx.fillText(line, contentX + 18, qy);
        qy += 32;
      }
      cursorY += boxH + 18;
    } else if (b.type === 'bullet') {
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(contentX + 8, cursorY + 13, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = theme.text;
      ctx.font = `400 21px ${FONT_STACK}`;
      for (const line of b.lines) {
        ctx.fillText(line, contentX + 24, cursorY);
        cursorY += 34;
      }
      cursorY += 10;
    } else if (b.type === 'table' && b.rows && b.rows.length > 0) {
      const colCount = Math.max(1, b.rows[0].length);
      const colW = Math.floor(contentW / colCount);
      const rowH = 44;
      b.rows.forEach((cells, rIdx) => {
        const ry = cursorY + rIdx * rowH;
        ctx.fillStyle = rIdx === 0 ? theme.accentSoft : rIdx % 2 === 1 ? '#FFFFFF' : '#FAFAFA';
        ctx.fillRect(contentX, ry, contentW, rowH);
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(contentX, ry, contentW, rowH);
        for (let c = 0; c < colCount; c++) {
          const cx = contentX + c * colW;
          if (c > 0) {
            ctx.beginPath();
            ctx.moveTo(cx, ry);
            ctx.lineTo(cx, ry + rowH);
            ctx.stroke();
          }
          ctx.fillStyle = rIdx === 0 ? theme.accent : theme.text;
          ctx.font = `${rIdx === 0 ? '700' : '400'} 17px ${FONT_STACK}`;
          ctx.fillText(cells[c] || '', cx + 12, ry + 12, colW - 22);
        }
      });
      cursorY += b.rows.length * rowH + 20;
    } else {
      ctx.fillStyle = theme.text;
      ctx.font = `400 21px ${FONT_STACK}`;
      for (const line of b.lines) {
        ctx.fillText(line, contentX, cursorY);
        cursorY += 35;
      }
      cursorY += 16;
    }
  }

  // 7. 底部引导卡片
  const footerY = totalHeight - outerPad - footerBoxH - 28;
  drawRoundedRect(ctx, contentX, footerY, contentW, footerBoxH, 14);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = theme.accent;
  ctx.font = `600 16px ${FONT_STACK}`;
  ctx.fillText(account || '猫宠创作台', contentX + 20, footerY + 18);

  ctx.fillStyle = '#52525B';
  ctx.font = `400 18px ${FONT_STACK}`;
  let fy = footerY + 46;
  for (const line of ctaLines) {
    ctx.fillText(line, contentX + 20, fy);
    fy += 28;
  }

  return canvas.toDataURL('image/png');
}

export function exportDraftLongImage(args: {
  draft: Draft;
  account: string;
  footerCta?: string;
  theme: WechatTheme;
}): string {
  const title = (args.draft.titles[args.draft.selectedTitleIdx] || args.draft.titles[0] || 'cat-post')
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .trim()
    .slice(0, 42);
  const filename = `${title}-长图.png`;
  const dataUrl = renderDraftLongImageDataUrl(args);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return filename;
}
