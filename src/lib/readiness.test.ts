import { describe, expect, it } from 'vitest';
import { createDefaultDouyinCard } from './douyinCard';
import { evaluatePublishReadiness } from './readiness';
import type { Draft } from '../types';

const cleanDraft: Draft = {
  id: 'r1',
  createdAt: 1700000000000,
  topic: '猫咪换粮软便排查',
  tone: 'science',
  source: '零密钥即时引擎',
  selectedTitleIdx: 0,
  titles: ['换粮软便别急着喂药：先看这3个细节'],
  summary: '七日换粮节奏和便便形态对照，新手照着排查就行。',
  article:
    '我家老二去年秋天换新粮，第三天拉出像软冰淇淋一样的便便。\n\n别急着往医院跑，我当时按这三步稳住了：\n\n- 把新粮比例退回 20%，混着旧粮喂两天\n- 停掉所有冻干零食，只留主粮和温水\n- 观察猫咪精神和食欲，连续 48 小时好转就不用折腾',
  imagePrompts: [
    { label: '封面图', text: 'cat portrait', imageUrl: 'data:image/png;base64,abc' },
  ],
};

describe('evaluatePublishReadiness', () => {
  it('passes all 5 automated checks for a clean, illustrated draft', () => {
    const report = evaluatePublishReadiness(cleanDraft, 'wechat');
    expect(report.totalCount).toBe(5);
    expect(report.passedCount).toBe(5);
    expect(report.score).toBe(100);
    expect(report.items.every((i) => i.passed)).toBe(true);
  });

  it('flags sensitive terms, missing images, and over-length titles', () => {
    const badDraft: Draft = {
      ...cleanDraft,
      titles: ['全网第一！史上最强的猫咪换粮超级无敌全攻略：新手铲屎官必看绝对有效100%根治软便秘籍'],
      article: `${cleanDraft.article}\n\n这款粮绝对有效，100%根治软便。`,
      imagePrompts: [{ label: '封面图', text: 'cat portrait' }],
    };

    const report = evaluatePublishReadiness(badDraft, 'xiaohongshu');
    const byId = Object.fromEntries(report.items.map((i) => [i.id, i]));
    expect(byId.title.passed).toBe(false);
    expect(byId.compliance.passed).toBe(false);
    expect(byId.images.passed).toBe(false);
    expect(report.passedCount).toBeLessThan(5);
  });

  it('runs Douyin Interest Card 5-gate audit when platform is douyin_card', () => {
    const card = createDefaultDouyinCard('quiz');
    const report = evaluatePublishReadiness(cleanDraft, 'douyin_card', undefined, card);
    expect(report.totalCount).toBe(5);
    expect(report.passedCount).toBe(5);
    expect(report.items.some((i) => i.id === 'dual')).toBe(true);
    expect(report.items.some((i) => i.id === 'dedup')).toBe(true);
  });
});
