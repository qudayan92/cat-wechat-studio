import { applyCatVisualToPrompt } from './prompt';
import { getPlatformSpec, type PlatformId } from './platforms';
import type { CatProfile, DraftContent, ImagePrompt } from '../types';

export interface CatExpenseInput {
  foodMonthly: number;
  litterMonthly: number;
  snacksMonthly: number;
  medicalYearly: number;
  /** 逆子战损费（年度抓坏沙发、啃数据线、打碎杯子等） */
  damageYearly: number;
  /** 每日平均陪伴小时数 */
  companionshipHoursPerDay: number;
}

export interface CatExpenseSummary {
  yearlyFood: number;
  yearlyLitter: number;
  yearlySnacks: number;
  yearlyMedical: number;
  yearlyDamage: number;
  yearlyTotal: number;
  dailyCost: number;
  hourlyHealingCost: number;
  damageSharePct: number;
  roastBadge: '精打细算模范猫' | '行走的毛绒碎钞机' | '家里有矿吞金兽';
}

export const DEFAULT_CAT_EXPENSE: CatExpenseInput = {
  foodMonthly: 280,
  litterMonthly: 90,
  snacksMonthly: 130,
  medicalYearly: 800,
  damageYearly: 450,
  companionshipHoursPerDay: 6,
};

export function computeCatExpenseSummary(input: CatExpenseInput): CatExpenseSummary {
  const yearlyFood = Math.max(0, Math.round(input.foodMonthly * 12));
  const yearlyLitter = Math.max(0, Math.round(input.litterMonthly * 12));
  const yearlySnacks = Math.max(0, Math.round(input.snacksMonthly * 12));
  const yearlyMedical = Math.max(0, Math.round(input.medicalYearly));
  const yearlyDamage = Math.max(0, Math.round(input.damageYearly));

  const yearlyTotal = yearlyFood + yearlyLitter + yearlySnacks + yearlyMedical + yearlyDamage;
  const dailyCost = Number((yearlyTotal / 365).toFixed(1));
  const hoursPerYear = Math.max(1, (input.companionshipHoursPerDay || 5) * 365);
  const hourlyHealingCost = Number((yearlyTotal / hoursPerYear).toFixed(2));
  const damageSharePct = yearlyTotal > 0 ? Math.round((yearlyDamage / yearlyTotal) * 100) : 0;

  const roastBadge: CatExpenseSummary['roastBadge'] =
    yearlyTotal >= 12000 ? '家里有矿吞金兽' : yearlyTotal >= 6500 ? '行走的毛绒碎钞机' : '精打细算模范猫';

  return {
    yearlyFood,
    yearlyLitter,
    yearlySnacks,
    yearlyMedical,
    yearlyDamage,
    yearlyTotal,
    dailyCost,
    hourlyHealingCost,
    damageSharePct,
    roastBadge,
  };
}

function clampTitle(title: string, maxLen: number): string {
  const chars = Array.from(title.trim());
  if (chars.length <= maxLen) return title.trim();
  return `${chars.slice(0, Math.max(8, maxLen - 1)).join('')}…`;
}

