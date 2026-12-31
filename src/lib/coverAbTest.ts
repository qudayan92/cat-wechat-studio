import { renderEditorialCoverDataUrl } from './coverGenerator';
import { extractEmotionStoryDeck, renderEmotionStoryCardDataUrl } from './emotionCardGenerator';
import type { GeminiAspectRatio } from './geminiImage';
import type { CatProfile, Draft, ThemeKey } from '../types';

export interface CoverReadabilityReport {
  charCount: number;
  idealMax: number;
  score: number;
  grade: '黄金吸睛密度' | '可读性良好' | '字偏密建议精简';
  tip: string;
}

export interface CoverAbVariant {
  id: 'variant_a_hook' | 'variant_b_editorial';
  label: string;
  styleDesc: string;
  headline: string;
  dataUrl: string;
  readability: CoverReadabilityReport;
}

/** 评估首图标题字数密度与小屏缩略图 CTR 可读性（纯函数） */
export function evaluateCoverReadability(
  headline: string,
  aspectRatio: GeminiAspectRatio = '3:4',
): CoverReadabilityReport {
  const clean = headline.trim();
  const charCount = Array.from(clean).length;
  const isLandscape = aspectRatio === '21:9' || aspectRatio === '16:9' || aspectRatio === '3:2';
  const idealMax = isLandscape ? 18 : 22;

  if (charCount === 0) {
    return {
      charCount: 0,
      idealMax,
      score: 40,
      grade: '字偏密建议精简',
      tip: '首图缺少核心钩子标题，信息流划过时难以抓人眼球',
    };
  }

  if (charCount >= 8 && charCount <= idealMax) {
    const hasHookPunct = /[？?！!｜：:]/.test(clean);
    const score = Math.min(98, 88 + (hasHookPunct ? 8 : 2));
    return {
      charCount,
      idealMax,
      score,
      grade: '黄金吸睛密度',
      tip: `字数（${charCount}字）处在双行大字黄金区间，手机双列流缩略图一眼可读`,
    };
  }

  if (charCount < 8) {
    return {
      charCount,
      idealMax,
      score: 76,
      grade: '可读性良好',
      tip: `字数精炼（${charCount}字）视觉留白足，可酌情补一个反差词提升点击欲`,
    };
  }

  const overflow = charCount - idealMax;
  const score = Math.max(52, 82 - overflow * 3);
  return {
    charCount,
    idealMax,
    score,
    grade: score >= 70 ? '可读性良好' : '字偏密建议精简',
    tip: `当前 ${charCount} 字略超首图推荐上限（≤${idealMax}字），建议提炼核心痛点短句放大字号`,
  };
}

function buildShortPunchyHeadline(rawTitle: string, maxLen = 16): string {
  const clean = rawTitle.replace(/^[^｜|]+[｜|]\s*/, '').trim();
  const firstClause = clean.split(/[，,。！？!?：:]/)[0]?.trim() || clean;
  const arr = Array.from(firstClause);
  if (arr.length >= 8 && arr.length <= maxLen) return firstClause;
  const fullArr = Array.from(clean);
  return fullArr.length <= maxLen ? clean : `${fullArr.slice(0, maxLen).join('')}？`;
}

/** 离线生成首图 A/B 双版本（A版：情绪反差钩子风 vs B版：极简留白短标杂志风） */
export function buildCoverAbVariants(args: {
  draft: Draft;
  accountName: string;
  theme: ThemeKey;
  aspectRatio: GeminiAspectRatio;
  width: number;
  height: number;
  platformName: string;
  catProfile?: CatProfile | null;
}): CoverAbVariant[] {
  const fullTitle =
    args.draft.titles[args.draft.selectedTitleIdx] ||
    args.draft.titles[0] ||
    args.draft.topic ||
    '养猫后才懂的温柔与槽点';
  const shortTitle = buildShortPunchyHeadline(fullTitle, args.width > args.height ? 15 : 18);

  const deck = extractEmotionStoryDeck({
    title: fullTitle,
    summary: args.draft.summary,
    article: args.draft.article,
    catProfile: args.catProfile,
    count: 1,
  });
  const cardA = deck[0];
  const urlA = renderEmotionStoryCardDataUrl(cardA, {
    accountName: args.accountName,
    theme: args.theme,
    aspectRatio: args.aspectRatio,
    width: args.width,
    height: args.height,
    platformName: args.platformName,
  });

  const urlB = renderEditorialCoverDataUrl({
    title: shortTitle,
    accountName: args.accountName,
    tone: args.draft.tone,
    theme: args.theme === 'warm' ? 'minimal' : 'warm',
    subtitle: args.draft.summary,
    aspectRatio: args.aspectRatio,
    width: args.width,
    height: args.height,
    platformName: args.platformName,
  });

  return [
    {
      id: 'variant_a_hook',
      label: 'A 版 · 情绪钩子故事风',
      styleDesc: '完整痛点标题 + 开篇情绪引言，信息钩子浓',
      headline: cardA.headline,
      dataUrl: urlA,
      readability: evaluateCoverReadability(cardA.headline, args.aspectRatio),
    },
    {
      id: 'variant_b_editorial',
      label: 'B 版 · 大字短标杂志风',
      styleDesc: '提炼短句放大字号 + 高留白呼吸感，缩略图醒目',
      headline: shortTitle,
      dataUrl: urlB,
      readability: evaluateCoverReadability(shortTitle, args.aspectRatio),
    },
  ];
}
