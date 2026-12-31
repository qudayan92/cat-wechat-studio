import { describe, expect, it } from 'vitest';
// @ts-expect-error -- ESM JS module without d.ts declarations
import { clearLiveHotspotsCache, extractResonanceKeywords, normalizeLiveHotspotItems } from '../../server/liveHotspots.mjs';
import { THEME_KEYS, WECHAT_THEMES } from '../constants';
import { filterAmmoItems, insertAmmoIntoArticle } from './ammoLibrary';
import { buildCatExpenseStoryDraft, computeCatExpenseSummary, DEFAULT_CAT_EXPENSE } from './catExpenseStory';
import { formatCommentSandboxText, simulateReaderComments } from './commentSimulator';
import { evaluateCoverReadability } from './coverAbTest';
import { OVERLAY_TEMPLATE_META } from './coverGenerator';
import { getNarrativeArcMeta, NARRATIVE_ARCS } from './narrativeArcs';
import { rewriteSingleParagraphInArticle } from './polish';
import { buildMasterPrompt } from './prompt';
import { buildCatVideoStoryboard, buildStoryboardCsv } from './videoStoryboard';
import { extractPersonalWinningFormula } from './winningFormula';
import { generateZeroKeyDraft } from './zeroKeyEngine';
import type { CatProfile, Draft, ScheduleItem } from '../types';

const mockPrimaryCat: CatProfile = {
  id: 'c1',
  name: '橘座',
  breed: '橘猫',
  age: '3岁',
  personality: '贪吃粘人',
  visualPrompt: 'a fluffy ginger tabby cat',
};

const mockCoCat: CatProfile = {
  id: 'c2',
  name: '糯米',
  breed: '布偶猫',
  age: '1岁',
  personality: '胆小爱撒娇',
  visualPrompt: 'a blue-eyed seal bicolor ragdoll cat',
};

const sampleDraft: Draft = {
  id: 'd_v3',
  createdAt: 1700000000000,
  topic: '独居养猫后最治愈的瞬间',
  tone: 'story',
  platform: 'xiaohongshu',
  source: '零密钥即时引擎',
  selectedTitleIdx: 0,
  titles: ['独居第3年：推开门被小猫接住坏情绪的瞬间'],
  summary: '记录城市独居生活里和小猫相依为命的温暖细节。',
  article:
    '每次加班推开门，它都会睡眼惺忪跑来玄关迎接我。\n\n其实说实话，不得不说的是，这段话有很多冗余过渡词。这是第二句核心内容。这是第三句多余尾巴。\n\n#独居养猫 #治愈系猫咪',
  imagePrompts: [],
};

