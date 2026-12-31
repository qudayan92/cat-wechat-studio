import { describe, expect, it } from 'vitest';
import {
  buildSeriesSchedulePlan,
  buildWeeklySchedulePlan,
  curateLocalHotspotsForPlatform,
  decomposeViralCopyLocally,
  getMonthGridDates,
  getSeasonalHotspots,
  getWeekDates,
} from './hotspots';
import { useStudioStore } from '../store/useStudioStore';

describe('hotspot radar & content calendar planner', () => {
  it('returns timely seasonal and evergreen hotspots for any month', () => {
    const q4 = getSeasonalHotspots(new Date(2026, 11, 26));
    expect(q4.length).toBeGreaterThanOrEqual(8);
    expect(q4.some((h) => h.tag.includes('冬季'))).toBe(true);
  });

  it('decomposes pasted viral copy into 3 distinct cat-niche tones', () => {
    const res = decomposeViralCopyLocally('为什么越贵的猫粮，我家猫反而越不爱吃？实测5款热门粮', 'xiaohongshu');
    expect(res).toHaveLength(3);
    expect(res.map((r) => r.tone)).toEqual(['science', 'story', 'roast']);
    expect(res.every((r) => r.platform === 'xiaohongshu')).toBe(true);
  });

  it('builds a 7-day weekly plan while skipping already occupied dates', () => {
    const week = getWeekDates('2026-12-26');
    expect(week).toHaveLength(7);
    const plan = buildWeeklySchedulePlan(week, new Set([week[0], week[2]]), 'wechat', new Date(2026, 11, 26));
    expect(plan).toHaveLength(5);
    expect(plan.some((p) => p.date === week[0] || p.date === week[2])).toBe(false);

    const grid = getMonthGridDates(2026, 11);
    expect(grid.length % 7).toBe(0);
  });

  it('auto-transitions schedule item from todo -> drafted on generateDraft -> published', async () => {
    useStudioStore.setState({ schedule: [], activeScheduleId: null });
    const item = useStudioStore.getState().addScheduleItem({
      date: '2026-12-26',
      topic: '冬季猫咪骗水实操',
      platform: 'xiaohongshu',
      tone: 'science',
    });
    expect(item.status).toBe('todo');

    useStudioStore.getState().startWritingFromSchedule(item.id);
    expect(useStudioStore.getState().platform).toBe('xiaohongshu');
    expect(useStudioStore.getState().activeSubTab).toBe('compose');
    expect(useStudioStore.getState().activeScheduleId).toBe(item.id);

    await useStudioStore.getState().generateDraft();
    const afterGen = useStudioStore.getState().schedule.find((s) => s.id === item.id);
    expect(afterGen?.status).toBe('drafted');
    expect(afterGen?.draftId).toBeTruthy();

    useStudioStore.getState().markActiveSchedulePublished();
    const afterPub = useStudioStore.getState().schedule.find((s) => s.id === item.id);
    expect(afterPub?.status).toBe('published');

    const addedCount = useStudioStore.getState().fillWeekSchedule('2026-12-26');
    expect(addedCount).toBe(6);
  });

  it('curates rotating local hotspots tailored to the active platform', () => {
    const batch1 = curateLocalHotspotsForPlatform('douyin_card', 0);
    const batch2 = curateLocalHotspotsForPlatform('douyin_card', 1);
    expect(batch1).toHaveLength(4);
    expect(batch1.every((h) => h.platform === 'douyin_card')).toBe(true);
    expect(batch1[0].topic).not.toBe(batch2[0].topic);
  });

  it('builds and persists a multi-episode series schedule across consecutive dates', () => {
    const plan = buildSeriesSchedulePlan({
      seriesTitle: '新手接幼猫存活指南',
      episodes: 5,
      startDateIso: '2026-12-28',
      platform: 'wechat',
    });
    expect(plan).toHaveLength(5);
    expect(plan[0].date).toBe('2026-12-28');
    expect(plan[4].date).toBe('2027-01-01');
    expect(plan[0].topic).toContain('【新手接幼猫存活指南 · 第1期】');

    const beforeLen = useStudioStore.getState().schedule.length;
    const created = useStudioStore.getState().createSeriesSchedule({
      seriesTitle: '冬季泌尿道避坑',
      episodes: 3,
      startDateIso: '2026-12-28',
      platform: 'xiaohongshu',
    });
    expect(created).toBe(3);
    expect(useStudioStore.getState().schedule.length).toBe(beforeLen + 3);
  });
});
