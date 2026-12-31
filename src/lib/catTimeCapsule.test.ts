import { describe, expect, it } from 'vitest';
import {
  buildCatTimeCapsuleDraft,
  computeCatHumanAgeEquivalent,
} from './catTimeCapsule';
import { buildPublishBundleZipBytes } from './exporter';
import { parseArticleBlocks } from './longImageExporter';
import { WECHAT_THEMES } from '../constants';
import { useStudioStore } from '../store/useStudioStore';
import type { CatProfile, Draft } from '../types';

const mockCat: CatProfile = {
  id: 'cat_capsule',
  name: '雪球',
  breed: '布偶猫',
  age: '3岁',
  personality: '粘人爱打呼噜',
  visualPrompt: 'a blue-eyed ragdoll cat',
};

describe('catTimeCapsule + 长图表格解析 + 全量工作区快照闭环测试', () => {
  it('computeCatHumanAgeEquivalent 能按国际猫龄标准准确换算人类年龄与心理阶段', () => {
    expect(computeCatHumanAgeEquivalent(1)).toMatchObject({
      humanYears: 15,
      lifeStageLabel: '懵懂奶呼少年',
    });
    expect(computeCatHumanAgeEquivalent(3)).toMatchObject({
      humanYears: 28,
      lifeStageLabel: '元气黄金青年',
    });
    expect(computeCatHumanAgeEquivalent(8)).toMatchObject({
      humanYears: 48,
      lifeStageLabel: '温柔沉稳中年',
    });
    expect(computeCatHumanAgeEquivalent(13)).toMatchObject({
      humanYears: 68,
      lifeStageLabel: '值得偏爱长辈',
    });
  });

  it('buildCatTimeCapsuleDraft 生成含人类折算年龄、家书与小猫傲娇回信的完整纪念日稿件', () => {
    const draft = buildCatTimeCapsuleDraft({
      milestone: 'adopt_anniversary',
      catYears: 3,
      memoryDetail: '第一晚躲沙发底，现在天天翻肚皮睡枕头边',
      wishNote: '每天好好吃饭慢点变老',
      platform: 'wechat',
      catProfile: mockCat,
    });

    expect(draft.titles[0]).toContain('28岁');
    expect(draft.article).toContain('写给「雪球」的一封短家书');
    expect(draft.article).toContain('假如「雪球」会写回信');
    expect(draft.imagePrompts[0].text).toContain('blue-eyed ragdoll cat');
  });

  it('parseArticleBlocks 将 Markdown 管道表格识别为独立 table 语义块，且 ZIP 发布包收录分镜台本 CSV', () => {
    const tableMd = [
      '| 支出项目 | 年度金额 |',
      '| :--- | :---: |',
      '| 主粮 | 3360 元 |',
      '| **战损费** | **450 元** |',
    ].join('\n');
    const md = ['## 一、年度账单表', tableMd, '正文结论段落。'].join('\n\n');

    const blocks = parseArticleBlocks(md);
    const tableBlock = blocks.find((b) => b.type === 'table');
    expect(tableBlock).toBeDefined();
    expect(tableBlock?.rows).toEqual([
      ['支出项目', '年度金额'],
      ['主粮', '3360 元'],
      ['战损费', '450 元'],
    ]);

    const sampleDraft: Draft = {
      id: 'd_zip',
      createdAt: 1700000000000,
      topic: '雪球到家三周年',
      tone: 'story',
      source: '时光胶囊',
      selectedTitleIdx: 0,
      titles: ['写给雪球的到家纪念日'],
      summary: '三周年时光胶囊',
      article: md,
      imagePrompts: [],
    };
    const zip = buildPublishBundleZipBytes({
      draft: sampleDraft,
      account: '深夜猫咖治愈馆',
      theme: WECHAT_THEMES.apricot,
      catProfile: mockCat,
    });
    // md + html + txt + 跨平台分发文案.txt + 短视频实拍分镜台本.csv = 5 个文件
    expect(zip.fileCount).toBe(5);
    expect(zip.bytes.byteLength).toBeGreaterThan(500);
  });

  it('WorkspaceSnapshot 完整导出并恢复多猫搭档、叙事骨架与历史爆款基因开关', () => {
    useStudioStore.setState({
      activeCatId: 'cat_juzuo',
      coStarCatIds: ['cat_meiqiu'],
      narrativeArc: 'treehole',
      useWinningFormula: true,
    });

    const snap = useStudioStore.getState().getWorkspaceSnapshot();
    expect(snap.coStarCatIds).toEqual(['cat_meiqiu']);
    expect(snap.narrativeArc).toBe('treehole');
    expect(snap.useWinningFormula).toBe(true);

    useStudioStore.setState({
      coStarCatIds: [],
      narrativeArc: 'default',
      useWinningFormula: false,
    });
    useStudioStore.getState().applyWorkspaceSnapshot(snap, '单元测试快照');

    const restored = useStudioStore.getState();
    expect(restored.coStarCatIds).toEqual(['cat_meiqiu']);
    expect(restored.narrativeArc).toBe('treehole');
    expect(restored.useWinningFormula).toBe(true);
  });
});