/** 生成「养猫账单吐槽 vs 情绪治愈值反差」完整爆款草稿 */
export function buildCatExpenseStoryDraft(
  input: CatExpenseInput,
  platform: PlatformId,
  catProfile?: CatProfile | null,
): DraftContent {
  const spec = getPlatformSpec(platform);
  const s = computeCatExpenseSummary(input);
  const catSubject = catProfile
    ? `我家${catProfile.age}${catProfile.breed}「${catProfile.name}」`
    : '家里这只毛孩子';
  const tags = spec.hashtags.length > 0 ? `\n\n${spec.hashtags.join(' ')}` : '';

  const titles = [
    `算完一年养猫花了${s.yearlyTotal}元我想挂闲鱼，算完日均我沉默了`,
    `年度养猫账单大公开：总花销${s.yearlyTotal}元，最离谱的是战损费`,
    `养猫真的是碎钞机？算完日均${s.dailyCost}元买到的情绪价值我破防了`,
  ].map((t) => clampTitle(t, spec.titleMaxLen));

  const summary = `盘点全年养猫真实总花销 ${s.yearlyTotal} 元（含逆子战损费 ${s.yearlyDamage} 元），折算日均仅 ${s.dailyCost} 元的情绪治愈账单。`;

  const tableMd = [
    '| 支出项目 | 年度金额 | 铲屎官真实备注 |',
    '| :--- | :---: | :--- |',
    `| 主粮口粮 | ${s.yearlyFood} 元 | 自己点外卖凑满减，给它买粮先看鲜肉配料表 |`,
    `| 猫砂消耗 | ${s.yearlyLitter} 元 | 每天弯腰淘金两次的门票钱 |`,
    `| 罐头冻干零食 | ${s.yearlySnacks} 元 | 剪指甲、梳毛、挨骂后的精神赔偿金 |`,
    `| 疫苗驱虫体检 | ${s.yearlyMedical} 元 | 买个全家安心，少跑一次急诊就全回本 |`,
    `| **逆子战损费** | **${s.yearlyDamage} 元** | 抓花沙发、咬断数据线、推下桌的水杯（占 ${s.damageSharePct}%） |`,
    `| **全年总计** | **${s.yearlyTotal} 元** | 称号：**${s.roastBadge}** |`,
  ].join('\n');

  const baseScenes = [
    'Editorial flat-lay photography of a cute cat sitting proudly beside a small notebook, calculator, and cat treats on a warm wooden desk, cozy sunlight',
    'Humorous lifestyle shot of a domestic cat looking innocent next to a slightly scratched sofa corner, warm candid home lighting',
    'Heartwarming evening photo of a cat sleeping peacefully curled up beside its owner hand under warm lamp light, healing mood',
  ];

  const imagePrompts: ImagePrompt[] = spec.imageSlots.map((slot, idx) => {
    const base = applyCatVisualToPrompt(baseScenes[idx] || baseScenes[0], catProfile?.visualPrompt);
    return {
      label: slot.label,
      aspectRatio: slot.aspectRatio,
      width: slot.width,
      height: slot.height,
      isCustomSize: false,
      text: `${base}, ${slot.styleHint}`,
    };
  });

  const article = [
    `昨晚心血来潮打开记账软件，把${catSubject}这一年的开销一笔笔拉了个总表。不算不知道，看到合计 **${s.yearlyTotal} 元** 的那一刻，我差点当场把计算器拍碎。`,
    `## 一、行走的毛绒碎钞机：年度真实账单明细\n\n先给准备养猫或者正在养猫的朋友晒一下这份毫不掺水的账单：\n\n${tableMd}`,
    `## 二、最让我血压飙升的那一栏：逆子战损费\n\n主粮和体检花钱我都认了，唯独看到 **${s.yearlyDamage} 元「逆子战损费」** 的时候实在没忍住——几百块买的猫抓板放在旁边落灰，偏要拿我的沙发扶手练爪子；半夜跑酷顺带报废两根充电线，事后还歪着脑袋一脸无辜地看着我，仿佛在问：“两脚兽你怎么还不去做饭？”`,
    `## 三、但换个算法后，我突然心软了\n\n正准备对着它念叨两句“赔钱货”，我顺手拿总金额除以了 365 天：\n\n> **每天只要 ${s.dailyCost} 元（折合每小时陪伴不到 ${s.hourlyHealingCost} 元），连一杯普通奶茶的钱都不到。**\n\n用每天 ${s.dailyCost} 元，买到了什么呢？\n- 买到了无数个加班深夜推开门时，玄关永远有一双亮晶晶的眼睛在等我；\n- 买到了情绪崩塌不想说话时，一个主动贴过来打呼噜的毛绒暖手宝；\n- 买到了在这座诺大城市里，被一个小生命毫无保留依赖的底气。\n\n这么一算，哪里是我养了只吞金兽，分明是我占了小猫天大的便宜。\n\n**今日晒账互动**：你家猫一年大概花多少钱？占大头的是口粮还是“逆子战损费”？评论区晒出你的账单等级！${tags}`,
  ].join('\n\n');

  return { titles, summary, article, imagePrompts };
}
