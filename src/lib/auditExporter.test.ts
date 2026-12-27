import { describe, expect, it } from 'vitest';
import { WECHAT_THEMES } from '../constants';
import type { Draft } from '../types';
import { auditArticle } from './audit';
import { buildMarkdownExport, buildStandaloneHtmlExport } from './exporter';

describe('auditArticle', () => {
  it('passes clean article with short paragraphs and compliant wording', () => {
    const res = auditArticle('猫咪不爱喝水？3个实用骗水方法', '## 一、原因\n\n猫咪天生对流动水更敏感，可以尝试陶瓷饮水机。');
    expect(res.sensitiveHits).toEqual([]);
    expect(res.longParagraphs).toBe(0);
    expect(res.titleTooLong).toBe(false);
  });

  it('detects ad-law superlatives, long paragraphs, and overly long titles', () => {
    const longPara = '这是一段非常非常长的测试内容。'.repeat(20);
    const longTitle = '这是一个超过三十二个字符的公众号标题用来测试是否会触发微信列表截断预警提示';
    const res = auditArticle(longTitle, `这款猫粮是史上最强、100%根治软便的神奇配方。\n\n${longPara}`);
    expect(res.sensitiveHits).toContain('史上最强');
    expect(res.sensitiveHits).toContain('100%根治');
    expect(res.longParagraphs).toBe(1);
    expect(res.titleTooLong).toBe(true);
  });

  it('respects custom extraBlocked terms and allowList overrides', () => {
    const res = auditArticle(
      '国家级科普测试',
      '这款猫粮号称特效药，千万别轻信。',
      32,
      { extraBlocked: ['特效药'], allowList: ['国家级'] },
    );
    expect(res.sensitiveHits).toContain('特效药');
    expect(res.sensitiveHits).not.toContain('国家级');
  });
});

describe('exporter', () => {
  const draft: Draft = {
    id: 'd1',
    createdAt: Date.now(),
    topic: '猫咪喝水',
    tone: 'science',
    source: '零密钥即时引擎',
    selectedTitleIdx: 0,
    titles: ['科学骗水指南', '备选标题二'],
    summary: '一篇实用喝水攻略',
    article: '## 一、重点\n\n多喝水对肾脏好。',
    imagePrompts: [{ label: '封面横图', text: 'A cute cat drinking water' }],
  };

  it('builds complete Markdown export with frontmatter and prompts', () => {
    const md = buildMarkdownExport(draft, '橘座科学养猫局');
    expect(md).toContain('title: "科学骗水指南"');
    expect(md).toContain('account: "橘座科学养猫局"');
    expect(md).toContain('多喝水对肾脏好。');
    expect(md).toContain('A cute cat drinking water');
  });

  it('builds standalone HTML document with custom footer CTA', () => {
    const html = buildStandaloneHtmlExport({
      draft,
      account: '深夜猫咖治愈馆',
      footerCta: '记录城市里每一份毛茸茸的温柔',
      theme: WECHAT_THEMES.warm,
    });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('科学骗水指南');
    expect(html).toContain('深夜猫咖治愈馆');
    expect(html).toContain('记录城市里每一份毛茸茸的温柔');
  });
});
