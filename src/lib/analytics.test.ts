import { describe, expect, it } from 'vitest';
import { computeReviewAnalytics } from './analytics';
import { useStudioStore } from '../store/useStudioStore';
import type { ScheduleItem } from '../types';

describe('computeReviewAnalytics', () => {
  it('returns zeroed metrics when no schedule item has metrics', () => {
    const empty = computeReviewAnalytics([]);
    expect(empty.trackedCount).toBe(0);
    expect(empty.totalViews).toBe(0);
    expect(empty.avgEngagementRate).toBe(0);
    expect(empty.topCombos).toEqual([]);
    expect(empty.bestPost).toBeNull();
  });

  it('aggregates KPIs and ranks top platform x tone combos by avgViews', () => {
    const items: ScheduleItem[] = [
      {
        id: 'a',
        date: '2026-12-20',
        topic: '换季猫咪软便居家排查',
        platform: 'xiaohongshu',
        tone: 'science',
        status: 'published',
        createdAt: 1,
        metrics: { views: 12000, likes: 480, collects: 360, comments: 60, followers: 95, updatedAt: 10 },
      },
      {
        id: 'b',
        date: '2026-12-21',
        topic: '猫粮配料表避坑指南',
        platform: 'xiaohongshu',
        tone: 'science',
        status: 'published',
        createdAt: 2,
        metrics: { views: 8000, likes: 300, collects: 220, comments: 40, followers: 55, updatedAt: 20 },
      },
      {
        id: 'c',
        date: '2026-12-22',
        topic: '养猫前 vs 养猫后真实反差',
        platform: 'wechat',
        tone: 'roast',
        status: 'published',
        createdAt: 3,
        metrics: { views: 5000, likes: 150, collects: 50, comments: 50, followers: 30, updatedAt: 30 },
      },
      {
        id: 'd',
        date: '2026-12-23',
        topic: '待写选题',
        platform: 'zhihu',
        tone: 'science',
        status: 'todo',
        createdAt: 4,
      },
    ];

    const result = computeReviewAnalytics(items);
    expect(result.trackedCount).toBe(3);
    expect(result.totalViews).toBe(25000);
    expect(result.totalEngagements).toBe(900 + 560 + 250);
    expect(result.avgEngagementRate).toBe(6.8);
    expect(result.totalFollowers).toBe(180);
    expect(result.bestPost?.id).toBe('a');

    expect(result.topCombos).toHaveLength(2);
    expect(result.topCombos[0]).toMatchObject({
      platform: 'xiaohongshu',
      tone: 'science',
      posts: 2,
      avgViews: 10000,
      engagementRate: 7.3,
      totalFollowers: 150,
    });
    expect(result.topCombos[1]).toMatchObject({
      platform: 'wechat',
      tone: 'roast',
      posts: 1,
      avgViews: 5000,
      engagementRate: 5,
      totalFollowers: 30,
    });
  });

  it('persists schedule metrics and promotes item status to published in store', () => {
    const store = useStudioStore.getState();
    const created = store.addScheduleItem({
      date: '2026-12-27',
      topic: '猫咪冬天喝水少怎么办',
      platform: 'xiaohongshu',
      tone: 'science',
    });
    expect(created.status).toBe('todo');

    useStudioStore.getState().updateScheduleMetrics(created.id, {
      views: 12500,
      likes: 480,
      collects: 320,
      comments: 85,
      followers: 110,
      landingClicks: 1850,
      note: '实拍饮水机对比图点击率高',
    });

    const updated = useStudioStore.getState().schedule.find((s) => s.id === created.id);
    expect(updated?.status).toBe('published');
    expect(updated?.metrics?.views).toBe(12500);
    expect(updated?.metrics?.followers).toBe(110);
    expect(updated?.metrics?.landingClicks).toBe(1850);
    expect(updated?.metrics?.note).toBe('实拍饮水机对比图点击率高');

    // 清理测试排期
    useStudioStore.getState().deleteScheduleItem(created.id);
  });
});
