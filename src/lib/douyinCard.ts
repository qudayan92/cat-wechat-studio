import type { CatProfile, DouyinCardSpec, DouyinPlayType } from '../types';
import { escapeHtml } from './markdown';

export interface DouyinPlayTypeMeta {
  id: DouyinPlayType;
  label: string;
  officialType: string;
  cardActionHint: string;
  landingHint: string;
}

export const DOUYIN_PLAYTYPES: DouyinPlayTypeMeta[] = [
  {
    id: 'quiz',
    label: '趣味测评',
    officialType: '测评型',
    cardActionHint: '卡面点击首题选项',
    landingHint: '落地页揭晓猫咪性格报告与相处攻略',
  },
  {
    id: 'vote',
    label: '观点投票',
    officialType: '投票型',
    cardActionHint: '卡面直接点击站队投票',
    landingHint: '落地页展示投票占比、阵营观点与实操方案',
  },
  {
    id: 'calculator',
    label: '喂养计算器',
    officialType: '计算型',
    cardActionHint: '卡面点击选择猫咪体重档位',
    landingHint: '落地页精确计算每日喂食克数与需水量',
  },
  {
    id: 'challenge',
    label: '养猫闯关',
    officialType: '挑战 / 刷题型',
    cardActionHint: '卡面限时点击作答首题',
    landingHint: '落地页即时判分、解锁进阶题与避坑解析',
  },
  {
    id: 'fortune',
    label: '今日猫签',
    officialType: '抽签型',
    cardActionHint: '卡面点击触发随机抽签',
    landingHint: '落地页揭晓主子今日心情签文与互动任务',
  },
  {
    id: 'recommend',
    label: '选品匹配',
    officialType: '推荐 / 解析型',
    cardActionHint: '卡面点击选择养猫痛点',
    landingHint: '落地页输出定制筛选标准与避坑清单',
  },
];

export function getDouyinPlayTypeMeta(playType: DouyinPlayType): DouyinPlayTypeMeta {
  return DOUYIN_PLAYTYPES.find((item) => item.id === playType) || DOUYIN_PLAYTYPES[0];
}

