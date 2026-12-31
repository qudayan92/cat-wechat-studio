import { describe, expect, it } from 'vitest';
import { buildLocalEmotionAngles, mapAiEmotionAnglesToPlans } from './emotionAngles';

describe('emotionAngles — 猫宠爆款情绪深挖与一鱼三吃引擎', () => {
  it('能识别流浪救助类爆款并生成 3 套差异化情绪方案，且将主情绪排首位', () => {
    const plans = buildLocalEmotionAngles({
      id: 'live_rescue_1',
      rawTitle: '【泪目】下雨天在垃圾桶旁捡到一只发抖的小奶猫',
      topic: '【泪目】下雨天在垃圾桶旁捡到一只发抖的小奶猫',
      emotion: 'warm',
    });

    expect(plans).toHaveLength(3);
    expect(plans[0].emotion).toBe('warm');
    expect(plans[0].label).toBe('治愈温度');
    expect(plans[0].headline).toContain('下雨天在垃圾桶旁捡到一只发抖的小奶猫'.slice(0, 10));
    expect(plans[0].angleBrief).toContain('开篇情绪钩子');
    expect(plans[0].angleBrief).toContain('文末互动问句');
    expect(plans.map((p) => p.emotion).sort()).toEqual(['insight', 'roast', 'warm']);
  });

  it('能识别逆子吐槽类爆款并将真实槽点排首位，推荐小红书调性', () => {
    const plans = buildLocalEmotionAngles({
      id: 'live_roast_1',
      rawTitle: '养了高智商逆子猫的弊端：每天都在被它拿捏',
      topic: '养了高智商逆子猫的弊端：每天都在被它拿捏',
      emotion: 'roast',
    });

    expect(plans[0].emotion).toBe('roast');
    expect(plans[0].tone).toBe('roast');
    expect(plans[0].platform).toBe('xiaohongshu');
    expect(plans[0].hook).toContain('凌晨三点');
    expect(plans[0].commentPrompt.length).toBeGreaterThan(8);
  });

  it('能识别成长陪伴类爆款，精准输出熟龄体检痛点与陪伴温度角度', () => {
    const plans = buildLocalEmotionAngles({
      id: 'live_growth_1',
      rawTitle: '猫：妈妈，时间过得真快啊',
      topic: '猫：妈妈，时间过得真快啊',
      emotion: 'warm',
    });

    const insight = plans.find((p) => p.emotion === 'insight');
    expect(insight).toBeDefined();
    expect(insight?.headline).toContain('7 岁');
    expect(insight?.platform).toBe('zhihu');
    expect(insight?.tone).toBe('science');
  });

  it('mapAiEmotionAnglesToPlans 能将 AI 返回的情绪拆解规整为完整创作方案', () => {
    const plans = mapAiEmotionAnglesToPlans('live_ai_1', [
      {
        emotion: 'roast',
        headline: '别信朋友圈养猫滤镜：凌晨四点被猫踩醒才是常态',
        hook: '昨晚刚睡着，十二斤橘猫精准空降我胸口。',
        psychology: '用真实狼狈感制造强烈身份认同',
        commentPrompt: '你家猫最爱几点把你叫醒？',
      },
    ]);

    expect(plans).toHaveLength(1);
    expect(plans[0].aiGenerated).toBe(true);
    expect(plans[0].label).toBe('真实槽点');
    expect(plans[0].platform).toBe('xiaohongshu');
    expect(plans[0].angleBrief).toContain('十二斤橘猫');
  });
});
