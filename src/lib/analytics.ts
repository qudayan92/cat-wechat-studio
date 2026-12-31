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

export interface ReviewTrendPoint {
  date: string;
  views: number;
  engagements: number;
  followers: number;
}

/** 按日期聚合复盘趋势数据（最多取最近 10 个有数据的日期用于可视化趋势图） */
export function buildReviewTrend(schedule: ScheduleItem[]): ReviewTrendPoint[] {
  const byDate = new Map<string, ReviewTrendPoint>();
  for (const item of schedule) {
    if (!item.metrics) continue;
    const cur = byDate.get(item.date) || { date: item.date, views: 0, engagements: 0, followers: 0 };
    cur.views += Math.max(0, Number(item.metrics.views) || 0);
    cur.engagements +=
      Math.max(0, Number(item.metrics.likes) || 0) +
      Math.max(0, Number(item.metrics.collects) || 0) +
      Math.max(0, Number(item.metrics.comments) || 0);
    cur.followers += Math.max(0, Number(item.metrics.followers) || 0);
    byDate.set(item.date, cur);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-10);
}

export interface ImportedReviewRow {
  date: string;
  topic: string;
  platform: PlatformId;
  tone: Tone;
  views: number;
  likes: number;
  collects: number;
  comments: number;
  followers: number;
  landingClicks?: number;
  note?: string;
}

const PLATFORM_ALIAS: Record<string, PlatformId> = {
  公众号: 'wechat',
  微信公众号: 'wechat',
  wechat: 'wechat',
  知乎: 'zhihu',
  zhihu: 'zhihu',
  小红书: 'xiaohongshu',
  xiaohongshu: 'xiaohongshu',
  今日头条: 'toutiao',
  头条: 'toutiao',
  toutiao: 'toutiao',
  微头条: 'weitoutiao',
  weitoutiao: 'weitoutiao',
  微信贴图: 'wechat_sticker',
  小红书兴趣卡: 'xhs_card',
  抖音兴趣卡: 'douyin_card',
  douyin_card: 'douyin_card',
  抖音贴图: 'douyin_sticker',
};

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

/** 解析公众号/小红书/抖音导出的 CSV 数据表，兼容中英文常见表头 */
export function parseReviewCsv(csvText: string): ImportedReviewRow[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const findCol = (keys: string[]) => headers.findIndex((h) => keys.some((k) => h.includes(k)));

  const dateIdx = findCol(['日期', 'date', '时间']);
  const topicIdx = findCol(['选题', '标题', 'title', 'topic', '文章']);
  const platformIdx = findCol(['平台', 'platform', '渠道']);
  const viewsIdx = findCol(['阅读', '曝光', '浏览', 'views']);
  const likesIdx = findCol(['点赞', 'likes']);
  const collectsIdx = findCol(['收藏', 'collects']);
  const commentsIdx = findCol(['评论', 'comments']);
  const followersIdx = findCol(['涨粉', '关注', 'followers']);
  const landingIdx = findCol(['落地页', 'landing']);
  const noteIdx = findCol(['复盘', '备注', 'note']);

  const today = new Date().toISOString().slice(0, 10);
  const rows: ImportedReviewRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const topic = (topicIdx >= 0 ? cols[topicIdx] : cols[1] || cols[0] || '').trim();
    if (!topic) continue;

    const rawDate = (dateIdx >= 0 ? cols[dateIdx] : '').replace(/\//g, '-').slice(0, 10);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
    const rawPlatform = (platformIdx >= 0 ? cols[platformIdx] : '').trim();
    const platform: PlatformId = PLATFORM_ALIAS[rawPlatform] || PLATFORM_ALIAS[rawPlatform.toLowerCase()] || 'wechat';

    const num = (idx: number) => (idx >= 0 ? Math.max(0, Math.round(Number(cols[idx]) || 0)) : 0);
    const landingVal = landingIdx >= 0 && cols[landingIdx] ? num(landingIdx) : undefined;

    rows.push({
      date,
      topic,
      platform,
      tone: 'science',
      views: num(viewsIdx),
      likes: num(likesIdx),
      collects: num(collectsIdx),
      comments: num(commentsIdx),
      followers: num(followersIdx),
      landingClicks: landingVal,
      note: noteIdx >= 0 ? cols[noteIdx] || undefined : undefined,
    });
  }
  return rows;
}

/** 导出已录入复盘数据为 UTF-8 BOM CSV（可直接用 Excel 打开） */
export function buildReviewCsv(schedule: ScheduleItem[]): string {
  const header = '日期,选题,平台,阅读/曝光,点赞,收藏,评论,涨粉,落地页跳转,复盘心得';
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = schedule
    .filter((item) => Boolean(item.metrics))
    .map((item) => {
      const m = item.metrics!;
      return [
        item.date,
        esc(item.topic),
        item.platform,
        m.views,
        m.likes,
        m.collects,
        m.comments,
        m.followers,
        m.landingClicks ?? '',
        esc(m.note ?? ''),
      ].join(',');
    });
  return `\uFEFF${[header, ...body].join('\n')}`;
}
