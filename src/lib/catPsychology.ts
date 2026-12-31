import { applyCatVisualToPrompt } from './prompt';
import { getPlatformSpec, type PlatformId } from './platforms';
import type { CatProfile, DraftContent, ImagePrompt } from '../types';

export type CatPsychologyDraftMode = 'cat_pov' | 'contrast';

export interface CatBehaviorPreset {
  id: string;
  shortLabel: string;
  behavior: string;
  humanMisread: string;
  realPsychology: string;
  catMonologue: (catName: string) => string;
  careTip: string;
  visualScene: string;
}

export interface CatBehaviorInsight {
  behavior: string;
  catName: string;
  humanMisread: string;
  realPsychology: string;
  catMonologue: string;
  careTip: string;
  visualScene: string;
}

export const CAT_BEHAVIOR_PRESETS: CatBehaviorPreset[] = [
  {
    id: 'door_scratch',
    shortLabel: '回家先抓板',
    behavior: '下班推开门，它不直接扑过来，而是冲到猫抓板上疯狂抓两下再伸个大懒腰',
    humanMisread: '白养了！等了一天看见我回来，居然眼里只有那块十块钱的破纸板，连正眼都不瞧我一下。',
    realPsychology:
      '猫在极度兴奋时会通过“抓挠留味 + 拉伸肌肉”释放激动情绪，避免自己太失态；那不是冷漠，而是它憋了一整天的最高规格欢迎仪式。',
    catMonologue: (name) =>
      `听见电梯门响我就醒了！不行，${name}是一只有体面的猫，直接扑上去太掉价了……我先使劲抓两下抓板把开心忍住，两脚兽你倒是快点蹲下来摸我下巴啊！`,
    careTip: '别急着走开，顺势蹲在抓板旁轻声叫它名字并摸摸下巴，它会立刻竖起尾巴贴过来蹭你。',
    visualScene: 'stretching happily on a sisal scratching post right beside the apartment entrance door at dusk',
  },
  {
    id: 'bathroom_guard',
    shortLabel: '上厕所挠门',
    behavior: '只要一关卫生间门，它就在门外疯狂挠门喵喵叫，放进来又只是端坐在脚边盯着看',
    humanMisread: '一点隐私都不给！每天上个厕所像被教导主任查岗，难道怕我在里面偷吃背着它的罐头？',
    realPsychology:
      '在猫咪的野外本能里，排泄和洗浴是最脆弱、最容易遭偷袭的时刻；封闭门切断了它的视线巡逻，它守在脚边是在替手无寸铁的你“放哨护法”。',
    catMonologue: (name) =>
      `这笨蛋两脚兽又把自己关进那个到处是水的小黑屋了！里面那么滑、还没有逃生出口，万一掉进水里怎么办？快开门，本保镖${name}必须亲自坐镇盯着才放心！`,
    careTip: '独居在家的卫生间门不妨留条猫能钻进来的小缝，拍拍它脑袋说句“谢谢保护”，它会非常受用。',
    visualScene: 'sitting attentively outside a slightly ajar bathroom door on warm wooden floor, guarding its owner',
  },
  {
    id: 'midnight_zoomies',
    shortLabel: '凌晨三点跑酷',
    behavior: '白天睡得像猪怎么叫都不醒，一到凌晨三点准时在客厅和卧室之间百米冲刺跑酷',
    humanMisread: '这逆子绝对是趁我睡着在屋里做法事，精准卡着我深度睡眠的点踩肚子起飞！',
    realPsychology:
      '家猫保留了晨昏捕猎的生物钟，加上白天独处睡眠过长、傍晚缺少高强度追逐释放，积攒的捕猎多巴胺只能在凌晨爆发。',
    catMonologue: (name) =>
      `白天家里静悄悄的连个说话的人都没有，我只好一直睡一直睡等你回来……现在${name}充满电啦！刚刚沙发底下有个黑影晃了一下，我帮你巡逻抓了一晚上空气怪兽，怎么还不夸我？`,
    careTip: '睡前 1 小时用逗猫棒按“追逐—扑咬—抓获—喂一顿湿粮/冻干”走完捕猎闭环，90% 的夜跑会自然入睡。',
    visualScene: 'mid-leap sprinting playfully across a moonlit cozy living room sofa with bright dilated eyes',
  },
  {
    id: 'love_bite',
    shortLabel: '摸着突然咬一口',
    behavior: '明明摸得呼噜震天响，突然回头抱住你的手轻咬一口，咬完又心虚地舔两下',
    humanMisread: '翻脸比翻书还快！前一秒还在营业撒娇，下一秒直接恩将仇报动嘴，渣猫实锤。',
    realPsychology:
      '这是典型的“抚摸过载（Petting-induced aggression）”或爱的轻啃：猫咪毛囊触觉极其敏锐，长时间顺毛会让神经从舒服变成酥麻过载，轻咬不破皮加上立刻舔舐，是它在说“太刺激啦停一下，但我不是故意凶你”。',
    catMonologue: (name) =>
      `呼噜呼噜……哎呀停停停，再摸下去毛都要炸电花了！我又不会说人话，只能拿牙轻轻卡你一下喊暂停——嘶，没咬疼你吧？${name}给你舔舔赔个礼，下次看我甩尾巴就收手懂不懂嘛。`,
    careTip: '每次抚摸采用“摸 5 秒停 2 秒”法则，一旦看到尾巴尖开始烦躁拍打地面或耳朵后压就主动停手。',
    visualScene: 'gently holding a human hand with soft paws and giving a tiny apologetic lick, warm indoor light',
  },
  {
    id: 'silent_company',
    shortLabel: '难过时默默贴着',
    behavior: '平时叫它十声都懒得理，但每当你情绪崩溃或沉默发呆时，它会一声不吭走过来贴着你趴下',
    humanMisread: '平时高冷得像合租室友，今天怎么突然转性不捣乱了？',
    realPsychology:
      '猫咪对熟人的呼吸频率、肢体僵硬度与微表情极其敏感；当它察觉你气场低落时，会主动收起玩闹，用体温贴靠与低频呼噜声（25–150Hz）帮你平复神经焦虑。',
    catMonologue: (name) =>
      `你今天回家走路怎么没声音，脸上的水珠怎么掉个不停呀……${name}听不懂你们大人的烦心事，也没法帮你赚钱，那我就把最暖和的肚皮借你靠一会儿吧，有我在呢。`,
    careTip: '不用强行逗它，轻轻把手搭在它背上感受平稳的呼噜震动，对人猫双方都是最好的情绪安抚。',
    visualScene: 'curled up quietly pressed against its owner knee on a sofa in soft golden evening lamp light',
  },
  {
    id: 'box_obsession',
    shortLabel: '不睡猫窝挤纸箱',
    behavior: '花几百块买的羊羔绒豪华猫窝碰都不碰，拆完快递留下的破纸箱小得装不下还要硬把屁股塞进去',
    humanMisread: '天生没福气享清福！贵的全部闲置落灰，非要睡得像个捡破烂的小可怜。',
    realPsychology:
      '四周有遮挡的狭小纸箱能提供“背后无盲区”的绝对领地安全感，同时瓦楞纸保温隔热且保留了家里熟悉的快递与主人气味，能让猫咪压力荷尔蒙迅速下降。',
    catMonologue: (name) =>
      `那个软趴趴的大窝四面漏风，还有股陌生的工厂味！哪有这个纸箱子好——四面环抱严丝合缝，只要${name}缩紧一点，全宇宙谁也偷袭不了我，这才叫顶级安全感别墅！`,
    careTip: '把新猫窝放进大一号的旧纸箱里，或垫一件你穿过的旧 T 恤，接纳率会瞬间翻倍。',
    visualScene: 'chubby cat hilariously squeezing into a tiny cardboard delivery box next to an untouched luxury cat bed',
  },
  {
    id: 'cup_pusher',
    shortLabel: '慢悠悠推水杯',
    behavior: '跳上桌子先试探着伸出一只爪子，死死盯着你的眼睛，慢悠悠把边缘的杯子或纸巾推下桌',
    humanMisread: '纯属挑衅家庭权威！眼神里写满了“我就推了你能拿我怎样”的嚣张。',
    realPsychology:
      '猫掌肉垫布满精密触觉感受器，拨弄桌面小物件原本是测试“猎物是否还活着”；但后来它发现只要一推杯子，玩手机的你就会立刻弹起来关注它，于是演变成了百试百灵的“召唤两脚兽按钮”。',
    catMonologue: (name) =>
      `盯那个发光小方块盯一晚上了也不看我……行，看${name}按下桌面紧急呼叫器：一厘米、两厘米、啪嗒！看吧，两脚兽果然一秒钟就冲过来抱我了，百发百中！`,
    careTip: '桌上别放易碎品；它推东西时别大呼小叫（否则等于奖励关注），冷静抱开并在它安静时主动陪玩 5 分钟。',
    visualScene: 'mischievously extending one furry paw to nudge a plastic cup at the edge of a wooden desk while making eye contact',
  },
  {
    id: 'litter_floor',
    shortLabel: '猫砂盆外刨地板',
    behavior: '上完厕所不埋砂，反而半只脚跨出盆外，对着光滑的地板和塑料盆壁疯狂刨上三分钟',
    humanMisread: '埋了个寂寞！刨得乒乒乓乓跟装修队凿墙一样，回头一看臭臭还原封不动露在表面。',
    realPsychology:
      '一部分猫是因为猫砂盆偏小转身受限、或猫砂粉尘气味嫌脚脏急着擦爪垫；另一部分地位自信的“老大猫”则是故意不掩盖气味来宣示居家领地主权。',
    catMonologue: (name) =>
      `哎呀这砂粘在趾缝里怪膈应的，我先在干净地板上把爪子擦擦亮！再说了，整个屋子都是本大王${name}的地盘，留点味道怎么了，两脚兽你不是最爱拿小铲子收集我的宝贝吗？`,
    careTip: '检查猫砂盆长度是否达到猫咪体长 1.5 倍，保持砂层厚度 6–8cm，大部分“空刨派”就能恢复正常埋砂。',
    visualScene: 'standing half-out of a clean modern cat litter box enthusiastically scratching the smooth floor tile',
  },
];

