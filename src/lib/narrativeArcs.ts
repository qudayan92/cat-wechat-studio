export type NarrativeArcId =
  | 'default'
  | 'twist'
  | 'treehole'
  | 'myth_bust'
  | 'timeline'
  | 'blood_tears'
  | 'dual_pov';

export interface NarrativeArcMeta {
  id: NarrativeArcId;
  label: string;
  shortTag: string;
  promptDirective: string;
  zeroKeyOpeningPrefix: (topic: string) => string;
  zeroKeyTwistBridge: string;
}

export const NARRATIVE_ARCS: NarrativeArcMeta[] = [
  {
    id: 'default',
    label: '智能默认',
    shortTag: '随调性自动匹配',
    promptDirective: '',
    zeroKeyOpeningPrefix: () => '',
    zeroKeyTwistBridge: '',
  },
  {
    id: 'twist',
    label: '先抑后扬反转',
    shortTag: '前吐槽逆子 · 后破防泪目',
    promptDirective:
      '【叙事骨架：先抑后扬强反转】前 40% 篇幅先用轻松接地气的口吻吐槽猫咪让人抓狂的生活槽点拉满笑点；中间设置明确情感转折点，后 60% 揭开猫咪动作背后笨拙的深情与心理真相，实现先笑后哭的高转发体验。',
    zeroKeyOpeningPrefix: (topic) =>
      `说实话，刚开始面对「${topic}」这件事的时候，我满脑子只有四个字：血压飙升。直到后来发生了一个小细节，才让我彻底改了口。`,
    zeroKeyTwistBridge:
      '> **情绪转折点**：我们总习惯先吐槽小猫带来的麻烦，却常常后知后觉——那些让你哭笑不得的折腾，其实是它把全部注意力都系在你身上的笨拙证明。',
  },
  {
    id: 'treehole',
    label: '深夜树洞独白',
    shortTag: '松弛叙事 · 独居情绪共鸣',
    promptDirective:
      '【叙事骨架：深夜树洞第一人称】采用夜晚下班回家后的安静第一人称独白节奏，少用说教标题党，多写灯光、玄关脚步声、呼噜声等具象感官细节，像和老朋友深夜聊天一样深入独居养猫人的孤独与治愈心理。',
    zeroKeyOpeningPrefix: (topic) =>
      `晚上十点半关掉电脑，屋里只剩台灯的一圈暖光和脚边平稳的呼噜声。今晚不想讲大道理，只想安静聊聊「${topic}」给我的触动。`,
    zeroKeyTwistBridge:
      '> **深夜手记**：白天在外面要做情绪稳定的大人，只有回到这几十平米的房间、把脸埋进它温热的毛发里时，才可以放心卸下所有防备。',
  },
  {
    id: 'myth_bust',
    label: '反常识破误区',
    shortTag: '推翻错觉 · 硬核涨粉留存',
    promptDirective:
      '【叙事骨架：反常识打破固有认知】开篇第一段直接抛出90%铲屎官习以为常的错误直觉，紧接着给出动物行为学或生理学真相，再用3个低成本实操动作收尾，干脆利落有记忆点。',
    zeroKeyOpeningPrefix: (topic) =>
      `先泼一盆温柔的冷水：在「${topic}」这件事上，大多数铲屎官凭直觉做的第一步，往往恰恰和猫咪的真实天性拧着来。`,
    zeroKeyTwistBridge:
      '> **反常识真相**：停止用人类的社会逻辑去揣测一只小猫，当你顺着它的本能做减法，80% 的焦虑都会迎刃而解。',
  },
  {
    id: 'timeline',
    label: '时间线成长对比',
    shortTag: '第1天 vs 现在 · 杀伤力极强',
    promptDirective:
      '【叙事骨架：时间轴前后对比】按“刚接回家第1周 → 相处半年 → 如今”的时间跨度推进，通过猫咪体型、眼神、粘人程度与铲屎官心态的前后强烈对比，唤起读者对陪伴时光的珍惜。',
    zeroKeyOpeningPrefix: (topic) =>
      `翻相册翻到它刚进门第一天缩在角落发抖的照片，再抬头看看此刻因为「${topic}」理直气壮霸占半张沙发的圆润身影，时间真的比想象中走得更快。`,
    zeroKeyTwistBridge:
      '> **时光刻度**：从小心翼翼试探的陌生小毛团，到把肚皮毫无防备交给你的一家人，中间隔着的是一天天喂出来的绝对信任。',
  },
  {
    id: 'blood_tears',
    label: '踩坑血泪避雷',
    shortTag: '真金白银学费 · 高收藏率',
    promptDirective:
      '【叙事骨架：过来人踩坑复盘】以“我曾经也交过冤枉钱/走过弯路”切入，坦诚复盘3个真实踩坑现场，再给出省钱省心的替代方案，建立极强的真实感与信任度。',
    zeroKeyOpeningPrefix: (topic) =>
      `如果能回到刚养猫那一年，我一定先按住自己乱买网红神器的手——在「${topic}」上交完一轮冤枉学费后，才懂最管用的办法往往最朴素。`,
    zeroKeyTwistBridge:
      '> **省钱避坑铁律**：养猫真正值得花钱的永远是干净透明的基础口粮与定期预防体检，花里胡哨的智商税越少折腾猫越健康。',
  },
  {
    id: 'dual_pov',
    label: '人猫双视角对照',
    shortTag: '人类吐槽 × 小猫OS 交替',
    promptDirective:
      '【叙事骨架：人猫双视角平行对照】每一小节采用“铲屎官视角现场描述 + 引用块展示小猫第一人称傲娇内心 OS”交替推进，既保留密集槽点又暗藏柔软爱意。',
    zeroKeyOpeningPrefix: (topic) =>
      `围绕「${topic}」这件事，我和我家猫显然活在两套完全不同的剧本里——在我的剧本里这是大型抓狂现场，在它的剧本里却是满级深情营业。`,
    zeroKeyTwistBridge:
      '> **小猫内心 OS 插播**：“笨蛋两脚兽天天念叨我不懂事，可我每天睡醒第一件事就是满屋子巡逻找你在哪儿呀！”',
  },
];

export function getNarrativeArcMeta(id?: NarrativeArcId): NarrativeArcMeta {
  return NARRATIVE_ARCS.find((a) => a.id === id) || NARRATIVE_ARCS[0];
}
