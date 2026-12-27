import { describe, expect, it } from 'vitest';
import { applyCatVisualToPrompt, buildMasterPrompt } from './prompt';
import { useStudioStore } from '../store/useStudioStore';

describe('cat persona profiles & prompt injection', () => {
  it('injects selected cat profile details into buildMasterPrompt', () => {
    const prompt = buildMasterPrompt({
      platform: 'xiaohongshu',
      topic: '猫咪换粮软便',
      tone: 'science',
      wordCount: 800,
      angle: '避坑指南',
      catProfile: {
        id: 'cat_test',
        name: '团子',
        breed: '海双布偶',
        age: '2岁',
        personality: '玻璃胃、粘人',
        visualPrompt: 'fluffy seal bicolor ragdoll cat with blue eyes',
      },
    });
    expect(prompt).toContain('【出镜主角猫咪】：团子（海双布偶，2岁，性格：玻璃胃、粘人');
    expect(prompt).toContain('fluffy seal bicolor ragdoll cat with blue eyes');
  });

  it('replaces generic cat breed phrases cleanly without conflicting breeds', () => {
    const out = applyCatVisualToPrompt(
      'Cinematic warm photography of a ginger cat resting on a knitted blanket',
      'fluffy seal bicolor ragdoll cat with blue eyes',
    );
    expect(out).toContain('fluffy seal bicolor ragdoll cat with blue eyes');
    expect(out).not.toContain('ginger cat');

    const flatLay = applyCatVisualToPrompt(
      'Minimalist flat-lay illustration showing ceramic bowl and catnip leaf',
      'sleek black shorthair cat',
    );
    expect(flatLay).toContain('featuring sleek black shorthair cat');
  });

  it('adds, selects, injects visual prompt & cat name on draft generation, exports in snapshot, and deletes', async () => {
    const store = useStudioStore.getState();
    store.addCatProfile({
      name: '布丁',
      breed: '金渐层',
      age: '1岁',
      personality: '干饭王、好奇心强',
      visualPrompt: 'golden shaded british shorthair cat with green eyes',
    });

    const afterAdd = useStudioStore.getState();
    const created = afterAdd.catProfiles.find((c) => c.name === '布丁');
    expect(created).toBeDefined();
    expect(afterAdd.activeCatId).toBe(created?.id);

    // 备份快照包含主角猫咪档案
    const snap = afterAdd.getWorkspaceSnapshot();
    expect(snap.catProfiles?.some((c) => c.name === '布丁')).toBe(true);
    expect(snap.activeCatId).toBe(created?.id);

    // 零密钥生成时自动把主角猫咪名字带入摘要，且精准替换配图提示词中的泛指猫咪
    afterAdd.saveApiConfig({ ...afterAdd.api, enabled: false, key: '' });
    await useStudioStore.getState().generateDraft();
    const nextDraft = useStudioStore.getState().draft;
    expect(nextDraft.summary).toContain('布丁');
    expect(nextDraft.imagePrompts.length).toBeGreaterThan(0);
    expect(nextDraft.imagePrompts[0].text).toContain('golden shaded british shorthair cat with green eyes');
    expect(nextDraft.imagePrompts[0].text).not.toContain('British Shorthair cat sitting');

    // 清理测试猫咪档案
    useStudioStore.getState().deleteCatProfile(created!.id);
    expect(useStudioStore.getState().catProfiles.some((c) => c.id === created!.id)).toBe(false);
    expect(useStudioStore.getState().activeCatId).toBeNull();
  });
});
