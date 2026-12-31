import type { WechatTheme } from '../types';

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const IMG_TOKEN_PREFIX = 'cat-img://';

/** 行内 Markdown：**加粗** 与 `代码` */
export function renderInline(text: string, theme: WechatTheme): string {
  const parts = text.split(/(`[^`]+`)/g);
  return parts
    .map((part) => {
      if (/^`[^`]+`$/.test(part)) {
        return `<code style="background:${theme.tagBg};color:${theme.tagColor};padding:2px 6px;border-radius:4px;font-size:13px;">${escapeHtml(part.slice(1, -1))}</code>`;
      }
      return escapeHtml(part).replace(
        /\*\*(.+?)\*\*/g,
        `<strong style="color:${theme.accent};font-weight:700;">$1</strong>`,
      );
    })
    .join('');
}

export interface RenderOptions {
  /** 将 cat-img://N 解析为真实地址；返回空则视为图片缺失 */
  resolveImage?: (src: string) => string | undefined;
  /** 复制模式：跳过缺失图片的占位块 */
  forCopy?: boolean;
}

const UL_RE = /^[-*]\s+/;
const OL_RE = /^\d+[.、)]\s*/;
const TABLE_ROW_RE = /^\|.+\|$/;
const TABLE_SEP_RE = /^\|[\s:-]+(?:\|[\s:-]+)*\|$/;

