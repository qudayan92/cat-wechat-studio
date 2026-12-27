import { describe, expect, it } from 'vitest';
import { detectAiFlavor, humanizeArticleLocally } from './deai';
import { useStudioStore } from '../store/useStudioStore';

const roboticSample = `其实，很多铲屎官在养猫时都会遇到喝水难题。不仅如此，猫咪的生理机制与人类不同。

## 一、核心原因分析

记住一个核心原则：猫咪异常行为往往是求救信号。此外，环境变化也会导致应激。

- **环境应激**：猫砂盆变动会影响代谢。
- **饮食单一**：长期干粮会导致水分不足。
- **护理粗暴**：照搬人类习惯往往适得其反。

## 二、总结建议

综上所述，值得注意的是，养猫是一场双向奔赴。`;

describe('anti-AI detection analyzer & local humanizer', () => {
  it('flags high AI risk on cliche-heavy symmetric Markdown articles and lowers risk after humanizing', () => {
    const before = detectAiFlavor(roboticSample);
    expect(before.riskScore).toBeGreaterThanOrEqual(62);
    expect(before.level).toBe('高 AI 风险');
    expect(before.clicheHits).toContain('综上所述');
    expect(before.roboticBullets).toBe(3);

    const { result, changesCount } = humanizeArticleLocally(
      roboticSample,
      '> 出镜主角：橘座｜3岁绝育公猫｜6.2kg',
    );
    expect(changesCount).toBeGreaterThan(0);
    expect(result).not.toContain('综上所述');
    expect(result).not.toContain('不仅如此');
    expect(result).toContain('橘座');

    const after = detectAiFlavor(result);
    expect(after.riskScore).toBeLessThan(before.riskScore);
    expect(after.roboticBullets).toBe(0);
  });

  it('supports one-click deaiArticle in store with full undo recovery', async () => {
    useStudioStore.getState().updateArticle(roboticSample);
    const beforeScore = detectAiFlavor(useStudioStore.getState().draft.article).riskScore;

    await useStudioStore.getState().deaiArticle();
    const afterArticle = useStudioStore.getState().draft.article;
    expect(detectAiFlavor(afterArticle).riskScore).toBeLessThan(beforeScore);

    useStudioStore.getState().undoLastOptimization();
    expect(useStudioStore.getState().draft.article).toBe(roboticSample);
  });
});