function inferCustomBehaviorInsight(rawBehavior: string, catName: string): CatBehaviorInsight {
  const text = rawBehavior.trim();
  const hit = CAT_BEHAVIOR_PRESETS.find(
    (p) =>
      (p.id === 'bathroom_guard' && /厕所|卫生间|洗澡|挠门/.test(text)) ||
      (p.id === 'midnight_zoomies' && /半夜|凌晨|跑酷|冲刺/.test(text)) ||
      (p.id === 'love_bite' && /咬|啃|摸/.test(text)) ||
      (p.id === 'box_obsession' && /纸箱|快递|猫窝/.test(text)) ||
      (p.id === 'cup_pusher' && /推|杯子|桌子/.test(text)) ||
      (p.id === 'litter_floor' && /猫砂|埋屎|刨地板/.test(text)) ||
      (p.id === 'door_scratch' && /抓板|开门|回家/.test(text)) ||
      (p.id === 'silent_company' && /难过|哭|情绪|默默|趴/.test(text)),
  );

  if (hit) {
    return {
      behavior: text,
      catName,
      humanMisread: hit.humanMisread,
      realPsychology: hit.realPsychology,
      catMonologue: hit.catMonologue(catName),
      careTip: hit.careTip,
      visualScene: hit.visualScene,
    };
  }

  return {
    behavior: text || '总是默默跟在身后，你走到哪它就假装路过躺到哪',
    catName,
    humanMisread: `表面看着一脸高冷嫌弃，结果关于「${text || '跟屁虫式粘人'}」这件事比谁都执着，戏精本精。`,
    realPsychology:
      '猫咪表达依恋极少大张旗鼓，把身体留在你的视线半径 1.5 米以内、保持气味与作息同步，就是它把你当成最信任家人的无声告白。',
    catMonologue: `才不是特意跟着你呢，${catName}只是刚好觉得你脚边这块地板今天阳光比较好！不过既然你都低头看我了……那还不快伸手摸摸我的小脑袋？`,
    careTip: '用温和缓慢的眨眼（猫语里的飞吻）回应它的注视，不要突然大声惊吓，让它安心待在你的生活半径里。',
    visualScene: 'lying casually near its owner feet in a sunlit warm living room pretending to be aloof while peeking affectionately',
  };
}

