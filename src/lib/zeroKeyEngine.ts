import { TONE_META } from '../constants';
import { getNarrativeArcMeta } from './narrativeArcs';
import { getPlatformSpec, type PlatformSpec } from './platforms';
import type { DraftContent, GenerateParams, ImagePrompt, Tone } from '../types';

interface ToneTemplate {
  titles: string[];
  summary: string;
  sections: string[];
  prompts: ImagePrompt[];
  /** 字数 ≥1500 时插入在最后一节之前的扩展段落 */
  mid: string;
  /** 字数 ≥1800 时追加 */
  extra: string;
  /** 字数 ≥2000 时追加 */
  extra2: string;
}

type Ctx = { topic: string; angle: string; short: string };

const BUILDERS: Record<Tone, (c: Ctx) => ToneTemplate> = {
  science: ({ topic, angle, short }) => ({
    titles: [
      `别再被伪科普误导了！关于「${short}」，兽医建议做好这4步`,
      `养猫必看｜90%铲屎官都做错了！一文讲透「${short}」的核心真相`,
      `花了3000块交智商税才明白：解决「${short}」，其实只需要这3个低成本方法`,
    ],
    summary: `从「${angle}」出发，拆解「${topic}」背后的猫咪生理逻辑与常见误区，附可直接抄作业的日常护理清单。`,
    sections: [
      `很多铲屎官在后台私信问我：“明明每天都在用心伺候，为什么关于「${topic}」还是频频踩坑？”\n\n其实，猫咪的生理机制和人类完全不同。很多我们以为“对它好”的做法，在猫咪眼里反而是隐形压力源。今天我们不讲虚的，直接从**${angle}**切入，把这件事一次性讲透。`,
      `## 一、为什么这个问题容易被忽视？\n\n猫咪是天生的“忍痛大师”。在野外生存本能的驱使下，它们不会轻易暴露自己的不适。等到铲屎官肉眼发现异常时，问题往往已经累积了一段时间。\n\n> 记住一个核心原则：猫咪的异常行为，90%都是身体发出的求救信号，而不是“脾气变坏”。\n\n以「${topic}」为例，临床观察中最常见的诱因集中在以下三个方面：\n- **环境应激与作息打乱**：光线、噪音或猫砂盆位置变动，都会直接影响猫咪的日常代谢。\n- **饮食结构单一或营养失衡**：长期摄入高碳水或水分不足，会悄悄加重肾脏与消化道负担。\n- **护理方式过于粗暴**：照搬人类习惯去处理宠物问题，往往适得其反。`,
      `## 二、铲屎官最常踩的 3 个高频误区\n\n在结合**${angle}**做了大量案例复盘后，我发现以下三个坑几乎每十个新手里就有八个踩过：\n\n- **误区 1：盲目跟风网红产品**。包装越花哨、噱头越足的产品，越要警惕成分表前三位是否真实透明。\n- **误区 2：等到症状严重才干预**。日常多花 3 分钟观察精神状态、进食量与排泄物形态，比事后跑医院省心十倍。\n- **误区 3：用惩罚代替正向引导**。猫咪的大脑无法理解“翻旧账”，事后训斥只会破坏人猫信任。`,
      `## 三、科学实操：4 步直接抄作业\n\n针对「${topic}」，建议大家从今天开始建立以下标准化动作：\n\n- **第一步：先做减法，排查基础环境**。保持饮水点与猫砂盆分离，确保每日通风与清洁频率达标。\n- **第二步：精准观察 72 小时记录**。用手机备忘录记下猫咪的饮水量、排便次数和活跃时段，这是最有价值的健康档案。\n- **第三步：温和调整，循序渐进**。无论是换粮、换砂还是调整作息，请务必预留 7 天以上的过渡期。\n- **第四步：建立定期体检意识**。成年猫每年一次基础生化，7 岁以上老猫每半年一次，早筛查永远是最划算的投资。`,
      `## 写在最后\n\n科学养猫从来不是靠焦虑堆出来的，而是建立在尊重猫咪天性的基础上。希望这篇围绕「${topic}」的**${angle}**干货，能帮你少走弯路。\n\n**今日互动**：你家猫主子在「${short}」这件事上有过什么奇葩或让你头疼的经历？欢迎在评论区晒图交流，点赞最高的小伙伴送出本周《猫咪健康自查手册》电子版一份！`,
    ],
    prompts: [
      { label: '封面横图 (2.35:1)', text: 'Clean editorial photography of a healthy British Shorthair cat sitting calmly next to a ceramic water fountain in a sunlit modern living room, warm natural lighting, shallow depth of field, text-free, --ar 21:9' },
      { label: '正文科普配图 (4:3)', text: 'Minimalist flat-lay illustration style showing cat care essentials, wooden comb, ceramic bowl, natural catnip leaf on a soft cream background, warm amber and sage palette, clean composition, --ar 4:3' },
      { label: '文末互动图 (1:1)', text: 'Close-up portrait of a curious orange tabby cat looking directly into the camera with big bright eyes, soft cozy home bokeh background, heartwarming mood, --ar 1:1' },
    ],
    mid: `## 进阶：不同年龄段猫咪的差异化应对\n\n很多新手容易“一刀切”，但幼猫、成年猫与7岁以上的老年猫在代谢速率与耐受度上截然不同。幼猫免疫系统尚未发育完全，调整任何饮食或环境都要拉长观察周期；成年猫重点在于维持体重与肌肉量，防止室内运动不足带来的慢性代谢问题；而进入中老年的猫咪，关节与肾脏功能开始走下坡路，哪怕是微小的作息改变，也建议提前做好保暖与情绪安抚。`,
    extra: `## 附：日常自查速查表\n\n为了方便大家随时对照，建议保存以下三个核心观察指标：\n- **精神与食欲**：连续 24 小时拒食需立即就医，避免脂肪肝风险。\n- **饮水与排尿**：成年猫每日需水量约为每公斤体重 40–60ml，尿团突然变小或频繁蹲盆务必警惕。\n- **被毛与皮肤**：定期梳毛不仅能减少毛球症，还能第一时间发现皮屑或结痂。`,
    extra2: `## 常见问答 Q&A\n\n- **Q：网上的偏方能不能试？** 涉及用药与剂量的一律先咨询执业兽医，猫咪对很多人类药物（如布洛芬、对乙酰氨基酚）极度敏感。\n- **Q：多猫家庭要怎么管理？** 遵循“猫数 +1”原则配置猫砂盆与饮水点，减少资源争夺带来的慢性应激。\n- **Q：什么时候必须立刻去医院？** 频繁蹲盆却尿不出、持续呕吐、呼吸急促张口喘，任何一条出现都不要等。`,
  }),
  story: ({ topic, angle, short }) => ({
    titles: [
      `关于「${short}」：它只是一只猫，却给了我一整个人生的底气`,
      `凌晨两点，我被小猫的一个动作彻底破防：原来被偏爱是这种感觉`,
      `养猫第365天｜「${short}」背后，藏着毛孩子最笨拙的温柔`,
    ],
    summary: `一段关于「${topic}」的真实记录。以「${angle}」为线索，写给每一个在城市里认真生活、被小猫默默治愈的你。`,
    sections: [
      `如果你问我，养猫之后生活最大的变化是什么？\n\n不是手机相册里多了几万张糊掉的猫片，也不是衣服上永远粘不干净的猫毛，而是在无数个快要撑不住的瞬间，突然想起「${topic}」那个画面，心里就又软了下来。`,
      `## 01｜那个差点被我忽略的瞬间\n\n前阵子工作和生活连轴转，整个人像一根绷紧的橡皮筋。那天晚上回到家，屋里黑漆漆的，我连灯都懒得开，直接坐在玄关发呆。\n\n就在我低头换鞋的时候，黑暗里传来一阵极轻的脚步声。它没有像平时那样喵喵叫着讨零食，只是默默走过来，把毛茸茸的脑袋抵在我的膝盖上，喉咙里发出小小的呼噜声。\n\n> 人类总以为是自己在收留一只猫，其实在很多孤立无援的时刻，是猫在一次次把我们从坏情绪里打捞起来。`,
      `## 02｜藏在「${topic}」里的笨拙偏爱\n\n顺着**${angle}**去回看我们相处的日子，我才发现小猫的爱意从来都是具象的：\n- **它不懂什么是KPI和房贷**，它只知道你回家了，它的世界就完整了。\n- **它不会说安慰人的漂亮话**，但它会在你掉眼泪时，笨拙地伸出爪子拍拍你的手背。\n- **它把短短十几年的生命**，全部用来等待门锁转动的那一声轻响。`,
      `## 03｜请珍惜那个满眼都是你的小家伙\n\n我们总有朋友、有工作、有远方；而对小猫来说，整个世界就是这几十平米的房间，和房间里的你。\n\n如果你今天也感到疲惫，不妨放下手机，认真地抱一抱身边的小家伙，听听它平稳的呼噜声。那些被生活磨平的棱角，终究会在毛茸茸的温暖里重新长出温柔。\n\n**今日互动**：你家猫咪做过最让你心软的一件事是什么？在评论区写下你们的故事吧，今晚我一条条看。`,
    ],
    prompts: [
      { label: '封面横图 (2.35:1)', text: 'Cinematic warm photography of a ginger cat resting peacefully on a knitted blanket beside a warm desk lamp at dusk, cozy apartment window with city bokeh, emotional storytelling mood, --ar 21:9' },
      { label: '正文插画 (4:3)', text: 'Soft watercolor and gouache illustration of a person sitting by the door and a small cat gently leaning against their knee, warm golden hour glow, healing atmosphere, --ar 4:3' },
      { label: '文末卡片图 (1:1)', text: 'Heartwarming close-up of a human hand gently holding a pink cat paw pad, soft pastel cream tones, shallow depth of field, --ar 1:1' },
    ],
    mid: `## 那些藏在日常里的微小奇迹\n\n朋友总笑我自从养了猫，手机壁纸换了、下班准时了、连逛超市都会下意识先看一眼宠物区有没有新出的冻干。其实不是我变了，而是家里多了一个需要我负责、也同样在笨拙地爱着我的小生命。每次听到钥匙拧开防盗门的声音，客厅里立刻响起哒哒哒跑过来的脚步声，那一刻你会突然觉得，所有在外面的委屈和疲惫，都被门缝里探出的那个毛茸茸的小脑袋轻轻接住了。`,
    extra: `## 写给未来的约定\n\n我常常在想，如果时间能走慢一点就好了。趁着它还年轻，趁着阳光还暖，我想多拍几张它打盹的侧脸，多陪它玩一会儿逗猫棒，把每一次呼噜声都认真记在心里。`,
    extra2: `## 后来我才明白\n\n所谓治愈，从来不是某个惊天动地的时刻，而是日复一日的小事叠在一起：清晨窗台上晒太阳的背影，深夜书桌旁陪你加班的呼噜，还有每一次你喊它名字时，那条慢悠悠竖起来回应你的尾巴。`,
  }),
  roast: ({ topic, angle, short }) => ({
    titles: [
      `笑不活了！关于「${short}」，全网铲屎官的评论区简直大型受难现场`,
      `建议严查这届猫咪！「${short}」实录：这班是一天也上不下去了`,
      `人类驯服野生猫科动物？别逗了，看完「${short}」我彻底认清了家庭地位`,
    ],
    summary: `今日份快乐源泉已送达！用「${angle}」打开「${topic}」，建议不要在喝水时阅读，小心笑到喷屏。`,
    sections: [
      `家人们谁懂啊！本来以为养猫能过上“左手撸猫、右手咖啡”的岁月静好生活，结果现实是——每天回家都在上演大型喜剧（兼职家庭保洁）。\n\n今天咱们就借着「${topic}」这个热点，用**${angle}**来好好盘一盘：这届猫主子到底能离谱到什么程度！`,
      `## 一、理想 vs 现实：大型滤镜碎裂现场\n\n刷短视频的时候，别人家的猫：温顺粘人、会按语音按钮、甚至能帮主人拿拖鞋。\n\n而我家的猫在面对「${topic}」时，表现堪称人类早期驯服野生动物失败实录：\n- **眼神里透着三分凉薄、三分讥笑和四分漫不经心**，仿佛在说：“这届两脚兽真难带”。\n- **前一秒还在深情对视**，下一秒直接一个飞踢把水杯送走，现场只留下一脸懵逼的我。\n\n> 友情提示：养猫前先买一份房屋意外险（主要防猫）和一颗足够强大的心脏。`,
      `## 二、网友神评大赏：同一个世界，同一只逆子\n\n为了证明不是我一个人这么卑微，我专门翻了一圈评论区，结果发现大家的悲欢竟然如此相通：\n\n- **@北京李大爷**：我给它买了三百块的智能饮水机，它偏要去喝洗脚水，还喝得贼香。\n- **@上海小橘子**：每次我一坐到电脑前准备加班，它就精准一屁股坐在回车键上，老板以为我在发电报。\n- **@广州摸鱼王**：刚才在「${topic}」上和它讲了半小时道理，它打了个哈欠，然后当场踩了我刚换的被套一脚猫砂。`,
      `## 三、虽然天天吐槽，但还是真香了\n\n嘴上说着“明天就把它挂咸鱼”，结果半夜它只要一钻进被窝踩奶，铲屎官的骨头立马酥了一半，连夜下单三个进口罐头赔罪。\n\n行吧，谁让它长得可爱呢，自己的主子自己宠呗！\n\n**今日吃瓜互动**：你家逆子干过最离谱的一件事是什么？评论区比比看谁家的“赔钱货”更胜一筹！`,
    ],
    prompts: [
      { label: '封面横图 (2.35:1)', text: 'Funny expressive wide shot of a dramatic tuxedo cat sitting inside a cardboard box looking unimpressed while surrounded by expensive unused cat toys, bright playful lighting, --ar 21:9' },
      { label: '正文搞笑配图 (4:3)', text: 'Humorous comic-style photo of an orange cat dramatically knocking a plastic cup off a wooden table with one paw, frozen mid-air, bright crisp studio lighting, --ar 4:3' },
      { label: '表情包结尾图 (1:1)', text: 'Silly close-up fish-eye lens portrait of a grumpy cat staring at the camera with wide eyes, vibrant pastel background, meme aesthetic, --ar 1:1' },
    ],
    mid: `## 铲屎官防崩溃自我修养\n\n遇到猫主子发疯时，请默念三遍口诀：“它只是个毛孩子”、“它是自己花钱请回来的祖宗”、“只要不拆承重墙，一切都好商量”。另外强烈建议家里常备两样神器：一是超长柄粘毛器（出门前急救用），二是十块钱一捆的瓦楞纸抓板——别问为什么，问就是能保住你价值五千块的真皮沙发。`,
    extra: `## 网友神吐槽补充合集\n\n- **@成都火锅不加辣**：自从养了猫，我家的闹钟彻底下岗了，每天早上五点半准时被胖橘用肉垫精准踩在喉咙上叫醒。\n- **@杭州码农小陈**：买了一堆智能喂食器、自动猫砂盆，结果猫最喜欢的还是刚拆封的塑料袋。`,
    extra2: `## 猫主子行为翻译器（仅供参考）\n\n- **把东西推下桌**：“朕在做重力实验，你不懂。”\n- **半夜跑酷**：“这是祖传的夜间巡逻，保护你免受空气的伤害。”\n- **坐在键盘上**：“工作有我重要吗？请回答。”`,
  }),
};

