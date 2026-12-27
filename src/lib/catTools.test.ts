import { describe, expect, it } from 'vitest';
import {
  analyzeCatFoodIngredients,
  buildIngredientReviewDraft,
  buildMimicDraftFromStructure,
  deconstructViralArticle,
  SAMPLE_INGREDIENTS,
  SAMPLE_VIRAL_POST,
  scoreHeadline,
} from './catTools';

describe('vertical cat-niche power tools', () => {
  it('scores high-meat cat food much higher than grain/additive-heavy food and builds review draft', () => {
    const good = analyzeCatFoodIngredients(SAMPLE_INGREDIENTS[0].name, SAMPLE_INGREDIENTS[0].text);
    const bad = analyzeCatFoodIngredients(SAMPLE_INGREDIENTS[1].name, SAMPLE_INGREDIENTS[1].text);

    expect(good.score).toBeGreaterThanOrEqual(80);
    expect(good.verdict).toBe('推荐入手');
    expect(good.goodHits.length).toBeGreaterThanOrEqual(4);

    expect(bad.score).toBeLessThan(58);
    expect(bad.verdict).toBe('建议避坑');
    expect(bad.badHits.length).toBeGreaterThanOrEqual(3);

    const draft = buildIngredientReviewDraft(good, 'xiaohongshu');
    expect(draft.article).toContain('绿灯加分项');
    expect(draft.imagePrompts.map((p) => p.aspectRatio)).toEqual(['3:4', '3:4', '3:4']);
  });

  it('scores headlines across 5 dimensions respecting platform max length and custom audit rules', () => {
    const strong = scoreHeadline('别再乱喂了！3步避坑90%新手猫粮误区', 'xiaohongshu');
    expect(strong.total).toBeGreaterThanOrEqual(80);
    expect(strong.dimensions).toHaveLength(5);

    const risky = scoreHeadline('史上最强猫粮评测', 'wechat', { extraBlocked: ['特效'], allowList: [] });
    const compDim = risky.dimensions.find((d) => d.key === 'compliance');
    expect(compDim?.score).toBeLessThan(20);
  });

  it('deconstructs viral cat posts into structured skeleton and builds original mimic draft', () => {
    const decon = deconstructViralArticle(SAMPLE_VIRAL_POST);
    expect(decon.originalTitle).toContain('喝水误区');
    expect(decon.outline.length).toBeGreaterThanOrEqual(3);
    expect(decon.keywords).toContain('闭尿');
    expect(decon.endingCta).toContain('评论区');

    const mimic = buildMimicDraftFromStructure(decon, '猫咪换季掉毛', 'wechat');
    expect(mimic.article).toContain('猫咪换季掉毛');
    expect(mimic.imagePrompts[0].aspectRatio).toBe('21:9');
  });
});