/** 解读任意猫咪迷惑/暖心行为：输出人类误解槽点 + 行为学心理真相 + 猫第一人称内心独白 */
export function translateCatBehavior(
  behaviorOrPresetId: string,
  catProfile?: CatProfile | null,
): CatBehaviorInsight {
  const catName = catProfile?.name?.trim() || '本喵';
  const preset = CAT_BEHAVIOR_PRESETS.find((p) => p.id === behaviorOrPresetId);
  if (preset) {
    return {
      behavior: preset.behavior,
      catName,
      humanMisread: preset.humanMisread,
      realPsychology: preset.realPsychology,
      catMonologue: preset.catMonologue(catName),
      careTip: preset.careTip,
      visualScene: preset.visualScene,
    };
  }
  return inferCustomBehaviorInsight(behaviorOrPresetId, catName);
}

function clampTitle(title: string, maxLen: number): string {
  const chars = Array.from(title.trim());
  if (chars.length <= maxLen) return title.trim();
  return `${chars.slice(0, Math.max(8, maxLen - 1)).join('')}…`;
}

function buildPromptsForInsight(
  insight: CatBehaviorInsight,
  platform: PlatformId,
  catProfile?: CatProfile | null,
): ImagePrompt[] {
  const spec = getPlatformSpec(platform);
  const rawScenes = [
    `Cinematic warm editorial photo of a cat ${insight.visualScene}, natural home lighting, shallow depth of field, text-free`,
    `Expressive close-up portrait of a domestic cat looking into camera with soulful eyes, cozy warm home bokeh, authentic emotional mood`,
    `Heartwarming lifestyle shot of human hand gently petting a relaxed purring cat on a soft sofa blanket, golden hour glow`,
  ];

  return spec.imageSlots.map((slot, idx) => {
    const base = applyCatVisualToPrompt(rawScenes[idx] || rawScenes[0], catProfile?.visualPrompt);
    return {
      label: slot.label,
      aspectRatio: slot.aspectRatio,
      width: slot.width,
      height: slot.height,
      isCustomSize: false,
      text: `${base}, ${slot.styleHint}`,
    };
  });
}