export function shortenTopic(topic: string, max = 18): string {
  const chars = Array.from(topic);
  return chars.length > max ? chars.slice(0, max).join('') + '…' : topic;
}

function adaptImagePrompts(basePrompts: ImagePrompt[], spec: PlatformSpec): ImagePrompt[] {
  return spec.imageSlots.map((slot, idx) => {
    const src = basePrompts[idx] || basePrompts[0];
    const cleaned = (src?.text || 'Editorial cat photography, warm natural light')
      .replace(/--ar\s+\d+:\d+/gi, '')
      .trim()
      .replace(/,\s*$/, '');
    return {
      label: slot.label,
      aspectRatio: slot.aspectRatio,
      width: slot.width,
      height: slot.height,
      isCustomSize: false,
      text: `${cleaned}, ${slot.styleHint}`,
    };
  });
}

function clampTitle(title: string, maxLen: number): string {
  const chars = Array.from(title.trim());
  if (chars.length <= maxLen) return title.trim();
  return `${chars.slice(0, Math.max(8, maxLen - 1)).join('')}…`;
}

function buildSocialOrCardArticle(
  spec: PlatformSpec,
  topic: string,
  angle: string,
  short: string,
  summary: string,
): string {
  const tags = spec.hashtags.join(' ');
  if (spec.id === 'xhs_card' || spec.id === 'douyin_card') {
    return [
      `## 卡片 01｜封面钩子\n\n**${short}** — 别再凭感觉养猫了，3张卡带你抓住「${angle}」最关键的重点。`,
      `## 卡片 02｜核心干货拆解\n\n- **先看信号**：精神、食欲、排泄变化永远比情绪更真实\n- **再调环境**：饮水与猫砂盆分离，留足7天过渡期\n- **避开盲区**：不盲目跟风网红神器，先看配料表与兽医建议`,
      `## 卡片 03｜一图自查 & 互动\n\n> ${summary}\n\n建议先**点赞收藏**防走丢，你家主子有类似情况吗？评论区说说猫咪月龄和现状！`,
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (spec.id === 'douyin_sticker') {
    return [
      `今天刷到「${topic}」，真的被自家小猫精准戳中！`,
      `> 别人养猫是岁月静好，我养猫是「${angle}」现场直播。`,
      `配图第二张准备了透明贴纸感画面，直接拿去当日常晒图封面超合适。你家毛孩子平时最爱干啥？评论区晒出来！`,
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (spec.id === 'weitoutiao') {
    return [
      `聊个养猫人绕不开的话题：**${topic}**。`,
      `很多人一开始都踩过坑，从「${angle}」的角度看，最关键的其实就三点：\n- 别照搬人类习惯，先尊重猫咪天性；\n- 任何饮食或环境调整至少留 7 天过渡；\n- 异常超过 24 小时果断咨询执业兽医。`,
      `说实话，养猫久了才发现，少折腾反而更健康。你赞同吗？评论区聊聊你家主子的情况。`,
      tags,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  // 小红书 / 微信贴图
  return [
    `姐妹们/铲屎官们！整理了一篇关于「${topic}」的**${angle}**实操笔记，建议先码住👇`,
    `## 核心要点清单\n\n- **观察优先**：每天花 2 分钟看进食量、饮水量和猫砂团变化\n- **环境减压**：固定作息，饮水点远离猫砂盆，减少隐形应激\n- **温和调整**：换粮换砂遵循 7 日渐进法，不急于求成\n- **底线提醒**：涉及用药与剂量务必咨询执业兽医`,
    `> ${summary}`,
    `你家猫咪遇到过类似问题吗？评论区报上猫咪品种一起交流～`,
    tags,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export interface ParsedEmotionAngle {
  label: string;
  hook: string;
  psychology: string;
  commentPrompt: string;
  isStructured: boolean;
}

/** 解析来自「一鱼三吃」的结构化情绪切入指令，避免原始标签硬拼接进正文 */
export function parseStructuredAngle(rawAngle: string): ParsedEmotionAngle {
  const text = rawAngle.trim();
  const labelMatch = text.match(/^【([^】]+)】/);
  const hookMatch = text.match(/开篇[^：:]*[：:]「([^」]+)」/);
  const psychMatch = text.match(/(?:心理共鸣点|核心槽点|实用价值)[：:]([^；;]+)/);
  const commentMatch = text.match(/(?:文末互动问句|评论区互动|文末互动)[：:]「([^」]+)」/);
  if (hookMatch || commentMatch) {
    return {
      label: labelMatch?.[1] || '真实养猫视角',
      hook: hookMatch?.[1]?.trim() || '',
      psychology: psychMatch?.[1]?.trim() || '',
      commentPrompt: commentMatch?.[1]?.trim() || '',
      isStructured: true,
    };
  }
  return {
    label: text,
    hook: '',
    psychology: '',
    commentPrompt: '',
    isStructured: false,
  };
}

/** 零密钥本地引擎：按所选平台与参数即时生成完整内容全案 */
export function generateZeroKeyDraft(params: GenerateParams): DraftContent {
  const { tone, wordCount } = params;
  const spec = getPlatformSpec(params.platform);
  const topic = params.topic.trim() || '科学养猫日常避坑';
  const rawAngle = params.angle.trim() || TONE_META[tone].defaultAngle;
  const parsedAngle = parseStructuredAngle(rawAngle);
  const angle = parsedAngle.isStructured ? parsedAngle.label : rawAngle;
  const short = shortenTopic(topic, spec.titleMaxLen <= 22 ? 12 : 18);
  const tpl = BUILDERS[tone]({ topic, angle, short });
  const imagePrompts = adaptImagePrompts(tpl.prompts, spec);
  const cat = params.catProfile;
  const coCats = (params.coCats || []).filter((c) => c.id !== cat?.id);
  const arcMeta = getNarrativeArcMeta(params.narrativeArc);
  const ad = params.sponsoredBrief;
  const multiCatBlock =
    cat && coCats.length > 0
      ? `> **多猫家庭现场对手戏**：家里不止有${cat.breed}「${cat.name}」（${cat.personality}），还有同屋搭档${coCats
          .map((c) => `${c.age}${c.breed}「${c.name}」（${c.personality}）`)
          .join('与')}。每次碰到「${short}」这种场面，两只小家伙一个在前面试探整活、一个在旁边歪头围观争宠，戏剧张力直接拉满。`
      : '';
  if (cat && coCats.length > 0 && imagePrompts[0] && coCats[0]?.visualPrompt) {
    imagePrompts[0] = {
      ...imagePrompts[0],
      text: `${imagePrompts[0].text}, interacting together with ${coCats[0].visualPrompt} in the same cozy frame`,
    };
  }
  const sponsorBlock =
    ad?.enabled && ad.brand.trim()
      ? `\n\n> **近期自用体验补充**：后台不少朋友问到日常搭配，我最近给主子换着吃的是「${ad.brand.trim()}」，主要看中它「${ad.sellingPoints.trim() || '配方干净透明、适口性稳'}」，用下来确实省心不少。${ad.cta?.trim() ? `（${ad.cta.trim()}）` : ''}`
      : '';
  const summaryWithCat = cat
    ? `结合我家${cat.age}${cat.breed}「${cat.name}」${coCats.length > 0 ? `与搭档「${coCats.map((c) => c.name).join('、')}」` : ''}的真实经历：${tpl.summary}`
    : tpl.summary;

  if (spec.category !== 'article') {
    const titles = tpl.titles.map((t) => clampTitle(t, spec.titleMaxLen));
    let article = `${buildSocialOrCardArticle(spec, topic, angle, short, summaryWithCat)}${sponsorBlock}`;
    if (multiCatBlock) {
      article = `${multiCatBlock}\n\n${article}`;
    }
    if (arcMeta.id !== 'default') {
      const opening = arcMeta.zeroKeyOpeningPrefix(short);
      if (opening) article = `${opening}\n\n${article}`;
    }
    if (parsedAngle.isStructured) {
      const parts: string[] = [];
      if (parsedAngle.hook) parts.push(parsedAngle.hook);
      parts.push(article);
      if (parsedAngle.commentPrompt) parts.push(`**评论区聊聊**：${parsedAngle.commentPrompt}`);
      article = parts.join('\n\n');
    }
    return { titles, summary: summaryWithCat, article, imagePrompts };
  }

  const sections = [...tpl.sections];
  if (arcMeta.id !== 'default') {
    const opening = arcMeta.zeroKeyOpeningPrefix(short);
    if (opening) sections[0] = `${opening}\n\n${sections[0]}`;
    if (arcMeta.zeroKeyTwistBridge && sections.length >= 2) {
      sections.splice(Math.max(1, sections.length - 1), 0, arcMeta.zeroKeyTwistBridge);
    }
  }
  if (multiCatBlock) {
    sections.splice(1, 0, multiCatBlock);
  }
  if (parsedAngle.isStructured) {
    if (parsedAngle.hook) {
      sections[0] = `${parsedAngle.hook}\n\n${sections[0]}`;
    }
    if (parsedAngle.psychology && sections.length >= 2) {
      sections[1] = `${sections[1]}\n\n> **说到底**：${parsedAngle.psychology}`;
    }
    if (parsedAngle.commentPrompt && sections.length >= 1) {
      sections[sections.length - 1] = `${sections[sections.length - 1].replace(/\*\*今日(?:吃瓜)?互动\*\*：[\s\S]*$/, '').trim()}\n\n**今日互动**：${parsedAngle.commentPrompt}`;
    }
  }
  if (cat) {
    sections[0] = `先交代一下背景：我家${cat.breed}「${cat.name}」（${cat.age}，${cat.personality}）前阵子也碰到过类似情况。\n\n${sections[0]}`;
  }
  if (sponsorBlock) {
    sections.splice(Math.max(1, sections.length - 1), 0, sponsorBlock.trim());
  }
  if (spec.id === 'zhihu') {
    sections.unshift(`> **先说结论**：针对「${topic}」，从${angle}出发，最稳妥的做法是先排查环境应激与饮食结构，再结合 72 小时日常记录做温和调整。`);
  }
  const extras: string[] = [];
  if (wordCount >= 1500) extras.push(tpl.mid);
  if (wordCount >= 1800) extras.push(tpl.extra);
  if (wordCount >= 2000) extras.push(tpl.extra2);
  // 扩展段落统一插在收尾小节之前
  sections.splice(sections.length - 1, 0, ...extras);
  if (spec.hashtags.length > 0) {
    sections.push(spec.hashtags.join(' '));
  }

  return {
    titles: tpl.titles.map((t) => clampTitle(t, spec.titleMaxLen)),
    summary: summaryWithCat,
    article: sections.join('\n\n'),
    imagePrompts,
  };
}