function parseTableCells(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function renderMarkdownTable(tableLines: string[], theme: WechatTheme): string {
  const validRows = tableLines.filter((l) => !TABLE_SEP_RE.test(l));
  if (validRows.length === 0) return '';
  const [headerRow, ...bodyRows] = validRows;
  const headers = parseTableCells(headerRow);

  const thHtml = headers
    .map(
      (h) =>
        `<th style="padding:8px 10px;background:${theme.accentSoft};border:1px solid ${theme.border};font-size:13px;font-weight:700;color:${theme.accent};text-align:left;">${renderInline(h, theme)}</th>`,
    )
    .join('');

  const trHtml = bodyRows
    .map((row) => {
      const cells = parseTableCells(row);
      const tds = headers
        .map(
          (_, idx) =>
            `<td style="padding:8px 10px;border:1px solid ${theme.border};font-size:13px;line-height:1.6;color:${theme.text};">${renderInline(cells[idx] || '', theme)}</td>`,
        )
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  return `<section data-md="table" style="margin:18px 0;overflow-x:auto;"><table style="width:100%;border-collapse:collapse;border-spacing:0;background:#FFFFFF;"><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></section>`;
}

/**
 * 将 Markdown 正文渲染为带内联样式的公众号 HTML。
 * 每个块级节点都带 data-md 属性，便于纸面直接编辑后反向还原为 Markdown。
 */
export function renderBodyHtml(md: string, theme: WechatTheme, opts: RenderOptions = {}): string {
  const lines = (md || '').replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let list: 'ul' | 'ol' | null = null;
  let tableBuf: string[] = [];
  const flushTable = () => {
    if (tableBuf.length > 0) {
      html += renderMarkdownTable(tableBuf, theme);
      tableBuf = [];
    }
  };
  const closeList = () => {
    if (list) html += `</${list}>`;
    list = null;
  };
  const openList = (type: 'ul' | 'ol') => {
    flushTable();
    if (list === type) return;
    closeList();
    const style = type === 'ul' ? 'list-style-type:disc;' : 'list-style-type:decimal;';
    html += `<${type} data-md="${type}" style="margin:14px 0;padding-left:20px;${style}color:${theme.accent};">`;
    list = type;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      flushTable();
      continue;
    }

    if (TABLE_ROW_RE.test(line)) {
      closeList();
      tableBuf.push(line);
      continue;
    }
    flushTable();

    const img = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (img) {
      closeList();
      const alt = img[1] || '猫宠配图';
      const token = img[2];
      const src = token.startsWith(IMG_TOKEN_PREFIX) ? opts.resolveImage?.(token) : token;
      if (src) {
        html += `<section data-md="img" data-alt="${escapeHtml(alt)}" data-src="${escapeHtml(token)}" style="margin:20px 0;text-align:center;"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" style="max-width:100%;height:auto;border-radius:10px;display:block;margin:0 auto;" /><p style="margin:6px 0 0 0;font-size:12px;color:${theme.muted};text-align:center;">${escapeHtml(alt)}</p></section>`;
      } else if (!opts.forCopy) {
        html += `<section data-md="img" data-alt="${escapeHtml(alt)}" data-src="${escapeHtml(token)}" contenteditable="false" style="margin:20px 0;padding:18px;border:1px dashed ${theme.border};border-radius:10px;text-align:center;font-size:12px;color:${theme.muted};">「${escapeHtml(alt)}」图片未加载，请在配图工作区重新生成</section>`;
      }
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(line)) {
      closeList();
      html += `<hr data-md="hr" style="margin:24px auto;width:40%;border:none;border-top:1px solid ${theme.border};" />`;
      continue;
    }

    if (line.startsWith('### ')) {
      closeList();
      html += `<h3 data-md="h3" style="margin:22px 0 10px 0;font-size:16px;font-weight:700;color:${theme.accent};line-height:1.5;">${renderInline(line.slice(4), theme)}</h3>`;
      continue;
    }

    if (/^#{1,2}\s/.test(line)) {
      closeList();
      const text = line.replace(/^#{1,2}\s+/, '');
      html += `<section data-md="h2" style="margin:28px 0 14px 0;padding:6px 12px;background:${theme.h2Bg};border-left:${theme.h2BorderLeft};"><h2 style="margin:0;font-size:17px;font-weight:700;color:${theme.text};line-height:1.45;">${renderInline(text, theme)}</h2></section>`;
      continue;
    }

    if (line.startsWith('>')) {
      closeList();
      html += `<section data-md="quote" style="margin:18px 0;padding:14px 16px;background:${theme.quoteBg};border:1px solid ${theme.border};border-radius:8px;"><p style="margin:0;font-size:14px;line-height:1.75;color:${theme.text};">${renderInline(line.replace(/^>\s?/, ''), theme)}</p></section>`;
      continue;
    }

    if (UL_RE.test(line) || OL_RE.test(line)) {
      const isUl = UL_RE.test(line);
      openList(isUl ? 'ul' : 'ol');
      const text = line.replace(isUl ? UL_RE : OL_RE, '');
      html += `<li style="margin:8px 0;font-size:15px;line-height:1.8;color:${theme.text};"><span style="color:${theme.text};">${renderInline(text, theme)}</span></li>`;
      continue;
    }

    closeList();
    html += `<p data-md="p" style="margin:0 0 16px 0;font-size:15px;line-height:1.85;color:${theme.text};letter-spacing:0.2px;text-align:justify;">${renderInline(line, theme)}</p>`;
  }
  closeList();
  flushTable();
  return html;
}

export function renderSummaryHtml(summary: string, theme: WechatTheme): string {
  const s = summary.trim();
  if (!s) return '';
  return `<section style="margin:18px 0 24px 0;padding:14px 16px;background:${theme.accentSoft};border-radius:8px;border:1px solid ${theme.border};"><p style="margin:0;font-size:13.5px;line-height:1.7;color:${theme.muted};"><strong style="color:${theme.accent};">导读：</strong>${escapeHtml(s)}</p></section>`;
}

export function renderFooterHtml(account: string, theme: WechatTheme, footerCta = '每天陪你科学快乐养猫'): string {
  return `<section style="margin:28px 0 6px 0;padding:14px 16px;background:${theme.accentSoft};border-radius:8px;text-align:center;"><p style="margin:0 0 4px 0;font-size:13.5px;font-weight:700;color:${theme.accent};">喜欢这篇内容的话，点个「赞」和「在看」吧</p><p style="margin:0;font-size:12px;color:${theme.muted};">关注「${escapeHtml(account)}」，${escapeHtml(footerCta)}</p></section>`;
}

/**
 * 生成粘贴到公众号后台的富文本：导读 + 正文 + 文末关注卡片。
 * 标题与作者信息由公众号后台单独填写，因此不包含在内。
 */
export function buildCopyHtml(args: {
  summary: string;
  article: string;
  account: string;
  footerCta?: string;
  theme: WechatTheme;
  resolveImage?: (src: string) => string | undefined;
}): string {
  const { theme } = args;
  const body = renderBodyHtml(args.article, theme, { resolveImage: args.resolveImage, forCopy: true }).replace(
    / data-(md|alt|src)="[^"]*"/g,
    '',
  );
  return `<section style="font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;color:${theme.text};">${renderSummaryHtml(args.summary, theme)}${body}${renderFooterHtml(args.account, theme, args.footerCta)}</section>`;
}