/** 按玩法与当前选题/主角猫咪生成符合抖音官方「卡面+落地页」双结构的兴趣卡方案 */
export function createDefaultDouyinCard(
  playType: DouyinPlayType,
  topic?: string,
  cat?: CatProfile | null,
): DouyinCardSpec {
  const catTag = cat ? `（以${cat.breed}「${cat.name}」为原型）` : '';
  const cleanTopic = (topic || '').trim();

  switch (playType) {
    case 'vote':
      return {
        playType: 'vote',
        cardFace: {
          hookTitle: cleanTopic && cleanTopic.length <= 18 ? cleanTopic : '猫半夜跑酷该不该关卧室门？',
          subtitle: `卡面直接点击站队，看看全网铲屎官怎么选${catTag}`,
          ctaLabel: '点击选项投票并查看解析',
          options: [
            {
              id: 'opt_1',
              label: '坚决关门，保命要紧',
              tag: '睡眠派',
              votes: 642,
              resultTitle: '睡眠保卫派（占比领先）',
              resultBody: '规律关门配合睡前放电，其实能让猫咪更快建立“熄灯即休息”的生物钟。',
              tips: ['睡前 30 分钟用逗猫棒高强度消耗体力 15 分钟', '玩完立刻喂一顿小宵夜，触发“捕猎→进食→理毛→睡觉”本能', '门外放一张带主人气味的旧衣服，减少挠门焦虑'],
            },
            {
              id: 'opt_2',
              label: '必须开门，听呼噜才安心',
              tag: '宠溺派',
              votes: 518,
              resultTitle: '人猫同眠派（治愈系）',
              resultBody: '允许进卧室能显著增强猫咪安全感，但需要把夜间互动玩具收起来。',
              tips: ['睡前收走响纸球、铃铛球等高分贝玩具', '床尾放一个专属猫窝，减少半夜踩胸口概率', '被叫醒时坚决装睡不回应，3~5 天即可改掉凌晨讨食习惯'],
            },
            {
              id: 'opt_3',
              label: '看主子心情，它挠门我就投降',
              tag: '卑微派',
              votes: 389,
              resultTitle: '间歇性投降派（最容易被拿捏）',
              resultBody: '“挠门就开门”会让猫咪学会用更持久的抓门来获得奖励，建议统一规则。',
              tips: ['先决定好“开”或“关”，连续坚持 7 天不要动摇', '门缝加装静音防撞条，降低半夜噪音干扰', '自动喂食器设置凌晨 5 点少食加餐，转移注意力'],
            },
          ],
        },
        landingPage: {
          heading: '全网铲屎官站队结果 & 夜间停闹实操',
          intro: '投票只是表态，真正决定你能不能睡整觉的是睡前 30 分钟的作息引导。',
          disclaimer: '互动投票结果仅反映参与用户观点偏好，具体作息调整请结合猫咪性格循序渐进。',
          followCta: '关注账号，更多科学养猫互动卡持续更新',
        },
      };

    case 'calculator':
      return {
        playType: 'calculator',
        cardFace: {
          hookTitle: '猫咪每日精准喂食 & 喝水量计算卡',
          subtitle: `点击你家猫咪当前体重档位，立刻算出克数与需水量${catTag}`,
          ctaLabel: '点击体重档位进入精算落地页',
          options: [
            {
              id: 'w_2',
              label: '2–3 kg（幼猫 / 偏瘦）',
              tag: '轻盈档',
              weightKg: 2.5,
              resultTitle: '2.5kg 猫咪每日推荐配比',
              resultBody: '每日干粮约 40–50g（分 3~4 餐），每日总需水量约 110–150ml。',
              tips: ['幼猫胃容量小，建议少食多餐避免吐粮', '可用 1/3 罐头拌温水补足一半饮水量', '每周称重一次，观察肋骨触感是否适中'],
            },
            {
              id: 'w_4',
              label: '4–5 kg（标准成年猫）',
              tag: '标准档',
              weightKg: 4.5,
              resultTitle: '4.5kg 标准成年猫每日推荐配比',
              resultBody: '每日干粮约 60–75g（分 2~3 餐），每日总需水量约 180–240ml。',
              tips: ['已绝育猫热量需求下降约 20%，建议按体重下限控制', '饮水碗远离猫砂盆至少 1.5 米，换陶瓷宽口碗更爱喝', '每日尿团应有 2~4 个乒乓球到鸡蛋大小'],
            },
            {
              id: 'w_6',
              label: '6 kg+（大骨架 / 易胖猫）',
              tag: '控重档',
              weightKg: 6.5,
              resultTitle: '6.5kg+ 大体型/控重猫每日配比',
              resultBody: '每日干粮约 75–90g（优先高蛋白低碳水），每日需水量约 260–320ml。',
              tips: ['切忌断崖式节食，每周减重不超过当前体重的 1%~2%', '把 1 餐干粮换成高含水主食罐，饱腹感更强且护泌尿', '配合漏食球拉长进食时间，减少暴食呕吐'],
            },
          ],
        },
        landingPage: {
          heading: '每日精准食量与补水方案（含干湿换算）',
          intro: '按每公斤体重 40–60ml 需水量与标准成猫静息热量估算，落地页支持进一步微调体重。',
          disclaimer: '计算结果按常规健康成年猫估算，孕猫、病猫及特殊处方粮请严格遵从执业兽医指导。',
          followCta: '点个关注收藏本卡，换粮或称重时随时打开复算',
        },
      };

    case 'challenge':
      return {
        playType: 'challenge',
        cardFace: {
          hookTitle: '养猫避坑摸底考：第一题你敢盲选吗？',
          subtitle: `猫咪连续 24 小时滴水不进+频繁蹲砂盆却没尿，你第一步该怎么做？${catTag}`,
          ctaLabel: '点击作答解锁判分与进阶 2 题',
          options: [
            {
              id: 'c_1',
              label: 'A. 先喂点益生菌观察两天',
              tag: '常见误区',
              isCorrect: false,
              resultTitle: '答错了！这是高危信号，千万不能等',
              resultBody: '公猫频繁蹲盆无尿高度疑似尿闭，超过 24–48 小时可能引发急性肾衰或膀胱破裂。',
              tips: ['立即送往 24 小时宠物医院导尿排查', '途中切勿用力按压猫咪腹部', '平时多通过湿粮与流动水源预防尿结晶'],
            },
            {
              id: 'c_2',
              label: 'B. 立刻送医院排查尿闭风险',
              tag: '标准答案',
              isCorrect: true,
              resultTitle: '回答正确！+100 分资深铲屎官',
              resultBody: '你抓住了最关键的救命时间窗：频繁蹲盆无尿属于猫科急症，早送医费用和风险都低得多。',
              tips: ['就医时顺手拍下猫砂盆内最近一次尿团大小', '记下猫咪最后一次正常排尿的大致时间', '恢复后坚持每天观察尿团数量与大小'],
            },
            {
              id: 'c_3',
              label: 'C. 强行灌 50ml 温水催尿',
              tag: '危险操作',
              isCorrect: false,
              resultTitle: '答错了！尿道堵塞时强行灌水更危险',
              resultBody: '如果尿道已被结晶堵死，强行灌水会加速膀胱充盈胀痛，还可能引发呛咳。',
              tips: ['先确认是否排尿通畅，未排尿时禁强行灌水', '尽快交由执业兽医做 B 超与导尿处理', '日常骗水应在健康状态下通过主食罐/肉汤完成'],
            },
          ],
        },
        landingPage: {
          heading: '养猫避坑判分解析 & 进阶挑战题',
          intro: '卡面首题只是热身，落地页继续完成 2 道高频养猫急救题，测测你的真实段位。',
          disclaimer: '科普题库仅用于日常养猫风险意识自查，不能替代执业兽医的临床诊断。',
          followCta: '关注账号，每周更新一期猫宠急救与避坑题库',
          extraQuestions: [
            {
              id: 'q2',
              question: '进阶题 1：猫咪换新猫粮拉软便，最稳妥的过渡周期是？',
              options: ['直接全换，饿两天就吃了', '7~10 天按比例渐进混粮', '先喂半片人类止泻药'],
              answerIdx: 1,
              explanation: '猫咪肠道菌群敏感，7~10 天按 25%→50%→75%→100% 过渡最稳妥，严禁擅自喂人类药物。',
            },
            {
              id: 'q3',
              question: '进阶题 2：以下哪种植物/食物对猫咪具有高毒性？',
              options: ['猫草（小麦草）', '百合花与洋葱', '煮熟的纯鸡胸肉'],
              answerIdx: 1,
              explanation: '百合花（含花粉与花瓶水）会导致猫咪急性肾衰竭，洋葱/大蒜会破坏红细胞引发溶血。',
            },
          ],
        },
      };

    case 'fortune':
      return {
        playType: 'fortune',
        cardFace: {
          hookTitle: '点击抽取：今日猫主子心情与互动签',
          subtitle: `点一下抽走今日好运签，看看主子今天想怎么被伺候${catTag}`,
          ctaLabel: '点击任意签筒揭晓今日签文',
          options: [
            {
              id: 'f_1',
              label: '上上签 · 呼噜暴击签',
              tag: '粘人度 MAX',
              resultTitle: '上上签：今日主子允许你吸肚皮 30 秒',
              resultBody: '今天毛孩子情绪格外松弛，是剪指甲、梳浮毛和增进感情的绝佳窗口。',
              tips: ['今日任务：用软梳顺毛梳 3 分钟并奖励 1 颗冻干', '说话音量放轻，顺着下巴到耳后轻轻挠痒', '趁它打盹抓拍一张侧颜照留念'],
            },
            {
              id: 'f_2',
              label: '好运签 · 干饭积极签',
              tag: '胃口拉满',
              resultTitle: '好运签：今日适合解锁“骗水加餐”',
              resultBody: '主子今天对食物兴致高涨，非常适合在主食罐里悄悄多加两勺温水。',
              tips: ['今日任务：主食罐 + 2 勺 38℃ 温水拌成肉汤', '顺便清洗一遍饮水碗内壁的滑腻生物膜', '记录今晚猫砂盆里的尿团是否变大'],
            },
            {
              id: 'f_3',
              label: '逆子签 · 跑酷预警签',
              tag: '精力溢出',
              resultTitle: '跑酷预警签：今晚 11 点可能开启 F1 模式',
              resultBody: '主子今天白天睡太饱，晚上极有可能在客厅上演拆家和百米冲刺。',
              tips: ['今日任务：晚饭前用羽毛逗猫棒陪玩 15 分钟放电', '把桌上的玻璃水杯提前挪到安全位置', '空快递箱别急着扔，留给它当今晚的游乐场'],
            },
          ],
        },
        landingPage: {
          heading: '今日猫签完整解签 & 互动打卡任务',
          intro: '在落地页可以重新摇签，顺手完成一条 3 分钟人猫互动小任务。',
          disclaimer: '抽签结果仅作趣味互动娱乐，祝你和毛孩子今天都开心松弛。',
          followCta: '关注并从抖音侧边栏随时回访，每天抽一张新猫签',
        },
      };

    case 'recommend':
      return {
        playType: 'recommend',
        cardFace: {
          hookTitle: '3 秒匹配：你家猫现在最该换哪类主粮？',
          subtitle: `点击猫咪当下最明显的痛点，直接领筛选标准${catTag}`,
          ctaLabel: '点击痛点获取定制挑选方案',
          options: [
            {
              id: 'r_1',
              label: '经常软便 / 玻璃胃',
              tag: '肠胃敏感',
              resultTitle: '玻璃胃猫咪选粮核心标准',
              resultBody: '优先“单一肉源 + 清晰肉类占比 + 无谷低敏”，避开豆类与不明肉粉堆砌。',
              tips: ['配料表前 3 位优先鲜肉或单一脱水肉（如纯鸡/纯鸭）', '避开豌豆、木薯粉排在前 5 位的高淀粉配方', '换粮严格执行 7~10 天渐进法，不频繁同时换多种零食'],
            },
            {
              id: 'r_2',
              label: '掉毛爆棚 / 毛发干枯',
              tag: '美毛护肤',
              resultTitle: '掉毛干枯期选粮核心标准',
              resultBody: '重点盯紧动物蛋白占比与 Omega-3（深海鱼油/磷虾油）来源是否明确。',
              tips: ['粗蛋白建议 ≥36% 且动物蛋白占比清晰透明', '确认配料含明确深海鱼油/三文鱼油，而非笼统“动物油脂”', '每天用排梳轻梳 3 分钟，比吃一堆美毛膏更管用'],
            },
            {
              id: 'r_3',
              label: '不爱喝水 / 偏胖没精神',
              tag: '补水控重',
              resultTitle: '控重补水型饮食调整方案',
              resultBody: '核心不是只换干粮，而是提升“高蛋白低碳水 + 湿粮补水”比例。',
              tips: ['优先选择碳水化合物估算 <20% 的配方', '每天把一顿干粮换成主食罐头，天然含水量达 75%+', '用定时定量喂食替代自助餐式无限续碗'],
            },
          ],
        },
        landingPage: {
          heading: '个性化猫粮筛选清单 & 配料表排雷指南',
          intro: '不推具体品牌广告，只给你一套拿着配料表就能自己核对的硬核标准。',
          disclaimer: '建议仅作日常选粮维度参考，持续腹泻、呕吐或皮肤病请及时就医。',
          followCta: '关注账号，评论区发你家猫粮配料表帮你一起看',
        },
      };

    case 'quiz':
    default:
      return {
        playType: 'quiz',
        cardFace: {
          hookTitle: cleanTopic && cleanTopic.length <= 18 ? cleanTopic : '测测你家猫是天使猫还是拆家逆子？',
          subtitle: `你刚推开家门，猫咪的第一反应是？点击直接揭晓性格画像${catTag}`,
          ctaLabel: '点击反应查看完整性格报告',
          options: [
            {
              id: 'q_1',
              label: '秒冲到玄关翻肚皮求摸',
              tag: '黏人天使型',
              resultTitle: 'SSR 级「人类幼崽天使猫」',
              resultBody: '它把你当成整个世界的安全港湾，情绪依赖度极高，但也最怕长时间独处。',
              tips: ['每天下班先花 5 分钟专心抚摸回应，再忙家务', '出远门尽量找熟人上门喂养，减少寄养应激', '高粘人猫同样需要固定梳毛与体检陪伴'],
            },
            {
              id: 'q_2',
              label: '高冷瞄一眼，转头去敲空饭碗',
              tag: '干饭大王型',
              resultTitle: '务实派「冷面干饭大王」',
              resultBody: '嘴上嫌弃你，身体却很诚实——只要开罐头的声音一响，瞬间变身小甜猫。',
              tips: ['善用冻干和主食罐做正向脱敏（剪指甲/刷牙超好使）', '控制每日投喂总量，防止中年发福引发关节负担', '换粮前先用 20% 试吃装测适口性与软便情况'],
            },
            {
              id: 'q_3',
              label: '先钻沙发底，半夜突然精准踩奶',
              tag: '闷骚反差型',
              resultTitle: '傲娇系「暗恋型反差小猫」',
              resultBody: '白天社恐保持距离，深夜才会卸下防备偷偷靠近你，慢热但非常长情。',
              tips: ['不要强行抱起或追逐，让它主动走近你更有安全感', '多准备纸箱、高处猫爬架等“安全掩体”', '用缓慢眨眼回应它的对视，这是猫语里的“我信任你”'],
            },
          ],
        },
        landingPage: {
          heading: '你家毛孩子的专属性格报告 & 进阶相处指南',
          intro: '卡面首题定位主性格，落地页为你拆解它的隐藏需求与日常加分动作。',
          disclaimer: '趣味性格测评结果仅作娱乐互动参考，每只小猫都是独一无二的小生命。',
          followCta: '关注账号，把你家主子的测出结果发在评论区晒一晒',
        },
      };
  }
}

