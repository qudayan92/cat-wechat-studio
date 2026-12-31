import { applyCatVisualToPrompt } from './prompt';
import { getPlatformSpec, type PlatformId } from './platforms';
import type { CatProfile, DraftContent, ImagePrompt } from '../types';

export type CatMilestoneType = 'adopt_anniversary' | 'birthday' | 'neuter_grad' | 'moving_home';

export interface CatMilestoneMeta {
  id: CatMilestoneType;
  label: string;
  subtitle: string;
  defaultMemory: string;
}

export interface CatAgeEquivalent {
  catYears: number;
  humanYears: number;
  lifeStageLabel: '懵懂奶呼少年' | '元气黄金青年' | '温柔沉稳中年' | '值得偏爱长辈';
  psychologyHint: string;
}

export const CAT_MILESTONES: CatMilestoneMeta[] = [
  {
    id: 'adopt_anniversary',
    label: '到家纪念日',
    subtitle: '第1天缩角落 vs 如今霸占半张床',
    defaultMemory: '刚进门第一晚躲在沙发缝里不敢出来，现在每天听见钥匙声就翻着肚皮在玄关等我',
  },
  {
    id: 'birthday',
    label: '小猫生日信',
    subtitle: '猫龄折算人类年龄 · 写给它的家书',
    defaultMemory: '特意开了它最爱的鸡肉主食罐头，它吃得鼻尖上沾了一点肉泥还冲我打了个响嗝',
  },
  {
    id: 'neuter_grad',
    label: '绝育毕业礼',
    subtitle: '戴羞耻圈委屈现场 · 健康长寿约定',
    defaultMemory: '顶着伊丽莎白圈走路老撞门框，眼神里写满了幽怨，但麻药醒后第一件事还是摇摇晃晃爬过来找我的手',
  },
  {
    id: 'moving_home',
    label: '搬家同行记',
    subtitle: '换过几个出租屋 · 有猫在就是家',
    defaultMemory: '满屋子纸箱打包得乱七八糟，它乖乖窝在留有我旧衣服的航空箱里一声不吭，到了新家巡视一圈就跳上我膝盖打呼噜',
  },
];

/**
 * 国际通用的猫咪年龄折算人类年龄算法（AAFP/AAHA 生命阶段标准）：
 * 1岁 ≈ 15岁，2岁 ≈ 24岁，2岁以后每增加 1 年 ≈ 人类增加 4 岁
 */
export function computeCatHumanAgeEquivalent(catYearsInput: number): CatAgeEquivalent {
  const catYears = Math.max(0.2, Math.min(25, Number(catYearsInput) || 1));
  let humanYears: number;
  if (catYears <= 1) {
    humanYears = Math.max(3, Math.round(catYears * 15));
  } else if (catYears <= 2) {
    humanYears = Math.round(15 + (catYears - 1) * 9);
  } else {
    humanYears = Math.round(24 + (catYears - 2) * 4);
  }

  if (catYears < 1.5) {
    return {
      catYears,
      humanYears,
      lifeStageLabel: '懵懂奶呼少年',
      psychologyHint: '好奇心爆棚又极度渴望安全感，你现在的每一次温柔回应都在塑造它一辈子的性格底色。',
    };
  }
  if (catYears < 7) {
    return {
      catYears,
      humanYears,
      lifeStageLabel: '元气黄金青年',
      psychologyHint: '表面独立傲娇，实则早已把你的作息刻进生物钟，是和你默契最深的合租挚友。',
    };
  }
  if (catYears < 11) {
    return {
      catYears,
      humanYears,
      lifeStageLabel: '温柔沉稳中年',
      psychologyHint: '疯跑少了、安静看着你的时间多了；步入熟龄期，它更依恋熟悉的气味与每年一次的安心体检。',
    };
  }
  return {
    catYears,
    humanYears,
    lifeStageLabel: '值得偏爱长辈',
    psychologyHint: '它的世界越走越慢，却把十几年的温柔毫无保留交给了你，每一次呼噜都是珍贵的礼物。',
  };
}

function clampTitle(title: string, maxLen: number): string {
  const chars = Array.from(title.trim());
  if (chars.length <= maxLen) return title.trim();
  return `${chars.slice(0, Math.max(8, maxLen - 1)).join('')}…`;
}

