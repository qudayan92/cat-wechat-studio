import { DEFAULT_FOOTER_CTA } from '../constants';
import type { CatProfile, Draft, WechatTheme } from '../types';
import { formatCommentSandboxText } from './commentSimulator';
import {
  buildDouyinScript,
  buildMomentsCopy,
  buildPinnedComment,
  buildWeitoutiaoCopy,
  buildXiaohongshuCopy,
} from './distribution';
import { buildCopyHtml, escapeHtml } from './markdown';
import { formatDate, markdownToPlain } from './text';
import { buildStoryboardCsv } from './videoStoryboard';
import { buildZipBytes, dataUrlToBytes, type ZipEntryInput } from './zipBuilder';

function sanitizeFilename(name: string): string {
  return (name || 'cat-wechat-draft')
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .trim()
    .slice(0, 48);
}

export function buildMarkdownExport(draft: Draft, account: string): string {
  const title = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || '未命名推文';
  const date = formatDate(new Date(draft.createdAt || Date.now()));
  const altTitles = draft.titles.map((t, i) => `${i + 1}. ${t}`).join('\n');
  const prompts = draft.imagePrompts
    .map((p, i) => `### ${i + 1}. ${p.label}\n\n\`\`\`text\n${p.text}\n\`\`\``)
    .join('\n\n');

  return [
    `---`,
    `title: "${title.replace(/"/g, '\\"')}"`,
    `account: "${account.replace(/"/g, '\\"')}"`,
    `date: ${date}`,
    `source: "${draft.source}"`,
    `---`,
    ``,
    `# ${title}`,
    ``,
    draft.summary ? `> **摘要**：${draft.summary}\n` : '',
    draft.article,
    ``,
    `---`,
    ``,
    `## 备选标题`,
    ``,
    altTitles,
    prompts ? `\n## AI 配图提示词\n\n${prompts}` : '',
  ]
    .filter((block) => block !== undefined)
    .join('\n');
}

export function buildStandaloneHtmlExport(args: {
  draft: Draft;
  account: string;
  footerCta?: string;
  theme: WechatTheme;
  resolveImage?: (src: string) => string | undefined;
}): string {
  const { draft, account, theme, resolveImage } = args;
  const title = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || '未命名推文';
  const date = formatDate(new Date(draft.createdAt || Date.now()));
  const body = buildCopyHtml({
    summary: draft.summary,
    article: draft.article,
    account,
    footerCta: args.footerCta || DEFAULT_FOOTER_CTA,
    theme,
    resolveImage,
  });

  return `<!doctype html>
<html lang="zh-Hans">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} - ${escapeHtml(account)}</title>
  <style>
    body { margin: 0; padding: 32px 16px; background: #F4F4F5; color: #18181B; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
    main { max-width: 660px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; padding: 36px 32px; box-shadow: 0 12px 32px rgba(0,0,0,0.06); }
    h1.doc-title { margin: 0 0 12px 0; font-size: 22px; font-weight: 700; line-height: 1.4; color: #111827; }
    .meta { margin: 0 0 24px 0; font-size: 13px; color: #8C8C8C; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .badge { background: ${theme.tagBg}; color: ${theme.tagColor}; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .author { color: #576B95; font-weight: 500; }
  </style>
</head>
<body>
  <main>
    <h1 class="doc-title">${escapeHtml(title)}</h1>
    <div class="meta">
      <span class="badge">原创</span>
      <span class="author">${escapeHtml(account)}</span>
      <span>${date}</span>
    </div>
    ${body}
  </main>
</body>
</html>`;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportDraftMarkdown(draft: Draft, account: string): string {
  const title = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || 'cat-wechat';
  const filename = `${sanitizeFilename(title)}.md`;
  triggerFileDownload(buildMarkdownExport(draft, account), filename, 'text/markdown;charset=utf-8');
  return filename;
}

export function exportDraftHtml(args: {
  draft: Draft;
  account: string;
  footerCta?: string;
  theme: WechatTheme;
  resolveImage?: (src: string) => string | undefined;
}): string {
  const title = args.draft.titles[args.draft.selectedTitleIdx] || args.draft.titles[0] || 'cat-wechat';
  const filename = `${sanitizeFilename(title)}.html`;
  triggerFileDownload(buildStandaloneHtmlExport(args), filename, 'text/html;charset=utf-8');
  return filename;
}

export function buildPlainTextExport(draft: Draft, account: string): string {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || '未命名推文').trim();
  const body = markdownToPlain(draft.article);
  return [title, '', draft.summary ? `导读：${draft.summary.trim()}` : '', '', body, '', `—— ${account}`]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n')
    .trim();
}

export function exportDraftText(draft: Draft, account: string): string {
  const title = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || 'cat-wechat';
  const filename = `${sanitizeFilename(title)}.txt`;
  triggerFileDownload(buildPlainTextExport(draft, account), filename, 'text/plain;charset=utf-8');
  return filename;
}

/** 一键打包全套发布包 (.zip)：正文 (.md/.html/.txt) + 5 渠道分发文案 + 全部已生成配图 */
export function buildPublishBundleZipBytes(args: {
  draft: Draft;
  account: string;
  footerCta?: string;
  theme: WechatTheme;
  catProfile?: CatProfile | null;
  resolveImage?: (src: string) => string | undefined;
}): { bytes: Uint8Array; filename: string; fileCount: number } {
  const { draft, account, catProfile } = args;
  const title = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || 'cat-post';
  const base = sanitizeFilename(title);

  const distBundle = [
    '=== 小红书笔记文案 ===',
    buildXiaohongshuCopy(draft),
    '',
    '=== 朋友圈转发短评 ===',
    buildMomentsCopy(draft, account),
    '',
    '=== 评论区三连控评神评包 ===',
    buildPinnedComment(draft, catProfile),
    '',
    '=== 读者评论心理沙盘与神回复预演 ===',
    formatCommentSandboxText(draft, catProfile),
    '',
    '=== 抖音/视频号 45 秒口播脚本 ===',
    buildDouyinScript(draft),
    '',
    '=== 今日头条/微头条短动态 ===',
    buildWeitoutiaoCopy(draft),
  ].join('\n');

  const entries: ZipEntryInput[] = [
    { name: `${base}.md`, data: buildMarkdownExport(draft, account) },
    { name: `${base}.html`, data: buildStandaloneHtmlExport(args) },
    { name: `${base}.txt`, data: buildPlainTextExport(draft, account) },
    { name: '跨平台分发文案.txt', data: distBundle },
    { name: '短视频实拍分镜台本.csv', data: buildStoryboardCsv(draft, catProfile) },
  ];

  draft.imagePrompts.forEach((p, idx) => {
    if (!p.imageUrl) return;
    const decoded = dataUrlToBytes(p.imageUrl);
    if (decoded) {
      const slotName = sanitizeFilename(p.label || `image-${idx + 1}`);
      entries.push({ name: `images/0${idx + 1}-${slotName}.${decoded.ext}`, data: decoded.bytes });
    }
  });

  return {
    bytes: buildZipBytes(entries),
    filename: `${base}-全套发布包.zip`,
    fileCount: entries.length,
  };
}

export function exportPublishBundleZip(args: {
  draft: Draft;
  account: string;
  footerCta?: string;
  theme: WechatTheme;
  catProfile?: CatProfile | null;
  resolveImage?: (src: string) => string | undefined;
}): { filename: string; fileCount: number } {
  const { bytes, filename, fileCount } = buildPublishBundleZipBytes(args);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { filename, fileCount };
}
