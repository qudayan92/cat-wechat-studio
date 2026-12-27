import type { PlatformId } from './platforms';
import type { ScheduleItem, Tone } from '../types';

export interface ComboInsight {
  key: string;
  platform: PlatformId;
  tone: Tone;
  posts: number;
  avgViews: number;
  engagementRate: number;
  totalFollowers: number;
}

export interface ReviewAnalytics {
  trackedCount: number;
  totalViews: number;
  totalEngagements: number;
  avgEngagementRate: number;
  totalFollowers: number;
  topCombos: ComboInsight[];
  bestPost: ScheduleItem | null;
}

/** 汇总所有已录入数据的排期表现，计算高转化「平台 × 调性」爆款组合 */
export function computeReviewAnalytics(schedule: ScheduleItem[]): ReviewAnalytics {
  const tracked = schedule.filter((item) => item.metrics && item.metrics.views >= 0);
  if (tracked.length === 0) {
    return {
      trackedCount: 0,
      totalViews: 0,
      totalEngagements: 0,
      avgEngagementRate: 0,
      totalFollowers: 0,
      topCombos: [],
      bestPost: null,
    };
  }

  let totalViews = 0;
  let totalEngagements = 0;
  let totalFollowers = 0;
  let bestPost: ScheduleItem | null = null;
  let bestViews = -1;

  const comboMap = new Map<
    string,
    { platform: PlatformId; tone: Tone; posts: number; views: number; engagements: number; followers: number }
  >();

  for (const item of tracked) {
    const m = item.metrics!;
    const views = Math.max(0, Number(m.views) || 0);
    const eng =
      Math.max(0, Number(m.likes) || 0) +
      Math.max(0, Number(m.collects) || 0) +
      Math.max(0, Number(m.comments) || 0);
    const fol = Math.max(0, Number(m.followers) || 0);

    totalViews += views;
    totalEngagements += eng;
    totalFollowers += fol;

    if (views > bestViews) {
      bestViews = views;
      bestPost = item;
    }

    const key = `${item.platform}__${item.tone}`;
    const cur = comboMap.get(key) || {
      platform: item.platform,
      tone: item.tone,
      posts: 0,
      views: 0,
      engagements: 0,
      followers: 0,
    };
    cur.posts += 1;
    cur.views += views;
    cur.engagements += eng;
    cur.followers += fol;
    comboMap.set(key, cur);
  }

  const topCombos: ComboInsight[] = [...comboMap.entries()]
    .map(([key, c]) => ({
      key,
      platform: c.platform,
      tone: c.tone,
      posts: c.posts,
      avgViews: Math.round(c.views / c.posts),
      engagementRate: c.views > 0 ? Number(((c.engagements / c.views) * 100).toFixed(1)) : 0,
      totalFollowers: c.followers,
    }))
    .sort((a, b) => b.avgViews - a.avgViews || b.engagementRate - a.engagementRate)
    .slice(0, 5);

  return {
    trackedCount: tracked.length,
    totalViews,
    totalEngagements,
    avgEngagementRate: totalViews > 0 ? Number(((totalEngagements / totalViews) * 100).toFixed(1)) : 0,
    totalFollowers,
    topCombos,
    bestPost,
  };
}
