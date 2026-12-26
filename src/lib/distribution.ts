import type { Draft, Tone } from '../types';

const TONE_TAGS: Record<Tone, string[]> = {
  science: ['#科学养猫', '#新手养猫', '#猫咪健康', '#养猫避坑', '#养猫攻略'],
  story: ['#治愈系猫咪', '#独居养猫', '#猫咪日常', '#毛孩子', '#暖心瞬间'],
  roast: ['#养猫日常', '#铲屎官实录', '#猫咪迷惑行为', '#搞笑猫咪', '#猫主子'],
};

function cleanLine(text: string): string {
  return text
    .replace(/^#+\s*/, '')
    .replace(/^[-*•]\s+/, '')
    .replace(/^>\s*/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .trim();
}

function extractHighlights(article: string, maxCount = 4): string[] {
  const lines = article.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const headings = lines.filter((l) => /^##\s+/.test(l)).map(cleanLine).filter(Boolean);
  const bullets = lines.filter((l) => /^[-*•]\s+/.test(l)).map(cleanLine).filter(Boolean);
  const merged = [...headings, ...bullets].filter((item) => item.length >= 4);
  if (merged.length > 0) return merged.slice(0, maxCount);

  return lines
    .map(cleanLine)
    .filter((l) => l.length >= 12)
    .slice(0, maxCount)
    .map((l) => (l.length > 48 ? `${l.slice(0, 48)}…` : l));
}

/** 提取小红书图文笔记文案（含短标题、要点与垂类标签） */
export function buildXiaohongshuCopy(draft: Draft): string {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '养猫笔记').trim();
  const highlights = extractHighlights(draft.article, 4);
  const tags = (TONE_TAGS[draft.tone] || TONE_TAGS.science).join(' ');

  const parts = [
    title,
    '',
    draft.summary ? draft.summary.trim() : '整理了一份实操清单，建议养猫人先收藏再看。',
    '',
    ...highlights.map((item, idx) => `${idx + 1}. ${item}`),
    '',
    '你家主子有类似情况吗？评论区晒出猫咪品种和现状，一起交流。',
    '',
    tags,
  ];
  return parts.join('\n');
}

/** 提取朋友圈转发短评（精简 3 行 + 引导阅读） */
export function buildMomentsCopy(draft: Draft, accountName: string): string {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '今日推文').trim();
  const lead = draft.summary?.trim() || '今天整理了一篇非常实用的养猫干货，推荐给身边养猫的朋友。';
  return `${lead}\n\n今日更新：《${title}》\n点开全文查看完整避坑清单 — ${accountName || '猫宠创作台'}`;
}

/** 提取公众号评论区置顶互动语 */
export function buildPinnedComment(draft: Draft): string {
  const topic = draft.topic?.trim() || '今天的话题';
  const promptByTone: Record<Tone, string> = {
    science: `关于「${topic}」，你家猫咪平时最让你头疼的细节是什么？欢迎在评论区留言（附猫咪月龄/饮食情况），抽空逐条回复。`,
    story: `读完「${topic}」，你和自家猫咪最难忘的一个瞬间是什么？评论区留下你们的故事，让更多爱猫人一起被治愈。`,
    roast: `关于「${topic}」，欢迎在评论区晒出你家逆子的离谱战绩，看看谁家主子最费铲屎官。`,
  };
  return promptByTone[draft.tone] || promptByTone.science;
}
