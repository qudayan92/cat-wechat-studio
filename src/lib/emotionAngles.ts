import type { LiveEmotionType, LiveHotspotItem } from './liveHotspotsApi';
import type { PlatformId } from './platforms';
import type { Tone } from '../types';

export interface EmotionAnglePlan {
  id: string;
  emotion: LiveEmotionType;
  label: '治愈温度' | '真实槽点' | '痛点干货';
  headline: string;
  hook: string;
  psychology: string;
  commentPrompt: string;
  angleBrief: string;
  platform: PlatformId;
  tone: Tone;
  aiGenerated?: boolean;
}

interface SceneProfile {
  key: string;
  warm: {
    headline: (subject: string) => string;
    hook: string;
    psychology: string;
    commentPrompt: string;
  };
  roast: {
    headline: (subject: string) => string;
    hook: string;
    psychology: string;
    commentPrompt: string;
  };
  insight: {
    headline: (subject: string) => string;
    hook: string;
    psychology: string;
    commentPrompt: string;
  };
}

function cleanSubject(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/【[^】]{1,16}】/g, '')
    .replace(/#[^#\s]{1,20}#?/g, '')
    .replace(/[!?！？。…]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 18) return cleaned || '这只小猫';
  return `${cleaned.slice(0, 18)}…`;
}

