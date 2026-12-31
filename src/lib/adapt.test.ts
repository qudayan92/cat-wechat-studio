import { describe, expect, it } from 'vitest';
import { adaptDraftLocally } from './adapt';
import { useStudioStore } from '../store/useStudioStore';
import type { Draft } from '../types';

const flagshipWechatDraft: Draft = {
  id: 'wechat_1',
  createdAt: 1700000000000,
  topic: '猫咪换季软便怎么处理',
  tone: 'science',
  platform: 'wechat',
  source: '零密钥即时引擎',
  selectedTitleIdx: 0,
  titles: ['换季猫咪软便别慌！兽医总结了这3个居家排查步骤'],
  summary: '从饮食过渡、温差应激和益生菌选择三个维度，帮你稳住猫咪肠胃。',
  article:
    '## 一、先排查温差与换粮节奏\n\n- 换粮务必预留 7 天渐进过渡期\n- 夜间注意腹部保暖避免着凉\n\n> 记住：连续超过 48 小时水样腹泻请立即就医。',
  imagePrompts: [
    { label: '封面横图 (21:9)', text: 'Warm sunlit cat photo', aspectRatio: '21:9', width: 900, height: 383 },
  ],
};

describe('multi-platform one-click draft adaptation & batch insert', () => {
  it('adapts a WeChat article into Xiaohongshu & Douyin Interest Card preserving real key points', () => {
    const xhs = adaptDraftLocally(flagshipWechatDraft, 'xiaohongshu');
    expect(Array.from(xhs.titles[0]).length).toBeLessThanOrEqual(20);
    expect(xhs.article).toContain('换粮务必预留 7 天渐进过渡期');
    expect(xhs.article).toContain('#科学养猫');
    expect(xhs.imagePrompts.map((p) => p.aspectRatio)).toEqual(['3:4', '3:4', '3:4']);

    const dy = adaptDraftLocally(flagshipWechatDraft, 'douyin_card');
    expect(dy.article).toContain('卡片 01');
    expect(dy.article).toContain('连续超过 48 小时水样腹泻请立即就医');
    expect(dy.imagePrompts.map((p) => p.aspectRatio)).toEqual(['9:16', '9:16', '9:16']);
  });

  it('preserves original draft in history when adapting via store and supports batch image insert', async () => {
    useStudioStore.getState().setPlatform('wechat');
    const prevId = useStudioStore.getState().draft.id;

    await useStudioStore.getState().adaptCurrentDraftToPlatform('xhs_card');
    const after = useStudioStore.getState();
    expect(after.platform).toBe('xhs_card');
    expect(after.history.some((h) => h.id === prevId)).toBe(true);
    expect(after.draft.imagePrompts.map((p) => `${p.width}x${p.height}`)).toEqual([
      '1080x1440',
      '1080x1440',
      '1080x1440',
    ]);

    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
    useStudioStore.getState().setLocalImageForPrompt(0, tinyPng);
    useStudioStore.getState().setLocalImageForPrompt(1, tinyPng);
    useStudioStore.getState().insertAllImagesToArticle();
    expect(useStudioStore.getState().draft.article).toContain('cat-img://0');
    expect(useStudioStore.getState().draft.article).toContain('cat-img://1');
  });

  it('batch-adapts current draft into multiple platforms into history without overwriting active draft', () => {
    useStudioStore.getState().setPlatform('wechat');
    const masterId = useStudioStore.getState().draft.id;
    const count = useStudioStore.getState().batchAdaptDraftToPlatforms(['xiaohongshu', 'zhihu', 'weitoutiao']);
    expect(count).toBe(3);

    const state = useStudioStore.getState();
    expect(state.draft.id).toBe(masterId);
    expect(state.historyDrawerOpen).toBe(true);
    expect(state.history.some((h) => h.platform === 'xiaohongshu')).toBe(true);
    expect(state.history.some((h) => h.platform === 'zhihu')).toBe(true);
    expect(state.history.some((h) => h.platform === 'weitoutiao')).toBe(true);
  });
});
