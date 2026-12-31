import { describe, expect, it } from 'vitest';
import {
  buildCatPsychologyDraft,
  CAT_BEHAVIOR_PRESETS,
  translateCatBehavior,
} from './catPsychology';
import type { CatProfile } from '../types';

const mockCat: CatProfile = {
  id: 'cat_orange',
  name: '年糕',
  breed: '英短金渐层',
  age: '2岁',
  personality: '傲娇话痨又贪吃',
  visualPrompt: 'a British Shorthair golden shaded cat',
};

describe('catPsychology — 猫语心理室与猫第一人称双视角成稿引擎', () => {
  it('能精准解读预设高频行为并在小猫第一人称独白中注入主角猫咪名字', () => {
    const insight = translateCatBehavior('bathroom_guard', mockCat);
    expect(insight.catName).toBe('年糕');
    expect(insight.catMonologue).toContain('年糕');
    expect(insight.humanMisread.length).toBeGreaterThan(10);
    expect(insight.realPsychology).toContain('放哨');
  });

  it('能智能识别用户自由输入的猫咪行为关键词', () => {
    const insight = translateCatBehavior('每天半夜四点在卧室里疯狂冲刺跑酷', mockCat);
    expect(insight.realPsychology).toContain('捕猎');
    expect(insight.catMonologue).toContain('年糕');
    expect(insight.careTip).toContain('逗猫棒');
  });

  it('buildCatPsychologyDraft 支持生成「小猫第一人称独白稿」且配图提示词自动融入主角外观', () => {
    const insight = translateCatBehavior(CAT_BEHAVIOR_PRESETS[0].id, mockCat);
    const draft = buildCatPsychologyDraft(insight, 'cat_pov', 'wechat', mockCat);

    expect(draft.titles).toHaveLength(3);
    expect(draft.article).toContain('我叫「年糕」');
    expect(draft.article).toContain('两脚兽');
    expect(draft.imagePrompts).toHaveLength(3);
    expect(draft.imagePrompts[0].text).toContain('British Shorthair golden shaded cat');
  });

  it('buildCatPsychologyDraft 支持生成「先吐槽后破防反差稿」并适配小红书短标题上限', () => {
    const insight = translateCatBehavior('box_obsession', mockCat);
    const draft = buildCatPsychologyDraft(insight, 'contrast', 'xiaohongshu', mockCat);

    expect(draft.titles.every((t) => Array.from(t).length <= 20)).toBe(true);
    expect(draft.article).toContain('大型滤镜碎裂现场');
    expect(draft.article).toContain('直到查完行为学真相');
    expect(draft.article).toContain('#');
  });
});