function detectSceneProfile(text: string): SceneProfile {
  if (/救|流浪|收养|领养|小奶猫|路边|捡/.test(text)) {
    return {
      key: 'rescue',
      warm: {
        headline: (s) => `从「${s}」看哭无数人：被偏爱过的小猫，连眼神都会发光`,
        hook: '你以为是你随手给了它一个家，其实从它第一次把肚皮亮给你的那一刻起，被悄悄治愈的是你自己。',
        psychology: '触发“双向救赎”与“善意被看见”的深层共情，极易引发读者转发与分享自家捡猫经历。',
        commentPrompt: '你家毛孩子是怎么来到你身边的？评论区晒出它刚回家 vs 现在的对比故事吧。',
      },
      roast: {
        headline: (s) => `笑死！看完「${s}」才懂：刚捡回来装可怜，吃饱喝足秒变家庭一霸`,
        hook: '刚抱回家那三天夹着尾巴一声不吭，三个月后半夜踩我胸口催放粮，这哪是流浪猫，这是来讨债的祖宗。',
        psychology: '用“前后反差感”消解严肃沉重，戳中领养党“刚来楚楚可怜、熟了嚣张跋扈”的集体记忆。',
        commentPrompt: '你家猫刚进门装得多乖，熟了之后有多嚣张？来评论区比比谁家反转最离谱！',
      },
      insight: {
        headline: (s) => `刷到「${s}」别盲目冲动：新手带流浪猫回家，最关键的 72 小时隔离清单`,
        hook: '心软把路边小猫抱回家很暖，但如果忽略了第一步隔离和驱虫，老猫和新猫可能一起遭罪。',
        psychology: '把热点带来的“想养/想救”情绪冲动转化为实用安全感，干货收藏率极高。',
        commentPrompt: '你第一次带流浪猫回家时，最手忙脚乱的是哪一步？聊聊帮新手避避坑。',
      },
    };
  }

  if (/长大|时间过得|变老|妈妈|宝宝|几年|回忆|一家/.test(text)) {
    return {
      key: 'growth',
      warm: {
        headline: (s) => `看到「${s}」瞬间破防：它只有十几年，却把全部时间都用来等你回家`,
        hook: '翻到三年前单手就能托住的小毛团，再看看脚边呼呼大睡的圆润大猫，才突然意识到时间真的跑太快了。',
        psychology: '直击养猫人最柔软的“陪伴倒计时”心理，唤起珍惜当下与记录日常的强烈情绪共鸣。',
        commentPrompt: '翻出相册里你家猫第一张照片，现在的它还像小时候那样粘你吗？',
      },
      roast: {
        headline: (s) => `关于「${s}」的残酷真相：小时候像天使，长大后除了饭点根本不认识我`,
        hook: '小时候离了我一步就喵喵叫，现在长到十二斤，摸两下就甩尾巴嫌我烦，原来猫也会经历青春期叛逆。',
        psychology: '精准戳中“养娃式失落 + 傲娇反差”，用自嘲语气拉满评论区共鸣。',
        commentPrompt: '你家猫长大后最大的变化是什么？是越来越粘人，还是越来越像个高冷室友？',
      },
      insight: {
        headline: (s) => `刷完「${s}」心里一紧：猫咪 7 岁进入熟龄期，这 4 项体检指标别等生病才查`,
        hook: '猫咪太能忍痛了，等肉眼看出精神不好往往已经晚了一步；真正爱它，是把陪伴落到每年的科学预防里。',
        psychology: '承接“怕它变老”的隐性焦虑，给出清晰可执行的体检与饮食照护动作，建立专业信任。',
        commentPrompt: '你家猫今年几岁啦？每年体检你最关注哪一项指标？',
      },
    };
  }

  if (/拆家|跑酷|偷吃|咬|哈气|打架|凶|弊端|苦相|高智商|拿捏|戏精|逆子|反差/.test(text)) {
    return {
      key: 'roast_behavior',
      warm: {
        headline: (s) => `别光笑「${s}」：那些看似离谱的拆家与粘人，其实是它在用自己的方式找你`,
        hook: '白天你上班十个小时，它守着空荡荡的房间睡了又醒；晚上那场鸡飞狗跳的跑酷，说白了只是想让你多看它一眼。',
        psychology: '在全网都在吐槽的节点反手给出“读懂猫咪内心”的温柔反转，最容易打出高点赞高转发。',
        commentPrompt: '你家逆子做过哪件让你气到想笑、最后又忍不住心软的事？',
      },
      roast: {
        headline: (s) => `看完「${s}」血压飙升：养猫前以为收获毛绒天使，养猫后每天在给逆子善后`,
        hook: '凌晨三点精准起跳踩肚子、刚换完猫砂就当面拉臭臭，这群毛茸茸的小东西绝对是带着剧本来的。',
        psychology: '高频生活槽点 + 铲屎官卑微自嘲，天然自带“评论区比惨大会”传播基因。',
        commentPrompt: '快来说说你家猫干过最离谱的“逆子名场面”，今天评论区谁最惨谁赢！',
      },
      insight: {
        headline: (s) => `刷到「${s}」先别急着骂：猫咪反复拆家/哈气背后，多半是这 3 个环境需求没满足`,
        hook: '猫从来不会无缘无故报复主人，90% 的“逆子行为”其实都是精力过剩、领地焦虑或压力信号。',
        psychology: '从吐槽现场无缝切入行为学解法，帮焦头烂额的铲屎官找到立即可用的改善方法。',
        commentPrompt: '你家猫最让你头疼的行为习惯是哪一个？打在评论区，一起拆解对策。',
      },
    };
  }

  return {
    key: 'daily_bond',
    warm: {
      headline: (s) => `刷到「${s}」突然被治愈：成年人的情绪崩塌，往往是被一只小猫轻轻接住的`,
      hook: '推开门那一刻，听见爪子哒哒哒跑向门口的声音，外面世界所有的委屈和内耗好像瞬间就静音了。',
      psychology: '切中都市打工人“孤独感 + 无条件陪伴”的情绪刚需，温和有温度、完读率高。',
      commentPrompt: '哪一个瞬间，让你觉得“还好家里有这只小猫”？评论区分享你的治愈时刻。',
    },
    roast: {
      headline: (s) => `被「${s}」戳穿了：别看朋友圈晒猫岁月静好，背地里全是粘毛滚筒和卑微铲屎`,
      hook: '外人看我养猫精致又治愈，只有我家猫知道我每天跪在沙发底下掏猫砂、吃顿饭还要防着它伸爪子的狼狈。',
      psychology: '打破滤镜的真实生活槽点，既好笑又接地气，极大拉近创作者与读者的距离。',
      commentPrompt: '养猫前后你最大的反差是什么？评论区晒出你的“真实铲屎官日常”！',
    },
    insight: {
      headline: (s) => `从「${s}」聊起：想把猫养得粘人又健康，老铲屎官都在默默坚持的 4 个细节`,
      hook: '好性格、好体质的“天使猫”从来不是纯靠运气抽盲盒，日常喂养和互动节奏里的细节才是关键。',
      psychology: '用高热度猫宠话题做钩子，自然过渡到可复用的科学养猫清单，兼顾传播与涨粉留存。',
      commentPrompt: '你觉得养猫之后，哪一个小习惯让猫和你的关系明显变好了？',
    },
  };
}

