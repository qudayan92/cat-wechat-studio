import { describe, expect, it } from 'vitest';
// @ts-expect-error -- ESM JS module without d.ts declarations
import { classifyEmotionDimension, clearLiveHotspotsCache, fetchLiveHotspots, normalizeLiveHotspotItems } from '../../server/liveHotspots.mjs';

describe('liveHotspots cat-vertical relevance & emotion engine', () => {
  it('strictly drops unrelated geopolitics/news and classifies cat viral items by emotion', () => {
    const items = normalizeLiveHotspotItems([
      {
        source: '头条热榜',
        rawTitle: '古巴宣布与美国断交',
        heatText: '3993万热度',
        heatScore: 39930000,
        url: 'https://www.toutiao.com/1',
        forceCatDirect: false,
      },
      {
        source: 'B站喵星人热榜',
        rawTitle: '这只胖橘猫偷吃冻干被当场抓获笑疯了',
        heatText: '186.5万播放',
        heatScore: 1865000,
        url: 'https://www.bilibili.com/video/BV1roast',
        forceCatDirect: true,
      },
      {
        source: 'B站喵星人热榜',
        rawTitle: '暴雨夜救助一只浑身发抖的小奶猫，带回家后直接贴贴呼噜',
        heatText: '92.1万播放',
        heatScore: 921000,
        url: 'https://www.bilibili.com/video/BV1warm',
        forceCatDirect: true,
      },
      {
        source: '知乎猫宠/情绪',
        rawTitle: '独居打工人下班后的情绪价值有多重要？',
        heatText: '120万热度',
        heatScore: 1200000,
        url: 'https://www.zhihu.com/question/1',
        forceCatDirect: false,
      },
    ]);

    expect(items.some((i: { rawTitle: string }) => i.rawTitle.includes('古巴'))).toBe(false);
    expect(items).toHaveLength(3);
    expect(items[0].emotion).toBe('roast');
    expect(items[0].emotionLabel).toBe('真实槽点');
    expect(items[1].emotion).toBe('warm');
    expect(items[1].emotionLabel).toBe('治愈温度');
    expect(classifyEmotionDimension('猫咪换粮软便怎么排查').emotion).toBe('insight');
  });

  it('preserves previous cache when a force refresh hits transient upstream errors', async () => {
    clearLiveHotspotsCache();
    let failAll = false;
    const mockFetch = async (url: string) => {
      if (failAll) throw new Error('rate limited');
      if (url.includes('ranking/region?rid=218')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                title: '半夜三点我家逆子猫跑酷把水杯踢飞了',
                play: 450000,
                favorites: 12000,
                bvid: 'BV1cat1',
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    };

    const first = await fetchLiveHotspots({ force: true, fetchImpl: mockFetch });
    expect(first.items).toHaveLength(1);
    expect(first.items[0].emotion).toBe('roast');

    failAll = true;
    const fallback = await fetchLiveHotspots({ force: true, fetchImpl: mockFetch });
    expect(fallback.staleFallback).toBe(true);
    expect(fallback.items).toHaveLength(1);
  });
});