/** 生成「小猫时光胶囊 / 纪念日家书 + 小猫傲娇回信」高催泪高槽点完整图文全案 */
export function buildCatTimeCapsuleDraft(args: {
  milestone: CatMilestoneType;
  catYears: number;
  memoryDetail: string;
  wishNote?: string;
  platform: PlatformId;
  catProfile?: CatProfile | null;
}): DraftContent {
  const spec = getPlatformSpec(args.platform);
  const meta = CAT_MILESTONES.find((m) => m.id === args.milestone) || CAT_MILESTONES[0];
  const ageEq = computeCatHumanAgeEquivalent(args.catYears);
  const catName = args.catProfile?.name?.trim() || '小家伙';
  const catBreedDesc = args.catProfile
    ? `${args.catProfile.breed}「${catName}」`
    : `我家小猫「${catName}」`;
  const memory = args.memoryDetail.trim() || meta.defaultMemory;
  const wish = (args.wishNote || '').trim() || '不求你多聪明懂事，只愿你每天能吃能睡、慢一点变老';
  const tags = spec.hashtags.length > 0 ? `\n\n${spec.hashtags.join(' ')}` : '';

  const titles = [
    `写给${catName}的${meta.label}：算完你今年相当于人类${ageEq.humanYears}岁，我突然鼻酸了`,
    `${meta.label}手记｜从小心翼翼到霸占全屋，谢谢你来做我的小猫`,
    `养猫第${Math.max(1, Math.round(ageEq.catYears * 365))}天：嘴上嫌你烦，心里却怕时间跑太快`,
  ].map((t) => clampTitle(t, spec.titleMaxLen));

  const summary = `${catBreedDesc}的${meta.label}时光胶囊：猫龄 ${ageEq.catYears} 岁（相当于人类 ${ageEq.humanYears} 岁 · ${ageEq.lifeStageLabel}），记录嫌弃与深情并存的真实家书。`;

  const rawScenes = [
    'Warm nostalgic film photography of a beloved cat sitting near a sunlit window with a small handwritten letter on wooden table, golden hour bokeh',
    'Candid heartwarming close-up of a cat gently touching its owner fingers with nose, cozy home bedroom lighting, emotional bond',
    'Peaceful sleeping cat curled up on a soft blanket beside warm bedside lamp, timeless serene atmosphere',
  ];

  const imagePrompts: ImagePrompt[] = spec.imageSlots.map((slot, idx) => {
    const base = applyCatVisualToPrompt(rawScenes[idx] || rawScenes[0], args.catProfile?.visualPrompt);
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
    `今天是个有点特别的日子——属于${catBreedDesc}的**${meta.label}**。\n\n白天收拾屋子粘了一滚筒猫毛的时候还在嘴硬念叨“这辈子到底欠了你多少罐头”，可晚上安静下来算了一笔时间账，心里却一下子软得一塌糊涂。`,
    `## 01｜原来不知不觉，你已经相当于人类的 ${ageEq.humanYears} 岁了\n\n按猫咪生命阶段换算，**${ageEq.catYears} 岁的你，其实已经走到人类的 ${ageEq.humanYears} 岁（${ageEq.lifeStageLabel}）**。\n\n${ageEq.psychologyHint}\n\n最让我印象深刻的还是那个画面：**${memory}**。当时觉得又好气又好笑，现在回想起来，全是别人拿什么都换不走的独家记忆。`,
    `## 02｜写给「${catName}」的一封短家书\n\n> 致天天在家白吃白喝的小祖宗：\n> 虽然你总在我忙的时候踩键盘、凌晨跑酷、买贵的猫窝看都不看，但谢谢你在无数个我拖着疲惫身体推开门的夜晚，永远第一个跑来玄关接我。\n> 新的一年，我对你的要求依然很低：**${wish}**。`,
    `## 03｜假如「${catName}」会写回信（小猫傲娇附言）\n\n> “行啦行啦，看在你每天按时铲屎、刚才又多开了半盒罐头的份上，本喵就勉强答应继续罩着你这只笨蛋两脚兽几十年吧！今晚允许你多吸两口肚皮，不许把眼泪蹭我毛上啊。”\n\n**今日时光互动**：你家毛孩子今年几岁啦（折算人类多少岁）？如果用一句话写给它，你最想说什么？评论区留下你们的时光印记吧！${tags}`,
  ].join('\n\n');

  return { titles, summary, article, imagePrompts };
}
