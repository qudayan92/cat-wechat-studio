import { describe, expect, it } from 'vitest';
import {
  buildAiWorkshopPrompt,
  buildDouyinCardHtml,
  buildDouyinCliInstallPrompt,
  buildDouyinCliSyncPrompt,
  createDefaultDouyinCard,
  DOUYIN_CLI_GUIDE_URL,
  DOUYIN_PLAYTYPES,
  validateDouyinCard,
} from './douyinCard';

describe('douyin interest card engine', () => {
  it('generates valid dual-structure specs for all 6 official playtypes', () => {
    for (const meta of DOUYIN_PLAYTYPES) {
      const card = createDefaultDouyinCard(meta.id, '猫咪换粮软便怎么排查');
      const check = validateDouyinCard(card);
      expect(check.passed).toBe(true);
      expect(card.cardFace.options.length).toBeGreaterThanOrEqual(2);
      expect(card.cardFace.hookTitle).not.toBe(card.landingPage.heading);
    }
  });

  it('flags duplicate cardFace hookTitle and landingPage heading', () => {
    const card = createDefaultDouyinCard('quiz');
    const broken = {
      ...card,
      landingPage: { ...card.landingPage, heading: card.cardFace.hookTitle },
    };
    const check = validateDouyinCard(broken);
    expect(check.passed).toBe(false);
    expect(check.checks.find((c) => c.id === 'dedup')?.ok).toBe(false);
  });

  it('builds AI Workshop prompt and standalone interactive H5 HTML', () => {
    const card = createDefaultDouyinCard('vote');
    const prompt = buildAiWorkshopPrompt(card, '橘座科学养猫局');
    expect(prompt).toContain('【卡面设计');
    expect(prompt).toContain('【落地页设计');
    expect(prompt).toContain('投票型');
    expect(prompt).toContain('橘座科学养猫局');

    const html = buildDouyinCardHtml(card, '橘座科学养猫局');
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('function renderFace()');
    expect(html).toContain('function renderLanding()');
    expect(html).toContain(card.cardFace.hookTitle);
  });

  it('builds official Douyin CLI install and H5 sync prompts', () => {
    const install = buildDouyinCliInstallPrompt();
    expect(install).toContain(DOUYIN_CLI_GUIDE_URL);

    const card = createDefaultDouyinCard('calculator');
    const sync = buildDouyinCliSyncPrompt(card, '深夜猫咖治愈馆');
    expect(sync).toContain('兴趣卡H5.html');
    expect(sync).toContain('深夜猫咖治愈馆');
    expect(sync).toContain('HTTPS');
  });
});
