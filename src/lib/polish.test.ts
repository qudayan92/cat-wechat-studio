import { describe, expect, it } from 'vitest';
import { desensitizeText, generateAltTitles, polishArticleLocally, splitLongParagraphs } from './polish';

describe('polish utilities', () => {
  it('desensitizes prohibited ad-law superlatives', () => {
    const { result, replacedCount } = desensitizeText('这是史上最强、100%根治猫藓的全网第一方案。');
    expect(replacedCount).toBe(3);
    expect(result).not.toContain('史上最强');
    expect(result).not.toContain('100%根治');
    expect(result).not.toContain('全网第一');
  });

  it('splits long paragraphs on sentence boundaries while keeping headings and lists intact', () => {
    const longPara =
      '猫咪其实是非常敏感的小动物，它们对环境的细微变化都会产生应激反应。如果家里突然来了陌生人或者更换了猫砂盆的位置，猫咪可能会连续几天躲在床底下不出来。很多新手铲屎官会在这个时候强行把猫抱出来安抚，其实这种做法反而会加重它的恐惧感。正确的做法是保持安静，把水和食物放在它附近。';
    const md = `## 一、应激反应\n\n${longPara}\n\n- 保持安静`;
    const { result, splitCount } = splitLongParagraphs(md, 90);
    expect(splitCount).toBe(1);
    expect(result).toContain('## 一、应激反应');
    expect(result).toContain('- 保持安静');
    expect(result.split('\n\n').length).toBeGreaterThan(3);
  });

  it('rotates alternative titles across seeds and tones', () => {
    const a = generateAltTitles('猫咪喝水', 'science', 0);
    const b = generateAltTitles('猫咪喝水', 'science', 1);
    expect(a).toHaveLength(3);
    expect(b).toHaveLength(3);
    expect(a[0]).not.toBe(b[0]);
  });

  it('polishes article locally without duplicating opener', () => {
    const once = polishArticleLocally('猫咪每天要多喝水。', 'warm');
    const twice = polishArticleLocally(once, 'warm');
    expect(once).toContain('猫咪每天要多喝水。');
    expect(twice).toBe(once);
  });
});