export interface DouyinCardValidation {
  passed: boolean;
  checks: { id: string; label: string; ok: boolean; detail: string }[];
}

/** 对照抖音官方兴趣卡规范做专项质检 */
export function validateDouyinCard(card: DouyinCardSpec): DouyinCardValidation {
  const hook = card.cardFace.hookTitle.trim();
  const heading = card.landingPage.heading.trim();
  const hasDualStructure = Boolean(hook && heading && card.landingPage.intro.trim());
  const nonDuplicate = Boolean(hook && heading && hook !== heading);
  const enoughOptions = card.cardFace.options.length >= 2 && card.cardFace.options.every((o) => o.label.trim().length > 0);
  const hasDisclaimer = card.landingPage.disclaimer.trim().length >= 8;

  const checks = [
    {
      id: 'dual',
      label: '双结构完整（卡面+落地页）',
      ok: hasDualStructure,
      detail: hasDualStructure ? '卡面与落地页内容均已完整配置' : '请补全卡面标题、落地页标题及承接说明',
    },
    {
      id: 'dedup',
      label: '卡面与落地页去重',
      ok: nonDuplicate,
      detail: nonDuplicate ? '落地页承接标题与卡面区分清晰' : '落地页标题与卡面完全相同，建议改写为深度承接标题',
    },
    {
      id: 'click_only',
      label: '卡面点击交互规范',
      ok: enoughOptions,
      detail: enoughOptions
        ? `卡面已配置 ${card.cardFace.options.length} 个点击选项，符合信息流轻交互规范`
        : '卡面至少需要 2 个可点击选项',
    },
    {
      id: 'disclaimer',
      label: '合规与免责声明',
      ok: hasDisclaimer,
      detail: hasDisclaimer ? '已附带娱乐/医疗免责声明' : '建议补充免责声明以顺利通过平台审核',
    },
  ];

  return {
    passed: checks.every((c) => c.ok),
    checks,
  };
}