/** 将猫语心理解读一键扩写为完整可发布草稿（支持「小猫第一人称独白稿」与「先吐槽后破防反差稿」） */
export function buildCatPsychologyDraft(
  insight: CatBehaviorInsight,
  mode: CatPsychologyDraftMode,
  platform: PlatformId,
  catProfile?: CatProfile | null,
): DraftContent {
  const spec = getPlatformSpec(platform);
  const shortBehavior =
    insight.behavior.length > 14 ? `${insight.behavior.slice(0, 14)}…` : insight.behavior;
  const catIntro = catProfile
    ? `我叫「${catProfile.name}」，是一只${catProfile.age}的${catProfile.breed}（我妈总说我${catProfile.personality}）`
    : `我是一只住在人类家里的全职小猫`;
  const ownerCatDesc = catProfile
    ? `我家${catProfile.age}${catProfile.breed}「${catProfile.name}」`
    : '我家那只毛孩子';
  const tags = spec.hashtags.length > 0 ? `\n\n${spec.hashtags.join(' ')}` : '';
  const imagePrompts = buildPromptsForInsight(insight, platform, catProfile);

  if (mode === 'cat_pov') {
    const titles = [
      `小猫内心独白｜别再误会我「${shortBehavior}」了，笨蛋两脚兽`,
      `猫视角自白：每次我「${shortBehavior}」，其实是在偷偷说爱你`,
      `如果小猫会发朋友圈：关于「${shortBehavior}」，我有话要辩解！`,
    ].map((t) => clampTitle(t, spec.titleMaxLen));

    const summary = `以小猫第一人称视角还原「${shortBehavior}」背后的傲娇槽点与柔软真心，好笑又好哭。`;

    const article = [
      `大家好，${catIntro}。今天趁我家两脚兽去上班没锁电脑，我必须用肉垫敲几个字，替自己申诉一下！`,
      `事情是这样的：最近每次我**${insight.behavior}**，我家两脚兽就会露出一副匪夷所思的表情，甚至还在朋友圈吐槽我：“${insight.humanMisread}”`,
      `## 01｜人类的脑洞，有时候真的太大了\n\n看到这条吐槽的时候，我气得当场多吃了半碗猫粮。\n\n> “${insight.catMonologue}”\n\n你们人类总觉得小猫心思难猜、高冷又叛逆，但其实我每天的日程表简单得要命：早上晒太阳等你睡醒，白天守着空荡荡的客厅听电梯声，晚上跟在你脚边巡逻。`,
      `## 02｜藏在怪癖里的猫语真相\n\n如果硬要用你们人类的科学语言来翻译，事情其实是这样的：\n\n- **表面上的迷惑行为**：${insight.behavior}\n- **我真正想表达的心思**：${insight.realPsychology}\n- **最希望你给我的回应**：${insight.careTip}`,
      `## 03｜下次别再凶我啦\n\n我不会说人类那些肉麻的漂亮话，浑身上下只有一身毛、四只肉垫和十几年不算太长的时间。所以我只能用这些笨拙的小动作，一遍遍确认你还在我身边。\n\n好啦，听见楼下门禁响了，我得赶紧跳下桌子装睡去了！\n\n**替所有小猫问一句**：你家毛孩子平时也有这种让你误会过的“奇怪小习惯”吗？评论区报上它的名字和迷惑行为，本喵今晚在线帮你们翻译！${tags}`,
    ].join('\n\n');

    return { titles, summary, article, imagePrompts };
  }

  // mode === 'contrast'：先吐槽逆子槽点，后揭开心理真相温柔破防
  const titles = [
    `笑完突然心软：原来猫咪「${shortBehavior}」，根本不是在气你`,
    `以前总吐槽主子「${shortBehavior}」，知道真相后我连夜开了罐头`,
    `养猫人必看｜猫咪「${shortBehavior}」的真实心理，看完彻底破防`,
  ].map((t) => clampTitle(t, spec.titleMaxLen));

  const summary = `前半段笑出眼泪、后半段瞬间心软：拆解猫咪「${shortBehavior}」背后的真实依恋心理与正确回应方式。`;

  const article = [
    `养猫久了真的会怀疑，家里请回来的到底是个毛绒天使，还是个每天换着花样整活的喜剧演员。\n\n就拿${ownerCatDesc}来说，雷打不动的一个名场面就是：**${insight.behavior}**。`,
    `## 一、大型滤镜碎裂现场：铲屎官的第一反应\n\n讲真，刚开始遇到这事的时候，我的内心戏跟全网 99% 的冤种铲屎官一模一样：\n\n> ${insight.humanMisread}\n\n每次看着它那副理直气壮的小表情，嘴上都忍不住念叨两句“这小没良心的”，甚至怀疑自己在家里是不是纯属一个全自动添粮铲屎工具人。`,
    `## 二、直到查完行为学真相，我突然沉默了\n\n后来专门去翻了猫咪行为学资料才发现，我们习以为常的吐槽，居然把小猫的一片真心彻底读反了：\n\n**${insight.realPsychology}**\n\n如果把它的动作翻译成小猫自己的内心独白，大概是这样的：\n\n> “${insight.catMonologue}”`,
    `## 三、读懂它之后，你可以这样回应\n\n原来小猫从来不是不懂爱，只是它们的爱意太含蓄、太别扭，全藏在这些让人哭笑不得的生活细节里。\n\n下次再遇到它这样，别急着嫌弃，试试这样做：\n- **${insight.careTip}**\n- 给它一个缓慢眨眼或轻声回应，让它知道你接住了它的信号。\n\n**今日互动**：你家猫主子平时最爱干哪件“看似离谱、其实超戳心”的事？评论区晒出你家逆子的名字和名场面，看看有多少同款小猫！${tags}`,
  ].join('\n\n');

  return { titles, summary, article, imagePrompts };
}
