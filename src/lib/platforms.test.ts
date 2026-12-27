import { describe, expect, it } from 'vitest';
import { resolveCoverCanvasDimensions } from './coverGenerator';
import { getDefaultPlatformTones, getPlatformSpec, matchClosestAspectRatio, PLATFORMS } from './platforms';
import { generateZeroKeyDraft } from './zeroKeyEngine';
import { useStudioStore } from '../store/useStudioStore';

describe('multi-platform registry & workflows', () => {
  it('defines all 9 required content platforms with valid Gemini aspect ratios', () => {
    expect(PLATFORMS.map((p) => p.id)).toEqual([
      'wechat',
      'zhihu',
      'xiaohongshu',
      'toutiao',
      'weitoutiao',
      'wechat_sticker',
      'xhs_card',
      'douyin_card',
      'douyin_sticker',
    ]);

    expect(getPlatformSpec('wechat').imageSlots.map((s) => s.aspectRatio)).toEqual(['21:9', '4:3', '1:1']);
    expect(getPlatformSpec('zhihu').imageSlots.map((s) => s.aspectRatio)).toEqual(['16:9', '4:3', '16:9']);
    expect(getPlatformSpec('xiaohongshu').imageSlots.map((s) => s.aspectRatio)).toEqual(['3:4', '3:4', '3:4']);
    expect(getPlatformSpec('toutiao').imageSlots.map((s) => s.aspectRatio)).toEqual(['16:9', '3:2', '16:9']);
    expect(getPlatformSpec('weitoutiao').imageSlots.map((s) => s.aspectRatio)).toEqual(['1:1', '4:3', '1:1']);
    expect(getPlatformSpec('wechat_sticker').imageSlots.map((s) => s.aspectRatio)).toEqual(['3:4', '3:4', '1:1']);
    expect(getPlatformSpec('xhs_card').imageSlots.map((s) => s.aspectRatio)).toEqual(['3:4', '3:4', '3:4']);
    expect(getPlatformSpec('douyin_card').imageSlots.map((s) => s.aspectRatio)).toEqual(['9:16', '9:16', '9:16']);
    expect(getPlatformSpec('douyin_sticker').imageSlots.map((s) => s.aspectRatio)).toEqual(['3:4', '1:1', '9:16']);
  });

  it('adapts zero-key generated content structure and image ratios per platform', () => {
    const xhs = generateZeroKeyDraft({
      platform: 'xiaohongshu',
      topic: '猫咪不爱喝水怎么办',
      tone: 'science',
      wordCount: 500,
      angle: '避坑指南',
    });
    expect(Array.from(xhs.titles[0]).length).toBeLessThanOrEqual(20);
    expect(xhs.article).toContain('#科学养猫');
    expect(xhs.imagePrompts.map((p) => p.aspectRatio)).toEqual(['3:4', '3:4', '3:4']);

    const dyCard = generateZeroKeyDraft({
      platform: 'douyin_card',
      topic: '猫咪不爱喝水怎么办',
      tone: 'science',
      wordCount: 250,
      angle: '避坑指南',
    });
    expect(dyCard.article).toContain('卡片 01');
    expect(dyCard.imagePrompts.map((p) => p.aspectRatio)).toEqual(['9:16', '9:16', '9:16']);

    const zhihu = generateZeroKeyDraft({
      platform: 'zhihu',
      topic: '猫咪不爱喝水怎么办',
      tone: 'science',
      wordCount: 1800,
      angle: '兽医视角实测',
    });
    expect(zhihu.article).toContain('先说结论');
    expect(zhihu.imagePrompts[0].aspectRatio).toBe('16:9');
  });

  it('switches platform workflow in store and adapts word count, image ratios, and sticker background', () => {
    useStudioStore.getState().setPlatform('douyin_sticker');
    const state = useStudioStore.getState();
    expect(state.platform).toBe('douyin_sticker');
    expect(state.wordCount).toBe(200);
    expect(state.draft.imagePrompts.map((p) => p.aspectRatio)).toEqual(['3:4', '1:1', '9:16']);
    expect(state.geminiImageOpts.background).toBe('TRANSPARENT');

    useStudioStore.getState().setPlatform('wechat');
    expect(useStudioStore.getState().wordCount).toBe(1500);
    expect(useStudioStore.getState().geminiImageOpts.background).toBe('AUTO');
  });

  it('resolves portrait and landscape canvas dimensions accurately for cover/card rendering', () => {
    expect(resolveCoverCanvasDimensions('21:9')).toEqual({ width: 900, height: 383, portrait: false });
    expect(resolveCoverCanvasDimensions('3:4')).toEqual({ width: 720, height: 960, portrait: true });
    expect(resolveCoverCanvasDimensions('9:16')).toEqual({ width: 540, height: 960, portrait: true });
    expect(resolveCoverCanvasDimensions('3:4', 1080, 1440)).toEqual({ width: 1080, height: 1440, portrait: true });
  });

  it('matches custom pixel dimensions to closest Gemini ratio and supports manual override + reset', () => {
    expect(matchClosestAspectRatio(900, 383)).toBe('21:9');
    expect(matchClosestAspectRatio(1080, 1440)).toBe('3:4');
    expect(matchClosestAspectRatio(1080, 1920)).toBe('9:16');
    expect(matchClosestAspectRatio(1200, 1200)).toBe('1:1');

    useStudioStore.getState().setPlatform('wechat');
    expect(useStudioStore.getState().draft.imagePrompts[0].width).toBe(900);
    expect(useStudioStore.getState().draft.imagePrompts[0].height).toBe(383);
    expect(useStudioStore.getState().draft.imagePrompts[0].isCustomSize).toBe(false);

    useStudioStore.getState().updateImageSizeSpec(0, { aspectRatio: '3:4', width: 1080, height: 1440, isCustomSize: true });
    expect(useStudioStore.getState().draft.imagePrompts[0].width).toBe(1080);
    expect(useStudioStore.getState().draft.imagePrompts[0].height).toBe(1440);
    expect(useStudioStore.getState().draft.imagePrompts[0].isCustomSize).toBe(true);

    useStudioStore.getState().resetImageSizeSpecs(0);
    expect(useStudioStore.getState().draft.imagePrompts[0].width).toBe(900);
    expect(useStudioStore.getState().draft.imagePrompts[0].height).toBe(383);
    expect(useStudioStore.getState().draft.imagePrompts[0].isCustomSize).toBe(false);
  });

  it('aligns default content tones with platform positioning and supports manual add/delete/reset', () => {
    expect(getDefaultPlatformTones('zhihu').map((t) => t.label)).toEqual(['专业科普', '实测评测', '理性观点']);
    expect(getDefaultPlatformTones('xiaohongshu').map((t) => t.label)).toContain('好物种草');
    expect(getDefaultPlatformTones('douyin_card')[0].label).toBe('反差反转');

    useStudioStore.getState().setPlatform('xiaohongshu');
    const initialCount = useStudioStore.getState().platformTones.xiaohongshu.length;

    useStudioStore.getState().addPlatformTone('兽医辟谣', 'science');
    const afterAdd = useStudioStore.getState().platformTones.xiaohongshu;
    expect(afterAdd).toHaveLength(initialCount + 1);
    const added = afterAdd.find((t) => t.label === '兽医辟谣');
    expect(added).toBeDefined();
    expect(useStudioStore.getState().activeToneOptionId).toBe(added?.id);

    useStudioStore.getState().deletePlatformTone(added!.id);
    expect(useStudioStore.getState().platformTones.xiaohongshu).toHaveLength(initialCount);

    useStudioStore.getState().resetPlatformTones();
    expect(useStudioStore.getState().platformTones.xiaohongshu[0].label).toBe('干货攻略');
  });
});