export const DOUYIN_CLI_GUIDE_URL =
  'https://lf3-static.bytednsdoc.com/obj/eden-cn/nuptubqnuhbo/interest-card-cli-installation-guide.md';

/** 一键生成抖音兴趣卡 CLI 安装引导指令（首次需先登录抖音创作者中心 → AI 工坊） */
export function buildDouyinCliInstallPrompt(): string {
  return `参考这个兴趣卡CLI指南做安装以及引导：${DOUYIN_CLI_GUIDE_URL}`;
}

/** 一键生成将本地导出的交互 H5 同步为抖音兴趣卡项目的 Agent/CLI 协作指令 */
export function buildDouyinCliSyncPrompt(card: DouyinCardSpec, accountName: string): string {
  const meta = getDouyinPlayTypeMeta(card.playType);
  const safeName = (card.cardFace.hookTitle || 'douyin-interest-card')
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .slice(0, 36);
  return `请使用已安装的抖音兴趣卡 CLI，仿照我刚导出的本地 H5 文件「${safeName}-兴趣卡H5.html」创建/同步抖音兴趣卡项目：
1. 账号：${accountName || '猫宠创作台'}；玩法类型：${meta.officialType}（${meta.label}）。
2. 严格保留「卡面 + 落地页」双结构：卡面仅使用点击选项触发，点击后进入落地页展示结果与实操要点，信息不重复。
3. 如包含本地配图，请先通过平台上传工具上传为官方 HTTPS 图片地址后再写入卡面和脚本。
4. 同步完成后，请给出抖音创作者中心 AI 工坊项目预览链接，方便我检查并提交审核。`;
}

