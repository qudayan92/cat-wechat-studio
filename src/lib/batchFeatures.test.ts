import { describe, expect, it } from 'vitest';
import { WECHAT_THEMES } from '../constants';
import { buildReviewCsv, buildReviewTrend, parseReviewCsv } from './analytics';
import { buildCatCareScheduleMarkdown, buildCatFoodComparisonMarkdown, DEFAULT_COMPARE_FOODS } from './catTools';
import { extractCarouselSlides } from './coverGenerator';
import { computeParagraphDiff, revertParagraphInArticle } from './diff';
import { buildPublishBundleZipBytes } from './exporter';
import { buildMasterPrompt } from './prompt';
import { buildZipBytes, crc32 } from './zipBuilder';
import type { Draft, ScheduleItem } from '../types';

const mockDraft: Draft = {
  id: 'bundle_1',
  createdAt: 1700000000000,
  topic: '猫咪换季掉毛',
  tone: 'science',
  source: '零密钥即时引擎',
  selectedTitleIdx: 0,
  titles: ['换季猫毛满天飞？3招立竿见影'],
  summary: '每天梳毛 3 分钟 + Omega-3 鱼油补充。',
  article: '## 一、为什么换季掉毛严重\n\n春秋季光照变化触发换毛。\n\n## 二、3个居家实操\n\n- 每天顺毛梳 3 分钟\n- 适量补充深海鱼油',
  imagePrompts: [
    {
      label: '封面图',
      text: 'cat portrait',
      imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2d8AAAAASUVORK5CYII=',
    },
  ],
};

describe('batch roadmap features (#1–#11)', () => {
  it('#1 builds valid ZIP archive with PK header, CRC32, text files, and decoded PNG image', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const simpleZip = buildZipBytes([{ name: 'hello.txt', data: 'world' }]);
    expect(simpleZip[0]).toBe(0x50); // 'P'
    expect(simpleZip[1]).toBe(0x4b); // 'K'

    const bundle = buildPublishBundleZipBytes({
      draft: mockDraft,
      account: '深夜猫咖治愈馆',
      theme: WECHAT_THEMES.warm,
    });
    expect(bundle.filename).toContain('全套发布包.zip');
    expect(bundle.fileCount).toBe(6); // md + html + txt + dist + storyboard.csv + 1 png
    expect(bundle.bytes.length).toBeGreaterThan(200);
  });

  it('#2 extracts structured carousel slides from draft markdown', () => {
    const slides = extractCarouselSlides({
      title: mockDraft.titles[0],
      summary: mockDraft.summary,
      article: mockDraft.article,
      count: 3,
    });
    expect(slides).toHaveLength(3);
    expect(slides[0].heading).toBe('换季猫毛满天飞？3招立竿见影');
    expect(slides[1].heading).toContain('为什么换季掉毛严重');
    expect(slides[2].bullets.some((b) => b.includes('梳'))).toBe(true);
  });

  it('#4 & #7 injects personal style sample and sponsored brief into master prompt', () => {
    const prompt = buildMasterPrompt({
      platform: 'wechat',
      topic: '猫咪换粮',
      tone: 'science',
      wordCount: 1500,
      angle: '避坑指南',
      styleSample: {
        id: 's1',
        title: '我的口吻',
        excerpt: '讲真，养猫这三年我踩过的坑能写一本书，尤其是换粮这事千万别图省事。',
        createdAt: 1,
      },
      sponsoredBrief: {
        enabled: true,
        brand: '喵星烘焙粮',
        sellingPoints: '单一鲜鸡肉、不喷油',
        cta: '评论区领试吃装',
      },
    });
    expect(prompt).toContain('【个人真实文风参考');
    expect(prompt).toContain('养猫这三年我踩过的坑');
    expect(prompt).toContain('【商单自然植入要求】：合作品牌/产品「喵星烘焙粮」');
    expect(prompt).toContain('评论区领试吃装');
  });

  it('#5 computes paragraph-level diff and reverts a single paragraph cleanly', () => {
    const before = '第一段原文。\n\n第二段有AI味。\n\n第三段保持不变。';
    const after = '第一段原文。\n\n第二段已口语化改写。\n\n第三段保持不变。';
    const diff = computeParagraphDiff(before, after);
    const changed = diff.filter((d) => d.status !== 'unchanged');
    expect(changed).toHaveLength(1);
    expect(changed[0].index).toBe(1);

    const reverted = revertParagraphInArticle(after, 1, changed[0].before);
    expect(reverted).toBe(before);
  });

  it('#8 parses & exports review CSV and builds chronological trend points', () => {
    const csv = [
      '日期,选题,平台,阅读/曝光,点赞,收藏,评论,涨粉,落地页跳转,复盘心得',
      '2026-12-25,冬季猫咪骗水法,小红书,8500,320,210,45,66,,实拍图点击高',
      '2026-12-26,猫咪喂食计算卡,抖音兴趣卡,12000,410,190,38,92,2400,卡面点击率高',
    ].join('\n');
    const rows = parseReviewCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].platform).toBe('xiaohongshu');
    expect(rows[1].platform).toBe('douyin_card');
    expect(rows[1].landingClicks).toBe(2400);

    const schedule: ScheduleItem[] = rows.map((r, i) => ({
      id: `s_${i}`,
      date: r.date,
      topic: r.topic,
      platform: r.platform,
      tone: r.tone,
      status: 'published',
      createdAt: i,
      metrics: {
        views: r.views,
        likes: r.likes,
        collects: r.collects,
        comments: r.comments,
        followers: r.followers,
        landingClicks: r.landingClicks,
        note: r.note,
        updatedAt: i,
      },
    }));

    const trend = buildReviewTrend(schedule);
    expect(trend).toHaveLength(2);
    expect(trend[1].views).toBe(12000);

    const exported = buildReviewCsv(schedule);
    expect(exported).toContain('冬季猫咪骗水法');
    expect(exported).toContain('2400');
  });

  it('#9 builds cat food comparison table and cat care schedule markdown', () => {
    const table = buildCatFoodComparisonMarkdown(DEFAULT_COMPARE_FOODS);
    expect(table).toContain('| 产品名称 | 粗蛋白 |');
    expect(table).toContain('低温烘焙纯鸡粮');

    const scheduleMd = buildCatCareScheduleMarkdown('senior');
    expect(scheduleMd).toContain('中老年猫阶段');
    expect(scheduleMd).toContain('每 6 个月 1 次');
  });
});
