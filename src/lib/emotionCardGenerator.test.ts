import { describe, expect, it } from 'vitest';
import { extractEmotionStoryDeck } from './emotionCardGenerator';
import type { CatProfile } from '../types';

const mockCat: CatProfile = {
  id: 'c_orange',
  name: '橘座',
  breed: '橘猫',
  age: '3岁',
  personality: '贪吃粘人',
  visualPrompt: 'a fluffy ginger tabby cat',
};

describe('emotionCardGenerator — 情绪故事与人猫双气泡套卡提炼引擎', () => {
  it('能从猫宠正文中精准提炼「情绪反差封面 + 人猫内心OS双气泡 + 治愈金句签」三连套卡', () => {
    const article = [
      '以前总吐槽我家逆子每天凌晨三点准时在客厅百米跑酷，差点让我神经衰弱。',
      '> “白天家里静悄悄的连个说话的人都没有，本喵只是想等你回来陪我玩一会儿！”',
      '直到后来我才明白，它短短十几年的世界里只有这几十平米的房间和回家推门的你。',
      '**今日互动**：你家毛孩子干过最让你又气又心软的事是什么？',
      '#养猫日常 #治愈系猫咪',
    ].join('\n\n');

    const cards = extractEmotionStoryDeck({
      title: '笑完突然心软：凌晨三点跑酷的真实心理',
      summary: '拆解猫咪夜跑背后的孤独与依恋。',
      article,
      catProfile: mockCat,
      count: 3,
    });

    expect(cards).toHaveLength(3);
    expect(cards[0].kind).toBe('cover_hook');
    expect(cards[0].badge).toContain('橘座 · 3岁橘猫');

    expect(cards[1].kind).toBe('dialogue_os');
    expect(cards[1].humanBubble).toContain('凌晨三点');
    expect(cards[1].catBubble).toContain('本喵');

    expect(cards[2].kind).toBe('healing_quote');
    expect(cards[2].quoteText).toContain('又气又心软');
    expect(cards[2].footerNote).toContain('橘座');
  });

  it('在无引用块与无猫咪档案的短文案下也能稳健生成完整套卡', () => {
    const cards = extractEmotionStoryDeck({
      title: '独居养猫一周年记录',
      summary: '回家推开门的那一刻最治愈。',
      article: '每天下班推开门都能看到它蹲在玄关等我。',
      catProfile: null,
      count: 3,
    });

    expect(cards).toHaveLength(3);
    expect(cards[1].humanBubble).toBeTruthy();
    expect(cards[1].catBubble).toBeTruthy();
    expect(cards[2].footerNote).toContain('认真爱猫');
  });
});