/** 一键生成可直接粘贴到「抖音创作者中心 → AI 工坊」的标准创作指令 */
export function buildAiWorkshopPrompt(card: DouyinCardSpec, accountName: string): string {
  const meta = getDouyinPlayTypeMeta(card.playType);
  const optLines = card.cardFace.options
    .map(
      (opt, idx) =>
        `  ${idx + 1}. 选项「${opt.label}」→ 跳转落地页展示结果「${opt.resultTitle}」：${opt.resultBody}（实操要点：${opt.tips.join('；')}）`,
    )
    .join('\n');

  const extraQ = card.landingPage.extraQuestions?.length
    ? `\n- 落地页进阶互动题：\n${card.landingPage.extraQuestions
        .map((q, i) => `  ${i + 1}. ${q.question}（选项：${q.options.join(' / ')}；解析：${q.explanation}）`)
        .join('\n')}`
    : '';

  return `请帮我制作一张抖音「兴趣卡」，严格包含【卡面】和【落地页】两个必选部分，且落地页信息不与卡面重复：

【创作账号】：${accountName || '猫宠创作台'}
【官方玩法类型】：${meta.officialType}（${meta.label}）
【卡面设计（信息流首屏，仅用点击类轻交互）】：
- 卡面主标题：${card.cardFace.hookTitle}
- 卡面引导副标：${card.cardFace.subtitle}
- 交互按钮与映射：
${optLines}
- 交互约束：卡面仅通过点击触发，不使用上下左右滑动或长按；点击后平滑进入落地页。

【落地页设计（深度体验承接，不重复卡面）】：
- 落地页标题：${card.landingPage.heading}
- 承接说明：${card.landingPage.intro}${extraQ}
- 底部互动引导：${card.landingPage.followCta}
- 合规免责声明：${card.landingPage.disclaimer}

【视觉与风格要求】：
- 面向猫宠垂类用户，暖橘与奶白轻杂志视觉，高可读性大字，移动端 9:16 竖屏友好，按钮反馈灵敏。`;
}

