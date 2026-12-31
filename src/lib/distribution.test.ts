import { describe, expect, it } from 'vitest';
import {
  buildCommentEngagementPack,
  buildDouyinScript,
  buildMomentsCopy,
  buildPinnedComment,
  buildWeitoutiaoCopy,
  buildXiaohongshuCopy,
} from './distribution';
import type { Draft } from '../types';

const sampleDraft: Draft = {
  id: 'd1',
  createdAt: 1700000000000,
  topic: '猫咪不爱喝水怎么办',
  tone: 'science',
  source: '零密钥即时引擎',
  selectedTitleIdx: 0,
  titles: ['猫咪不爱喝水？3招骗水实操'],
  summary: '掌握流动水源与湿粮补水，远离泌尿道问题。',
  article: '## 为什么猫不爱喝水\n\n猫咪祖先来自沙漠。\n\n## 3个立竿见影的骗水法\n\n- 换成陶瓷宽口碗\n- 每日加一顿主食罐头',
  imagePrompts: [],
};

describe('multi-platform distribution helpers', () => {
  it('builds Xiaohongshu copy with title, bullet highlights, and hashtags', () => {
    const out = buildXiaohongshuCopy(sampleDraft);
    expect(out).toContain('猫咪不爱喝水？3招骗水实操');
    expect(out).toContain('1. 为什么猫不爱喝水');
    expect(out).toContain('#科学养猫');
  });

  it('builds Moments copy with summary, title, and account name', () => {
    const out = buildMomentsCopy(sampleDraft, '橘座科学养猫局');
    expect(out).toContain('《猫咪不爱喝水？3招骗水实操》');
    expect(out).toContain('橘座科学养猫局');
  });

  it('builds tone-aware pinned comment prompt', () => {
    expect(buildPinnedComment(sampleDraft)).toContain('猫咪不爱喝水怎么办');
    expect(buildPinnedComment({ ...sampleDraft, tone: 'roast' })).toContain('逆子');
  });

  it('builds 45s Douyin script with hook, points, and CTA', () => {
    const out = buildDouyinScript(sampleDraft);
    expect(out).toContain('【0-3秒 黄金钩子】');
    expect(out).toContain('第1点：');
    expect(out).toContain('#科学养猫');
  });

  it('builds Weitoutiao short update with title bracket and bullets', () => {
    const out = buildWeitoutiaoCopy(sampleDraft);
    expect(out).toContain('【猫咪不爱喝水？3招骗水实操】');
    expect(out).toContain('· 为什么猫不爱喝水');
  });

  it('builds 3-tier comment engagement pack with cat persona injection', () => {
    const pack = buildCommentEngagementPack(
      { ...sampleDraft, tone: 'story' },
      {
        id: 'cat_1',
        name: '橘座',
        breed: '橘猫',
        age: '3岁',
        personality: '贪吃粘人',
        visualPrompt: 'a fluffy ginger tabby cat',
      },
    );
    expect(pack).toHaveLength(3);
    expect(pack[0].floor).toContain('1楼');
    expect(pack[0].text).toContain('「橘座」');
    expect(pack[1].floor).toContain('2楼');
    expect(pack[1].text).toContain('3岁橘猫「橘座」');
    expect(pack[2].floor).toContain('3楼');
    expect(pack[2].text).toContain('晒猫接龙');
  });
});
