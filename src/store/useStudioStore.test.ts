import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_API } from '../constants';
import { useStudioStore } from './useStudioStore';

describe('useStudioStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useStudioStore.setState({
      api: { ...DEFAULT_API },
      history: [],
      textError: null,
      imageErrors: {},
      imageLoading: {},
    });
  });

  it('defaults to zero-key mode with no hardcoded API key', () => {
    const { api } = useStudioStore.getState();
    expect(api.enabled).toBe(false);
    expect(api.key).toBe('');
  });

  it('generates a draft in zero-key mode and saves it to history', async () => {
    const store = useStudioStore.getState();
    store.setTone('roast');
    store.setTopic('猫咪把水杯推下桌');
    store.setWordCount(1800);
    await store.generateDraft();

    const next = useStudioStore.getState();
    expect(next.draft.tone).toBe('roast');
    expect(next.draft.topic).toBe('猫咪把水杯推下桌');
    expect(next.draft.titles).toHaveLength(3);
    expect(next.history).toHaveLength(1);
    expect(next.history[0].id).toBe(next.draft.id);
  });

  it('inserts generated image into article without duplicating', () => {
    const store = useStudioStore.getState();
    const prompts = store.draft.imagePrompts.map((p, i) =>
      i === 0 ? { ...p, imageUrl: 'https://example.com/cover.png' } : p,
    );
    useStudioStore.setState({ draft: { ...store.draft, imagePrompts: prompts } });

    useStudioStore.getState().insertImageToArticle(0);
    const afterFirst = useStudioStore.getState().draft.article;
    expect(afterFirst).toContain('cat-img://0');

    useStudioStore.getState().insertImageToArticle(0);
    const afterSecond = useStudioStore.getState().draft.article;
    expect(afterSecond).toBe(afterFirst);
  });

  it('toggles, adds, deletes, and resets checklist items', () => {
    const initialLen = useStudioStore.getState().checklist.length;
    useStudioStore.getState().addChecklistItem('测试自定义检查项');
    const added = useStudioStore.getState().checklist[initialLen];
    expect(added.text).toBe('测试自定义检查项');

    useStudioStore.getState().toggleChecklistItem(added.id);
    expect(useStudioStore.getState().checklist[initialLen].done).toBe(true);

    useStudioStore.getState().resetChecklist();
    expect(useStudioStore.getState().checklist.every((c) => !c.done)).toBe(true);

    useStudioStore.getState().deleteChecklistItem(added.id);
    expect(useStudioStore.getState().checklist).toHaveLength(initialLen);
  });

  it('switches, adds, and deletes account profiles while keeping at least one', () => {
    useStudioStore.getState().addProfile('测试喵星日报', 'warm', '测试引导语');
    const afterAdd = useStudioStore.getState();
    expect(afterAdd.accountName).toBe('测试喵星日报');
    expect(afterAdd.theme).toBe('warm');
    expect(afterAdd.footerCta).toBe('测试引导语');

    const addedId = afterAdd.activeProfileId;
    useStudioStore.getState().deleteProfile(addedId);
    expect(useStudioStore.getState().profiles.some((p) => p.id === addedId)).toBe(false);
  });

  it('saves and removes topics in the personal topic library', () => {
    useStudioStore.setState({ savedTopics: [] });
    useStudioStore.getState().setTopic('幼猫驱虫时间表');
    useStudioStore.getState().toggleSaveCurrentTopic();
    expect(useStudioStore.getState().savedTopics).toHaveLength(1);
    expect(useStudioStore.getState().savedTopics[0].text).toBe('幼猫驱虫时间表');

    // Toggle again removes it
    useStudioStore.getState().toggleSaveCurrentTopic();
    expect(useStudioStore.getState().savedTopics).toHaveLength(0);
  });

  it('supports title refresh, auto-desensitize, local polish, and undo', async () => {
    useStudioStore.getState().updateTitle(0, '史上最强养猫攻略');
    useStudioStore.getState().updateArticle('这是100%根治软便的办法。');

    useStudioStore.getState().autoDesensitize();
    expect(useStudioStore.getState().draft.titles[0]).not.toContain('史上最强');
    expect(useStudioStore.getState().draft.article).not.toContain('100%根治');
    expect(useStudioStore.getState().previousDraftSnapshot).not.toBeNull();

    useStudioStore.getState().undoLastOptimization();
    expect(useStudioStore.getState().draft.titles[0]).toBe('史上最强养猫攻略');
    expect(useStudioStore.getState().previousDraftSnapshot).toBeNull();

    await useStudioStore.getState().regenerateTitles();
    expect(useStudioStore.getState().draft.titles).toHaveLength(3);
    expect(useStudioStore.getState().draft.titles[0]).not.toBe('史上最强养猫攻略');

    await useStudioStore.getState().polishArticle('casual');
    expect(useStudioStore.getState().previousDraftSnapshot).not.toBeNull();
  });

  it('uploads a local image, inserts it into article, and cleans token on removal', () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
    useStudioStore.getState().setLocalImageForPrompt(0, dataUrl);
    expect(useStudioStore.getState().draft.imagePrompts[0].imageUrl).toBe(dataUrl);

    useStudioStore.getState().insertImageToArticle(0);
    expect(useStudioStore.getState().draft.article).toContain('cat-img://0');

    useStudioStore.getState().removeImageForPrompt(0);
    expect(useStudioStore.getState().draft.imagePrompts[0].imageUrl).toBeUndefined();
    expect(useStudioStore.getState().draft.article).not.toContain('cat-img://0');
  });

  it('persists useProxy when saving API config and resets it cleanly', () => {
    useStudioStore.getState().saveApiConfig({
      enabled: true,
      endpoint: 'https://api.deepseek.com/v1',
      key: 'sk-demo',
      model: 'deepseek-chat',
      imageModel: '',
      useProxy: true,
    });
    expect(useStudioStore.getState().api.useProxy).toBe(true);

    useStudioStore.getState().resetApiConfig();
    expect(useStudioStore.getState().api.useProxy).toBe(false);
  });

  it('exports and restores workspace snapshots without losing state', () => {
    useStudioStore.getState().updateTitle(0, '快照测试标题');
    const snap = useStudioStore.getState().getWorkspaceSnapshot();
    expect(snap.draft.titles[0]).toBe('快照测试标题');

    useStudioStore.getState().updateTitle(0, '临时修改标题');
    expect(useStudioStore.getState().draft.titles[0]).toBe('临时修改标题');

    useStudioStore.getState().applyWorkspaceSnapshot(snap, '测试快照');
    expect(useStudioStore.getState().draft.titles[0]).toBe('快照测试标题');
  });

  it('updates image prompt text cleanly in place', () => {
    useStudioStore.getState().updateImagePrompt(0, '一只橘猫趴在窗台晒太阳，胶片质感');
    expect(useStudioStore.getState().draft.imagePrompts[0].text).toBe('一只橘猫趴在窗台晒太阳，胶片质感');
  });

  it('routes legacy setApiModalOpen(true) to the unified settings tab', () => {
    useStudioStore.getState().setActiveSubTab('compose');
    useStudioStore.getState().setApiModalOpen(true);
    expect(useStudioStore.getState().activeSubTab).toBe('settings');
    expect(useStudioStore.getState().apiModalOpen).toBe(false);
  });

  it('restores target platform and default wordCount when loading a history draft', async () => {
    useStudioStore.getState().setPlatform('zhihu');
    await useStudioStore.getState().generateDraft();
    const zhihuId = useStudioStore.getState().draft.id;

    useStudioStore.getState().setPlatform('douyin_card');
    expect(useStudioStore.getState().platform).toBe('douyin_card');

    useStudioStore.getState().loadFromHistory(zhihuId);
    expect(useStudioStore.getState().platform).toBe('zhihu');
    expect(useStudioStore.getState().wordCount).toBe(1800);
  });

  it('adds, inserts with undo support, and deletes reusable cat snippets', () => {
    const beforeCount = useStudioStore.getState().snippets.length;
    useStudioStore.getState().addSnippet('自定义测试金句', 'quote', '> 猫咪是家里最温柔的小太阳。');
    expect(useStudioStore.getState().snippets).toHaveLength(beforeCount + 1);

    const added = useStudioStore.getState().snippets[0];
    useStudioStore.getState().insertSnippetToArticle(added.id);
    expect(useStudioStore.getState().draft.article).toContain('猫咪是家里最温柔的小太阳。');

    useStudioStore.getState().undoLastOptimization();
    expect(useStudioStore.getState().draft.article).not.toContain('猫咪是家里最温柔的小太阳。');

    useStudioStore.getState().deleteSnippet(added.id);
    expect(useStudioStore.getState().snippets).toHaveLength(beforeCount);
  });

  it('applies image overlay losslessly and restores original base image', () => {
    const baseImg = 'data:image/png;base64,BASE';
    const overlay1 = 'data:image/png;base64,OVERLAY1';
    const overlay2 = 'data:image/png;base64,OVERLAY2';

    useStudioStore.getState().setLocalImageForPrompt(0, baseImg);
    useStudioStore.getState().applyImageOverlay(0, overlay1);
    expect(useStudioStore.getState().draft.imagePrompts[0].imageUrl).toBe(overlay1);
    expect(useStudioStore.getState().draft.imagePrompts[0].originalImageUrl).toBe(baseImg);

    // Second overlay must keep original baseImg intact
    useStudioStore.getState().applyImageOverlay(0, overlay2);
    expect(useStudioStore.getState().draft.imagePrompts[0].imageUrl).toBe(overlay2);
    expect(useStudioStore.getState().draft.imagePrompts[0].originalImageUrl).toBe(baseImg);

    useStudioStore.getState().restoreOriginalImage(0);
    expect(useStudioStore.getState().draft.imagePrompts[0].imageUrl).toBe(baseImg);
    expect(useStudioStore.getState().draft.imagePrompts[0].originalImageUrl).toBeUndefined();
  });
});