/** 零 Key 本地猫宠爆款情绪深挖引擎：将任意实时爆款拆解为「治愈温度 / 真实槽点 / 痛点干货」一鱼三吃方案 */
export function buildLocalEmotionAngles(item: Pick<LiveHotspotItem, 'id' | 'rawTitle' | 'topic' | 'emotion'>): EmotionAnglePlan[] {
  const sourceTitle = (item.rawTitle || item.topic || '').trim();
  const subject = cleanSubject(sourceTitle);
  const profile = detectSceneProfile(sourceTitle);

  const warmHeadline = profile.warm.headline(subject);
  const roastHeadline = profile.roast.headline(subject);
  const insightHeadline = profile.insight.headline(subject);

  const plans: EmotionAnglePlan[] = [
    {
      id: `${item.id}_warm`,
      emotion: 'warm',
      label: '治愈温度',
      headline: warmHeadline,
      hook: profile.warm.hook,
      psychology: profile.warm.psychology,
      commentPrompt: profile.warm.commentPrompt,
      angleBrief: `【治愈温度切入】开篇情绪钩子：「${profile.warm.hook}」；心理共鸣点：${profile.warm.psychology}；文末互动问句：「${profile.warm.commentPrompt}」`,
      platform: 'wechat',
      tone: 'story',
    },
    {
      id: `${item.id}_roast`,
      emotion: 'roast',
      label: '真实槽点',
      headline: roastHeadline,
      hook: profile.roast.hook,
      psychology: profile.roast.psychology,
      commentPrompt: profile.roast.commentPrompt,
      angleBrief: `【真实槽点切入】开篇反差钩子：「${profile.roast.hook}」；核心槽点：${profile.roast.psychology}；评论区互动：「${profile.roast.commentPrompt}」`,
      platform: 'xiaohongshu',
      tone: 'roast',
    },
    {
      id: `${item.id}_insight`,
      emotion: 'insight',
      label: '痛点干货',
      headline: insightHeadline,
      hook: profile.insight.hook,
      psychology: profile.insight.psychology,
      commentPrompt: profile.insight.commentPrompt,
      angleBrief: `【痛点干货切入】开篇共情钩子：「${profile.insight.hook}」；实用价值：${profile.insight.psychology}；文末互动：「${profile.insight.commentPrompt}」`,
      platform: 'zhihu',
      tone: 'science',
    },
  ];

  // 将与原爆款最匹配的情绪维度排在第一位，方便用户一眼看到最贴合的切入点
  return plans.sort((a, b) => (a.emotion === item.emotion ? -1 : b.emotion === item.emotion ? 1 : 0));
}

export function mapAiEmotionAnglesToPlans(
  itemId: string,
  rawAngles: Array<{
    emotion: LiveEmotionType;
    headline: string;
    hook: string;
    psychology: string;
    commentPrompt: string;
  }>,
): EmotionAnglePlan[] {
  const metaMap: Record<
    LiveEmotionType,
    { label: '治愈温度' | '真实槽点' | '痛点干货'; platform: PlatformId; tone: Tone }
  > = {
    warm: { label: '治愈温度', platform: 'wechat', tone: 'story' },
    roast: { label: '真实槽点', platform: 'xiaohongshu', tone: 'roast' },
    insight: { label: '痛点干货', platform: 'zhihu', tone: 'science' },
  };
  return rawAngles.map((a, idx) => {
    const m = metaMap[a.emotion] || metaMap.warm;
    return {
      id: `${itemId}_ai_${a.emotion}_${idx}`,
      emotion: a.emotion,
      label: m.label,
      headline: a.headline,
      hook: a.hook,
      psychology: a.psychology || '直击养猫人深层情绪共鸣',
      commentPrompt: a.commentPrompt || '评论区晒出你家猫的同款瞬间吧！',
      angleBrief: `【${m.label}切入】开篇情绪钩子：「${a.hook}」；心理共鸣点：${a.psychology || '直击养猫人情绪'}；文末互动问句：「${a.commentPrompt || '评论区聊聊你家猫吧'}」`,
      platform: m.platform,
      tone: m.tone,
      aiGenerated: true,
    };
  });
}
