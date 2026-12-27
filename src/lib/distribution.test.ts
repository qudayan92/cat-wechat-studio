import { describe, expect, it } from 'vitest';
import {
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
});