describe('Roadmap v3.0 (F01 - F12) 全功能套件测试', () => {
  it('F01 + F11：实时猫宠爆款提炼情绪共鸣词标签，并识别热度飙升爆款', () => {
    clearLiveHotspotsCache();
    const kws = extractResonanceKeywords('下雨天捡到发抖的小奶猫长大对比', '', 'warm');
    expect(kws).toContain('#流浪猫双向救赎');
    expect(kws).toContain('#奶猫暴击心软');

    // 第 1 轮基准抓取
    const firstPass = normalizeLiveHotspotItems([
      {
        source: 'B站喵星人热榜',
        rawTitle: '同时拥有两只高智商猫的弊端',
        desc: '每天都在被拿捏',
        heatScore: 100_000,
        forceCatDirect: true,
      },
    ]);
    expect(firstPass).toHaveLength(1);
    expect(firstPass[0].resonanceKeywords?.length).toBeGreaterThanOrEqual(2);

    // 第 2 轮热度增长 >5% 自动识别为热度飙升
    const secondPass = normalizeLiveHotspotItems([
      {
        source: 'B站喵星人热榜',
        rawTitle: '同时拥有两只高智商猫的弊端',
        desc: '每天都在被拿捏',
        heatScore: 128_000,
        forceCatDirect: true,
      },
    ]);
    expect(secondPass[0].isSurging).toBe(true);
    expect(secondPass[0].heatDeltaText).toContain('热度+28%');
  });

  it('F02：猫宠情绪弹药库支持分类关键词检索，且插文末自动保留底部 #标签', () => {
    const items = [
      { id: '1', title: '玄关推门钩子', category: 'hook' as const, content: '推开门那一刻。' },
      { id: '2', title: '凌晨跑酷吐槽', category: 'roast_ammo' as const, content: '凌晨三点百米冲刺。' },
    ];
    expect(filterAmmoItems(items, 'hook', '')).toHaveLength(1);
    expect(filterAmmoItems(items, 'all', '跑酷')).toHaveLength(1);

    const opened = insertAmmoIntoArticle(sampleDraft.article, '【开篇金句】', 'opening');
    expect(opened.startsWith('【开篇金句】')).toBe(true);

    const closed = insertAmmoIntoArticle(sampleDraft.article, '【收尾金句】', 'closing');
    expect(closed).toContain('【收尾金句】');
    expect(closed.trim().endsWith('#独居养猫 #治愈系猫咪')).toBe(true);
  });

  it('F03：读者评论心理沙盘生成 3 类典型读者留言与高情商作者神回复', () => {
    const pairs = simulateReaderComments(sampleDraft, mockPrimaryCat);
    expect(pairs).toHaveLength(3);
    expect(pairs.map((p) => p.id)).toEqual(['empathy_flaunt', 'skeptic_debunk', 'newbie_help']);
    const text = formatCommentSandboxText(sampleDraft, mockPrimaryCat);
    expect(text).toContain('橘座');
    expect(text).toContain('作者推荐神回复');
  });

  it('F04：养猫账单 vs 情绪治愈值反差生成器精准核算日均成本与战损占比', () => {
    const summary = computeCatExpenseSummary(DEFAULT_CAT_EXPENSE);
    expect(summary.yearlyTotal).toBe(280 * 12 + 90 * 12 + 130 * 12 + 800 + 450);
    expect(summary.dailyCost).toBeGreaterThan(15);
    expect(summary.damageSharePct).toBeGreaterThan(0);

    const draft = buildCatExpenseStoryDraft(DEFAULT_CAT_EXPENSE, 'wechat', mockPrimaryCat);
    expect(draft.article).toContain('逆子战损费');
    expect(draft.article).toContain(`${summary.yearlyTotal} 元`);
    expect(draft.article).toContain('橘座');
  });

  it('F05 + F06 + F12：多猫关系剧场、6套叙事骨架与历史爆款基因协同注入提示词与零Key引擎', () => {
    expect(NARRATIVE_ARCS.length).toBeGreaterThanOrEqual(7);
    expect(getNarrativeArcMeta('twist').promptDirective).toContain('先抑后扬');

    const schedule: ScheduleItem[] = [
      {
        id: 's1',
        date: '2026-12-28',
        topic: '养猫一年真实开销账单破防了',
        platform: 'xiaohongshu',
        tone: 'roast',
        status: 'published',
        createdAt: 1700000000000,
        metrics: { views: 25000, likes: 1800, collects: 960, comments: 240, followers: 85, updatedAt: 1700000000000 },
      },
    ];
    const formula = extractPersonalWinningFormula(schedule);
    expect(formula.hasData).toBe(true);
    expect(formula.bestPlatform).toBe('xiaohongshu');
    expect(formula.bestTone).toBe('roast');

    const masterPrompt = buildMasterPrompt({
      platform: 'wechat',
      topic: '原住民和新猫抢猫窝',
      tone: 'roast',
      wordCount: 1200,
      angle: '多猫家庭日常',
      catProfile: mockPrimaryCat,
      coCats: [mockCoCat],
      narrativeArc: 'twist',
      winningFormulaNote: formula.promptNote,
    });
    expect(masterPrompt).toContain('【多猫家庭同台剧场】');
    expect(masterPrompt).toContain('糯米');
    expect(masterPrompt).toContain('【叙事骨架：先抑后扬强反转】');
    expect(masterPrompt).toContain('【个人账号历史爆款基因参考】');

    const zeroDraft = generateZeroKeyDraft({
      platform: 'wechat',
      topic: '原住民和新猫抢猫窝',
      tone: 'roast',
      wordCount: 1200,
      angle: '多猫家庭日常',
      catProfile: mockPrimaryCat,
      coCats: [mockCoCat],
      narrativeArc: 'twist',
    });
    expect(zeroDraft.article).toContain('多猫家庭现场对手戏');
    expect(zeroDraft.article).toContain('糯米');
    expect(zeroDraft.article).toContain('情绪转折点');
    expect(zeroDraft.imagePrompts[0].text).toContain('blue-eyed seal bicolor ragdoll cat');
  });

  it('F07 + F08 + F09：猫片OS气泡模板注册、首图可读性评分与45秒短视频分镜CSV导出正常', () => {
    expect(OVERLAY_TEMPLATE_META.cat_os_bubble.label).toBe('猫片OS双气泡');

    const goodScore = evaluateCoverReadability('算完养猫账单我沉默了！', '3:4');
    expect(goodScore.grade).toBe('黄金吸睛密度');
    expect(goodScore.score).toBeGreaterThanOrEqual(90);

    const denseScore = evaluateCoverReadability(
      '这是一段非常非常长已经远远超过手机双列信息流缩略图最佳阅读字数上限的首图标题文字测试',
      '21:9',
    );
    expect(denseScore.grade).toBe('字偏密建议精简');

    const shots = buildCatVideoStoryboard(sampleDraft, mockPrimaryCat);
    expect(shots).toHaveLength(5);
    expect(shots[0].catActionShot).toContain('橘座');
    const csv = buildStoryboardCsv(sampleDraft, mockPrimaryCat);
    expect(csv).toContain('猫咪实拍抓拍动作');
    expect(csv).toContain('00:00 – 00:04');
  });

  it('F10：5套猫宠专属排版主题齐全，且段落级局部改写仅精准修改目标段落', () => {
    expect(THEME_KEYS).toEqual(['minimal', 'warm', 'emerald', 'apricot', 'radio']);
    expect(WECHAT_THEMES.apricot.label).toBe('暖杏手账');
    expect(WECHAT_THEMES.radio.label).toBe('深夜电台');

    const conciseUpdated = rewriteSingleParagraphInArticle(sampleDraft.article, 1, 'concise');
    const blocks = conciseUpdated.split(/\n{2,}/);
    // 第 0 段保持原封不动
    expect(blocks[0]).toBe('每次加班推开门，它都会睡眼惺忪跑来玄关迎接我。');
    // 第 1 段去掉了冗余套话与第 3 句尾巴
    expect(blocks[1]).not.toContain('其实说实话');
    expect(blocks[1]).not.toContain('这是第三句多余尾巴');
  });
});
