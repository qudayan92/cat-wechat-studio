import { getPlatformSpec, type PlatformId } from './platforms';
import type { Draft, DraftContent, ImagePrompt } from '../types';

function stripMd(line: string): string {
  return line
    .replace(/^#+\s*/, '')
    .replace(/^[-*•]\s+/, '')
    .replace(/^>\s*/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .trim();
}

function clampTitle(title: string, maxLen: number): string {
  const chars = Array.from(title.trim());
  if (chars.length <= maxLen) return title.trim();
  return `${chars.slice(0, Math.max(8, maxLen - 1)).join('')}…`;
}

function extractKeyPoints(article: string, limit = 4): string[] {
  const lines = article.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const bullets = lines.filter((l) => /^[-*•]\s+/.test(l)).map(stripMd).filter((l) => l.length >= 4);
  const headings = lines.filter((l) => /^##\s+/.test(l)).map(stripMd).filter((l) => l.length >= 4);
  const merged = [...bullets, ...headings];
  if (merged.length > 0) return merged.slice(0, limit);

  return lines
    .filter((l) => !l.startsWith('!['))
    .map(stripMd)
    .filter((l) => l.length >= 10)
    .slice(0, limit)
    .map((l) => (l.length > 52 ? `${l.slice(0, 52)}…` : l));
}

function extractFirstQuote(article: string): string {
  const lines = article.split(/\r?\n/).map((l) => l.trim());
  const quote = lines.find((l) => l.startsWith('>'));
  return quote ? stripMd(quote) : '';
}

function remapPromptsForPlatform(draft: Draft, targetPlatform: PlatformId): ImagePrompt[] {
  const spec = getPlatformSpec(targetPlatform);
  return spec.imageSlots.map((slot, idx) => {
    const prev = draft.imagePrompts[idx] || draft.imagePrompts[0];
    const cleanText = (prev?.text || `Editorial cat visual for ${spec.name}`)
      .replace(/--ar\s+\d+:\d+/gi, '')
      .trim()
      .replace(/,\s*$/, '');
    return {
      label: slot.label,
      aspectRatio: slot.aspectRatio,
      width: slot.width,
      height: slot.height,
      isCustomSize: false,
      text: `${cleanText}, ${slot.styleHint}`,
    };
  });
}

/** 零密钥本地跨平台改写：保留当前稿件的真实要点、标题与摘要，按目标平台结构重组 */
export function adaptDraftLocally(draft: Draft, targetPlatform: PlatformId): DraftContent {
  const spec = getPlatformSpec(targetPlatform);
  const activeTitle = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '养猫干货';
  const points = extractKeyPoints(draft.article, 4);
  const quote = extractFirstQuote(draft.article);
  const summary = draft.summary.trim() || (points[0] ? `${points[0]}。` : `关于「${draft.topic}」的实用总结。`);
  const tags = spec.hashtags.join(' ');
  const titles = (draft.titles.length ? draft.titles : [activeTitle]).map((t) => clampTitle(t, spec.titleMaxLen));
  const imagePrompts = remapPromptsForPlatform(draft, targetPlatform);

  let article = '';
  if (spec.id === 'xhs_card' || spec.id === 'douyin_card') {
    const p1 = points[0] || activeTitle;
    const p2 = points.slice(0, 3).map((p) => `- **${p}**`).join('\n') || `- **${summary}**`;
    const p3 = quote || summary;
    article = [
      `## 卡片 01｜核心痛点\n\n**${clampTitle(activeTitle, spec.titleMaxLen)}** — ${p1}`,
      `## 卡片 02｜重点速览\n\n${p2}`,
      `## 卡片 03｜总结与互动\n\n> ${p3}\n\n觉得实用记得**点赞收藏**，评论区说说你家猫咪的情况！`,
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  } else if (spec.id === 'douyin_sticker') {
    article = [
      `${clampTitle(activeTitle, spec.titleMaxLen)}`,
      quote ? `> ${quote}` : `> ${summary}`,
      points[0] ? `${points[0]}，你家毛孩子是不是也这样？评论区晒图聊聊！` : '你家毛孩子是不是也这样？评论区晒图聊聊！',
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  } else if (spec.id === 'weitoutiao') {
    const bullets = points.slice(0, 3).map((p) => `- ${p}`).join('\n');
    article = [
      `聊个养猫人很关心的话题：**${activeTitle}**。`,
      summary,
      bullets,
      '你怎么看？欢迎在评论区聊聊你家主子的真实情况。',
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  } else if (spec.id === 'xiaohongshu' || spec.id === 'wechat_sticker') {
    const bullets = points.map((p) => `- **${p}**`).join('\n');
    article = [
      `${summary}`,
      bullets ? `## 核心要点整理\n\n${bullets}` : '',
      quote ? `> ${quote}` : '',
      '建议先收藏再慢慢对照，你家猫咪有类似情况吗？评论区一起交流～',
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  } else if (spec.id === 'zhihu') {
    const bodyWithoutTags = draft.article.replace(/\n*(?:#\S+\s*)+$/g, '').trim();
    const hasConclusion = bodyWithoutTags.includes('先说结论');
    article = [
      hasConclusion ? '' : `> **先说结论**：${summary}`,
      bodyWithoutTags,
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  } else {
    // 微信公众号 / 今日头条：保留完整长图文，仅追加或清理对应平台标签
    const cleaned = draft.article.replace(/\n*(?:#\S+\s*)+$/g, '').trim();
    article = [cleaned, tags].filter(Boolean).join('\n\n');
  }

  return {
    titles,
    summary,
    article,
    imagePrompts,
  };
}

/** 构建用于自定义 LLM 一稿多发转写的 User Prompt */
export function buildAdaptUserPrompt(draft: Draft, targetPlatform: PlatformId): string {
  const spec = getPlatformSpec(targetPlatform);
  const activeTitle = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic;
  const slotDesc = spec.imageSlots.map((s) => `${s.label}（${s.aspectRatio}）`).join('、');

  return `请将以下已有稿件忠实改写为适合【${spec.name}】发布的内容全案，保留原稿核心事实与观点，按目标平台的阅读节奏、字数（约${spec.defaultWordCount}字）与结构重新组织：

【原稿标题】：${activeTitle}
【原稿摘要】：${draft.summary}
【原稿正文】：
${draft.article}

【目标平台要求】：
- ${spec.promptGuidance}
- 标题控制在 ${spec.titleMaxLen} 字以内
- 3组配图提示词严格对应比例：${slotDesc}`;
}