/** 一键导出单文件可独立运行的交互式 H5（可直接本地体验或交给抖音兴趣卡 CLI 仿照同步） */
export function buildDouyinCardHtml(
  card: DouyinCardSpec,
  accountName: string,
  coverImageUrl?: string,
): string {
  const meta = getDouyinPlayTypeMeta(card.playType);
  const safeJson = JSON.stringify({
    card,
    accountName: accountName || '猫宠创作台',
    playLabel: meta.officialType,
    coverImageUrl: coverImageUrl || '',
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="zh-Hans">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${escapeHtml(card.cardFace.hookTitle)} · 抖音兴趣卡</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; background: #0E1015; color: #F4F4F5; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; display: flex; justify-content: center; padding: 16px; }
    .phone { width: 100%; max-width: 400px; background: linear-gradient(180deg, #1B1D26 0%, #11131A 100%); border: 1px solid rgba(255,255,255,0.12); border-radius: 28px; overflow: hidden; box-shadow: 0 24px 64px rgba(0,0,0,0.45); display: flex; flex-direction: column; }
    .topbar { padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 12px; color: #A1A1AA; }
    .badge { background: rgba(240,138,60,0.18); color: #FAD0AA; padding: 3px 9px; border-radius: 999px; font-weight: 600; font-size: 11px; }
    .body { padding: 20px 18px 24px; flex: 1; }
    .cover { width: 100%; height: 176px; object-fit: cover; border-radius: 18px; margin-bottom: 16px; border: 1px solid rgba(255,255,255,0.1); }
    h1 { margin: 0 0 8px; font-size: 21px; line-height: 1.38; color: #FFFFFF; }
    .sub { margin: 0 0 18px; font-size: 13px; line-height: 1.6; color: #A1A1AA; }
    .opt { width: 100%; text-align: left; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #F4F4F5; padding: 13px 15px; border-radius: 16px; margin-bottom: 10px; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; transition: transform .15s, border-color .15s, background .15s; }
    .opt:hover, .opt:active { transform: scale(0.99); border-color: rgba(240,138,60,0.65); background: rgba(240,138,60,0.14); }
    .tag { font-size: 11px; color: #FAD0AA; background: rgba(240,138,60,0.16); padding: 2px 8px; border-radius: 8px; flex-shrink: 0; margin-left: 8px; }
    .result-card { background: rgba(240,138,60,0.12); border: 1px solid rgba(240,138,60,0.35); border-radius: 18px; padding: 16px; margin-bottom: 14px; }
    .result-title { font-size: 16px; font-weight: 700; color: #FAD0AA; margin: 0 0 8px; }
    .result-body { font-size: 13px; line-height: 1.65; color: #E4E4E7; margin: 0; }
    .tips { list-style: none; padding: 0; margin: 14px 0; }
    .tips li { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; font-size: 13px; line-height: 1.55; color: #E4E4E7; }
    .bar-wrap { margin: 12px 0; }
    .bar-row { margin-bottom: 8px; font-size: 12px; }
    .bar-track { height: 8px; background: rgba(255,255,255,0.08); border-radius: 999px; overflow: hidden; margin-top: 4px; }
    .bar-fill { height: 100%; background: linear-gradient(90deg, #F08A3C, #FAD0AA); border-radius: 999px; }
    .btn { width: 100%; border: 0; background: linear-gradient(135deg, #F08A3C, #DE7224); color: #FFF; font-weight: 600; font-size: 14px; padding: 12px; border-radius: 14px; cursor: pointer; margin-top: 10px; }
    .btn-ghost { width: 100%; border: 1px solid rgba(255,255,255,0.14); background: transparent; color: #D4D4D8; font-size: 13px; padding: 10px; border-radius: 14px; cursor: pointer; margin-top: 8px; }
    .disclaimer { font-size: 11px; color: #71717A; line-height: 1.5; margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.08); }
  </style>
</head>
<body>
  <div class="phone" id="app"></div>
  <script>
    const DATA = ${safeJson};
    const app = document.getElementById('app');
    let selectedId = null;

    function renderFace() {
      const c = DATA.card.cardFace;
      app.innerHTML = \`
        <div class="topbar">
          <span>\${DATA.accountName}</span>
          <span class="badge">卡面 · \${DATA.playLabel}</span>
        </div>
        <div class="body">
          \${DATA.coverImageUrl ? \`<img class="cover" src="\${DATA.coverImageUrl}" alt="cover" />\` : ''}
          <h1>\${c.hookTitle}</h1>
          <p class="sub">\${c.subtitle}</p>
          <div>
            \${c.options.map((o) => \`
              <button class="opt" data-id="\${o.id}">
                <span>\${o.label}</span>
                \${o.tag ? \`<span class="tag">\${o.tag}</span>\` : ''}
              </button>
            \`).join('')}
          </div>
          \${DATA.card.playType === 'fortune' ? '<button class="btn" id="randomDraw">随机抽取今日猫签</button>' : ''}
          <p class="disclaimer">提示：\${c.ctaLabel}（卡面点击即进入落地页完整体验）</p>
        </div>
      \`;
      app.querySelectorAll('.opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedId = btn.getAttribute('data-id');
          renderLanding();
        });
      });
      const drawBtn = document.getElementById('randomDraw');
      if (drawBtn) {
        drawBtn.addEventListener('click', () => {
          const opts = c.options;
          selectedId = opts[Math.floor(Math.random() * opts.length)].id;
          renderLanding();
        });
      }
    }

    function renderLanding() {
      const c = DATA.card;
      const picked = c.cardFace.options.find((o) => o.id === selectedId) || c.cardFace.options[0];
      const totalVotes = c.cardFace.options.reduce((s, o) => s + (o.votes || 100), 0) + 1;
      const voteHtml = c.playType === 'vote' ? \`
        <div class="bar-wrap">
          \${c.cardFace.options.map((o) => {
            const v = (o.votes || 100) + (o.id === picked.id ? 1 : 0);
            const pct = Math.round((v / totalVotes) * 100);
            return \`<div class="bar-row"><div>\${o.label} · <strong>\${pct}%</strong></div><div class="bar-track"><div class="bar-fill" style="width:\${pct}%"></div></div></div>\`;
          }).join('')}
        </div>
      \` : '';

      app.innerHTML = \`
        <div class="topbar">
          <span>\${DATA.accountName}</span>
          <span class="badge">落地页 · 深度体验</span>
        </div>
        <div class="body">
          <h1>\${c.landingPage.heading}</h1>
          <p class="sub">\${c.landingPage.intro}</p>
          <div class="result-card">
            <div class="result-title">\${picked.resultTitle}</div>
            <p class="result-body">\${picked.resultBody}</p>
          </div>
          \${voteHtml}
          <ul class="tips">
            \${picked.tips.map((t, i) => \`<li>\${i + 1}. \${t}</li>\`).join('')}
          </ul>
          <button class="btn" id="ctaBtn">\${c.landingPage.followCta}</button>
          <button class="btn-ghost" id="backBtn">返回卡面重新体验</button>
          <p class="disclaimer">\${c.landingPage.disclaimer}</p>
        </div>
      \`;
      document.getElementById('backBtn').addEventListener('click', renderFace);
      document.getElementById('ctaBtn').addEventListener('click', () => alert('已触发关注/复访引导（发布至抖音兴趣卡后接入原生关注能力）'));
    }

    renderFace();
  </script>
</body>
</html>`;
}
