import { describe, expect, it } from 'vitest';
import { computeParagraphDiff } from './diff';
import { analyzeEmotionValue, injectEmotionBlock } from './emotionScore';
import { generateZeroKeyDraft, parseStructuredAngle } from './zeroKeyEngine';
import { useStudioStore } from '../store/useStudioStore';

describe('emotionScore — 情绪价值与互动诊断引擎', () => {
  it('能识别平淡科普文并准确指出最薄弱的情绪维度', () => {
    const report = analyzeEmotionValue('猫咪饮水每天需要注意清洁，建议使用陶瓷水碗。', '猫咪饮水指南');
    expect(report.totalScore).toBeLessThan(46);
    expect(report.level).toBe('偏平淡待提温');
    expect(report.dimensions).toHaveLength(4);
    expect(report.summary).toContain('当前最薄弱环节');
  });

  it('注入治愈温度、真实槽点与评论钩子后情绪总分显著跃升至高情绪爆款潜质', () => {
    const base = '今天聊聊室内养猫的日常观察，每天记得看一眼猫砂团。\n\n#科学养猫 #新手养猫';
    const before = analyzeEmotionValue(base, '养猫日常');
    const step1 = injectEmotionBlock(base, 'warm', '独居养猫');
    const step2 = injectEmotionBlock(step1, 'roast', '独居养猫');
    const step3 = injectEmotionBlock(step2, 'comment', '独居养猫');
    const after = analyzeEmotionValue(step3, '养猫日常');

    expect(after.totalScore).toBeGreaterThan(before.totalScore + 45);
    expect(after.totalScore).toBeGreaterThanOrEqual(72);
    expect(after.level).toBe('高情绪爆款潜质');
    // 确保保留了文末话题标签在最后
    expect(step3.trim().endsWith('#科学养猫 #新手养猫')).toBe(true);
  });

  it('zeroKeyEngine 能解析一鱼三吃结构化情绪指令，自然融入开篇钩子与文末互动', () => {
    const rawAngle =
      '【真实槽点切入】开篇反差钩子：「凌晨三点精准起跳踩肚子，这群小猫绝对带着剧本来的。」；核心槽点：铲屎官卑微自嘲与生活反差；评论区互动：「你家猫干过最离谱的逆子行为是什么？」';
    const parsed = parseStructuredAngle(rawAngle);
    expect(parsed.isStructured).toBe(true);
    expect(parsed.hook).toContain('凌晨三点精准起跳踩肚子');
    expect(parsed.commentPrompt).toContain('最离谱的逆子行为');

    const draft = generateZeroKeyDraft({
      platform: 'wechat',
      topic: '同时拥有两只高智商猫的弊端',
      tone: 'roast',
      wordCount: 1200,
      angle: rawAngle,
    });
    expect(draft.article).toContain('凌晨三点精准起跳踩肚子');
    expect(draft.article).toContain('你家猫干过最离谱的逆子行为是什么？');
    expect(draft.article).not.toContain('开篇反差钩子：');
  });

  it('useStudioStore 多步润色撤销栈能保留初稿基线 Diff，支持单步撤销与一键全部还原初稿', () => {
    const initialArticle = '第一段原始养猫内容。\n\n第二段原始观察记录。';
    useStudioStore.setState({
      draft: {
        ...useStudioStore.getState().draft,
        article: initialArticle,
      },
      optimizationStack: [],
      previousDraftSnapshot: null,
    });

    useStudioStore.getState().injectEmotionBoost('roast');
    useStudioStore.getState().injectEmotionBoost('warm');

    const afterTwo = useStudioStore.getState();
    expect(afterTwo.optimizationStack).toHaveLength(2);
    expect(afterTwo.previousDraftSnapshot?.article).toBe(initialArticle);

    const changedParagraphs = computeParagraphDiff(
      afterTwo.previousDraftSnapshot!.article,
      afterTwo.draft.article,
    ).filter((d) => d.status !== 'unchanged');
    expect(changedParagraphs).toHaveLength(2);

    // 单步撤销：回到仅注入 roast 的状态
    useStudioStore.getState().undoStepOptimization();
    expect(useStudioStore.getState().optimizationStack).toHaveLength(1);
    expect(useStudioStore.getState().draft.article).toContain('滤镜');
    expect(useStudioStore.getState().draft.article).not.toContain('写到这儿突然有点心软');

    // 再补一次后点击全部撤销：一次性退回初稿
    useStudioStore.getState().injectEmotionBoost('comment');
    expect(useStudioStore.getState().optimizationStack).toHaveLength(2);
    useStudioStore.getState().undoLastOptimization();
    expect(useStudioStore.getState().optimizationStack).toHaveLength(0);
    expect(useStudioStore.getState().previousDraftSnapshot).toBeNull();
    expect(useStudioStore.getState().draft.article).toBe(initialArticle);
  });
});
