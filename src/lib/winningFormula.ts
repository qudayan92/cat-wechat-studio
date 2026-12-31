import { TONE_META } from '../constants';
import { getPlatformSpec, type PlatformId } from './platforms';
import type { ScheduleItem, Tone } from '../types';

export interface PersonalWinningFormula {
  hasData: boolean;
  trackedCount: number;
  bestPlatform: PlatformId;
  bestPlatformName: string;
  bestTone: Tone;
  bestToneLabel: string;
  avgTopTitleLength: number;
  topTopics: string[];
  /** 直接注入 buildMasterPrompt 的个人历史爆款基因指令 */
  promptNote: string;
  /** UI 展示的一句话复盘洞察 */
  summaryText: string;
}

function scoreScheduleEngagement(item: ScheduleItem): number {
  const m = item.metrics;
  if (!m) return 0;
  return (
    (m.views || 0) * 0.04 +
    (m.likes || 0) * 3 +
    (m.collects || 0) * 5 +
    (m.comments || 0) * 7 +
    (m.followers || 0) * 12 +
    (m.landingClicks || 0) * 4
  );
}

/**
 * F12：从「数据复盘」已录入的真实互动指标中自动提炼个人账号历史爆款基因，反哺下一篇创作
 */
export function extractPersonalWinningFormula(schedule: ScheduleItem[]): PersonalWinningFormula {
  const tracked = schedule
    .filter((it) => {
      const m = it.metrics;
      return Boolean(m && (m.views > 0 || m.likes > 0 || m.collects > 0 || m.comments > 0 || m.followers > 0));
    })
    .map((it) => ({ item: it, score: scoreScheduleEngagement(it) }))
    .sort((a, b) => b.score - a.score);

  if (tracked.length === 0) {
    return {
      hasData: false,
      trackedCount: 0,
      bestPlatform: 'xiaohongshu',
      bestPlatformName: '小红书',
      bestTone: 'roast',
      bestToneLabel: TONE_META.roast.label,
      avgTopTitleLength: 18,
      topTopics: [],
      promptNote:
        '优先采用“前3秒真实生活反差钩子 + 具象养猫细节 + 低门槛晒猫互动问句”的高赞猫宠结构，标题控制在 16-22 字以内。',
      summaryText: '暂未在「热点排期 → 数据复盘」录入历史数据，开启后将使用猫宠垂类通用高赞基因模板。',
    };
  }

  const topSlice = tracked.slice(0, Math.min(3, tracked.length));
  const platformScore = new Map<PlatformId, number>();
  const toneScore = new Map<Tone, number>();

  for (const { item, score } of tracked) {
    platformScore.set(item.platform, (platformScore.get(item.platform) || 0) + score);
    toneScore.set(item.tone, (toneScore.get(item.tone) || 0) + score);
  }

  const bestPlatform = [...platformScore.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || topSlice[0].item.platform;
  const bestTone = [...toneScore.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || topSlice[0].item.tone;
  const bestPlatformName = getPlatformSpec(bestPlatform).shortName;
  const bestToneLabel = TONE_META[bestTone]?.label || '科普干货';

  const avgTopTitleLength = Math.max(
    12,
    Math.round(
      topSlice.reduce((sum, x) => sum + Array.from(x.item.topic.trim()).length, 0) / topSlice.length,
    ),
  );
  const topTopics = topSlice.map((x) => x.item.topic.trim()).filter(Boolean);

  const promptNote = `该账号基于 ${tracked.length} 篇真实发布复盘的高互动基因为：最强组合「${bestPlatformName} × ${bestToneLabel}」，历史高赞选题代表为《${topTopics.join('》《')}》，高互动标题平均字数约 ${avgTopTitleLength} 字；请延续这种切入节奏、情绪浓度与互动引导方式。`;

  const summaryText = `已从 ${tracked.length} 篇复盘稿提炼爆款基因：最佳组合「${bestPlatformName} · ${bestToneLabel}」，Top 标题均长 ${avgTopTitleLength} 字。`;

  return {
    hasData: true,
    trackedCount: tracked.length,
    bestPlatform,
    bestPlatformName,
    bestTone,
    bestToneLabel,
    avgTopTitleLength,
    topTopics,
    promptNote,
    summaryText,
  };
}
