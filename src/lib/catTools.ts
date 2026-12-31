import { auditArticle, type CustomAuditRules } from './audit';
import { getPlatformSpec, type PlatformId } from './platforms';
import type { DraftContent } from '../types';

/* ==================== 1. 猫粮/罐头配料表成分解析器 ==================== */

export interface IngredientHit {
  name: string;
  level: 'good' | 'warn' | 'bad';
  note: string;
}

export interface IngredientAnalysis {
  productName: string;
  rawList: string[];
  topFive: string[];
  goodHits: IngredientHit[];
  warnHits: IngredientHit[];
  badHits: IngredientHit[];
  score: number;
  verdict: '推荐入手' | '谨慎观察' | '建议避坑';
  summary: string;
}

const GOOD_RULES: Array<{ pattern: RegExp; label: string; note: string }> = [
  { pattern: /鲜鸡肉|鲜鸭肉|鲜牛肉|鲜兔肉|鲜鱼|鲜三文鱼|鲜肉/, label: '鲜肉蛋白', note: '优质动物蛋白来源，适口性与消化率佳' },
  { pattern: /冻干/, label: '冻干工艺', note: '低温保留肉类营养，提升适口性' },
  { pattern: /鸡肝|鸭肝|鸡心|鸭心/, label: '天然内脏', note: '富含天然维生素 A 与微量元素' },
  { pattern: /三文鱼油|深海鱼油|鱼油|南极磷虾/, label: 'Omega-3 鱼油', note: '有助美毛护肤与抗炎' },
  { pattern: /牛磺酸/, label: '牛磺酸', note: '猫咪必需氨基酸，保护视力与心肌' },
  { pattern: /益生菌|布拉迪酵母|果寡糖|甘露寡糖/, label: '肠道益生元/菌', note: '辅助调理猫咪软便与肠道菌群' },
  { pattern: /丝兰/, label: '丝兰提取物', note: '有助于减少粪便异味' },
];

const WARN_RULES: Array<{ pattern: RegExp; label: string; note: string }> = [
  { pattern: /鸡肉粉|鸭肉粉|鱼粉|肉粉/, label: '肉粉蛋白', note: '常见蛋白来源，需核对原料溯源与粗灰分' },
  { pattern: /豌豆|鹰嘴豆|红薯|木薯|马铃薯|淀粉/, label: '植物淀粉/豆类', note: '无谷粮常见成型碳水，占比过高易致软便发胖' },
  { pattern: /瓜尔胶|黄原胶|决明子胶/, label: '增稠胶质', note: '罐头常见增稠剂，肠胃敏感猫需少量试吃' },
  { pattern: /鸡油|鸭油|动物油脂/, label: '动物油脂', note: '需留意表面喷涂是否过油导致黑下巴' },
];

const BAD_RULES: Array<{ pattern: RegExp; label: string; note: string }> = [
  { pattern: /玉米|小麦|大米|糙米|麸质|谷物/, label: '谷物填充', note: '猫咪为纯肉食动物，高谷物易引发软便过敏' },
  { pattern: /肉骨粉|动物副产品|禽类副产品|不明肉源|肉类及其制品/, label: '模糊肉源/副产品', note: '原料透明度低，无法判断肉质等级' },
  { pattern: /宠物饲料复合调味料|风味增强剂|诱食剂|水解动物蛋白调味/, label: '诱食/风味剂', note: '易造成挑食并掩盖原料本身新鲜度' },
  { pattern: /卡拉胶/, label: '卡拉胶', note: '部分研究表明长期高量摄入可能刺激肠道' },
  { pattern: /BHA|BHT|乙氧基喹啉|人工防腐/, label: '争议化学防腐剂', note: '建议优先选择天然维生素 E / 迷迭香抗氧化' },
  { pattern: /焦糖色|食用色素|诱惑红|二氧化钛/, label: '人工色素', note: '猫咪无需视觉调色，属多余添加' },
];

export const SAMPLE_INGREDIENTS = [
  {
    name: '某高鲜肉无谷全价猫粮（示例）',
    text: '鲜鸡肉(45%)、鲜鸭肉(18%)、鸡肉粉(12%)、冻干鸡肉粒(6%)、鸡肝、红薯干、三文鱼油、牛磺酸、丝兰粉、益生菌',
  },
  {
    name: '某低价网红猫粮（示例）',
    text: '玉米、小麦粉、肉骨粉、大米、鸡油、宠物饲料复合调味料、豌豆、卡拉胶、BHA、焦糖色、牛磺酸',
  },
];

export function analyzeCatFoodIngredients(productName: string, rawText: string): IngredientAnalysis {
  const cleanName = productName.trim() || '待测猫粮/罐头';
  const rawList = rawText
    .replace(/\r?\n/g, '、')
    .split(/[、,，;；/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const topFive = rawList.slice(0, 5);
  const fullText = rawList.join('、');

  const goodHits: IngredientHit[] = [];
  const warnHits: IngredientHit[] = [];
  const badHits: IngredientHit[] = [];

  for (const r of GOOD_RULES) {
    if (r.pattern.test(fullText)) goodHits.push({ name: r.label, level: 'good', note: r.note });
  }
  for (const r of WARN_RULES) {
    if (r.pattern.test(fullText)) warnHits.push({ name: r.label, level: 'warn', note: r.note });
  }
  for (const r of BAD_RULES) {
    if (r.pattern.test(fullText)) badHits.push({ name: r.label, level: 'bad', note: r.note });
  }

  let score = 68;
  score += Math.min(24, goodHits.length * 6);
  score -= warnHits.length * 4;
  score -= badHits.length * 14;

  // 前三位若出现鲜肉加分，出现谷物/模糊肉源重扣
  const top3Text = rawList.slice(0, 3).join('、');
  if (/鲜鸡肉|鲜鸭肉|鲜牛肉|鲜鱼|鲜三文鱼|鲜肉/.test(top3Text)) score += 8;
  if (/玉米|小麦|大米|肉骨粉|副产品/.test(top3Text)) score -= 12;

  score = Math.max(15, Math.min(98, Math.round(score)));
  const verdict: IngredientAnalysis['verdict'] =
    score >= 80 ? '推荐入手' : score >= 58 ? '谨慎观察' : '建议避坑';

  const summary = `「${cleanName}」成分评分 ${score}/100（${verdict}）：检出 ${goodHits.length} 项优质成分、${warnHits.length} 项关注项、${badHits.length} 项避坑风险项。`;

  return {
    productName: cleanName,
    rawList,
    topFive,
    goodHits,
    warnHits,
    badHits,
    score,
    verdict,
    summary,
  };
}

export function buildIngredientReviewDraft(analysis: IngredientAnalysis, platform: PlatformId): DraftContent {
  const spec = getPlatformSpec(platform);
  const titles = [
    `成分党实测「${analysis.productName}」：评分${analysis.score}分，结论直接抄作业`,
    `买猫粮别只看宣传！扒开「${analysis.productName}」配料表前5位真相`,
    `花钱买教训还是真香？一文拆解「${analysis.productName}」红绿灯成分清单`,
  ].map((t) => (Array.from(t).length <= spec.titleMaxLen ? t : `${Array.from(t).slice(0, spec.titleMaxLen - 1).join('')}…`));

  const goodSection = analysis.goodHits.length
    ? analysis.goodHits.map((h) => `- **${h.name}**：${h.note}`).join('\n')
    : '- 暂未检出明显高占比鲜肉或功能性亮点成分';

  const riskItems = [...analysis.badHits, ...analysis.warnHits];
  const riskSection = riskItems.length
    ? riskItems.map((h) => `- **${h.name}（${h.level === 'bad' ? '重点避坑' : '需留意'}）**：${h.note}`).join('\n')
    : '- 未检出明显高风险谷物、诱食剂或争议防腐剂，整体配方较干净';

  const tags = spec.hashtags.join(' ');
  const article = [
    `> **先说结论**：${analysis.summary}`,
    `## 一、配料表前 5 位速览\n\n国标要求配料表按添加量从高到低排列，前 5 位基本决定了整袋粮的底色：\n\n**${analysis.topFive.join(' → ') || '待补充'}**`,
    `## 二、绿灯加分项\n\n${goodSection}`,
    `## 三、黄/红灯避坑提示\n\n${riskSection}`,
    `## 四、铲屎官选购建议\n\n- 新粮一律坚持 **7 日渐进换粮法**，观察猫咪软便与黑下巴情况。\n- 特殊处方或慢性病猫咪，请优先遵照执业兽医建议选粮。\n\n**今日互动**：你家猫咪目前在吃哪款粮？把配料表前 3 位发在评论区，我来帮你一起看！`,
    tags,
  ]
    .filter(Boolean)
    .join('\n\n');

  const imagePrompts = spec.imageSlots.map((slot) => ({
    label: slot.label,
    aspectRatio: slot.aspectRatio,
    width: slot.width,
    height: slot.height,
    isCustomSize: false,
    text: `Editorial cat nutrition review photo featuring a healthy cat beside clean ceramic bowl and natural meat ingredients, ${slot.styleHint}`,
  }));

  return {
    titles,
    summary: analysis.summary,
    article,
    imagePrompts,
  };
}

/* ==================== 2. 爆款标题 5 维评分器 ==================== */

export interface HeadlineDimension {
  key: string;
  label: string;
  score: number;
  max: number;
  tip: string;
}

export interface HeadlineScoreResult {
  title: string;
  total: number;
  grade: '爆款潜力' | '良好可用' | '建议打磨';
  dimensions: HeadlineDimension[];
  suggestions: string[];
}

export function scoreHeadline(
  title: string,
  platform: PlatformId,
  auditRules?: CustomAuditRules,
): HeadlineScoreResult {
  const clean = title.trim();
  const len = Array.from(clean).length;
  const spec = getPlatformSpec(platform);
  const first13 = Array.from(clean).slice(0, 13).join('');

  // 1. 前13字痛点/情绪抓手 (0-20)
  const hookRegex = /别再|千万别|为什么|救命|必看|避坑|实测|真相|破防|笑不活|建议|翻车|后悔|居然|原来|警告|核心|学会|省钱|新手|兽医/;
  const hasHookIn13 = hookRegex.test(first13);
  const hasHookAny = hookRegex.test(clean);
  const d1 = hasHookIn13 ? 20 : hasHookAny ? 13 : len >= 6 ? 8 : 4;

  // 2. 平台字数适配度 (0-20)
  const idealMin = Math.max(8, Math.floor(spec.titleMaxLen * 0.45));
  let d2 = 20;
  if (len === 0) d2 = 0;
  else if (len > spec.titleMaxLen) d2 = Math.max(6, 20 - (len - spec.titleMaxLen) * 2);
  else if (len < idealMin) d2 = 12;

  // 3. 数字与具体化 (0-20)
  const hasDigits = /\d+/.test(clean);
  const hasConcrete = /步|招|个|元|块|天|小时|分钟|%|前5|清单|实操|指南|对比/.test(clean);
  const d3 = hasDigits && hasConcrete ? 20 : hasDigits || hasConcrete ? 14 : 7;

  // 4. 好奇/反差张力 (0-20)
  const hasPunct = /[？！?!｜|：:]/.test(clean);
  const hasContrast = /却|反而|原来|其实|vs|对比|别被|90%|不是/.test(clean);
  const d4 = hasPunct && hasContrast ? 20 : hasPunct || hasContrast ? 14 : 8;

  // 5. 合规安全度 (0-20)
  const audit = auditArticle(clean, '', spec.titleMaxLen, auditRules);
  const d5 = audit.sensitiveHits.length === 0 ? 20 : Math.max(0, 20 - audit.sensitiveHits.length * 10);

  const dimensions: HeadlineDimension[] = [
    {
      key: 'hook',
      label: '前13字抓手',
      score: d1,
      max: 20,
      tip: d1 >= 18 ? '前 13 字已含强情绪/痛点词' : '建议把核心痛点或结论词前置到前 13 字内',
    },
    {
      key: 'length',
      label: `${spec.shortName}字数适配`,
      score: d2,
      max: 20,
      tip:
        len > spec.titleMaxLen
          ? `当前 ${len} 字，超出${spec.shortName}建议上限（${spec.titleMaxLen}字）`
          : len < idealMin
            ? `当前 ${len} 字偏短，信息密度可再充实`
            : `当前 ${len} 字，完美适配${spec.shortName}列表展示`,
    },
    {
      key: 'concrete',
      label: '数字具体化',
      score: d3,
      max: 20,
      tip: d3 >= 18 ? '含具体数字与量化结果，点击确定性强' : '加入具体数字（如「3步」「4个」「7天」）可显著提升点击率',
    },
    {
      key: 'tension',
      label: '反差好奇感',
      score: d4,
      max: 20,
      tip: d4 >= 18 ? '标点节奏与反差结构到位' : '可用问句、冒号或「其实/反而」制造认知反差',
    },
    {
      key: 'compliance',
      label: '合规安全度',
      score: d5,
      max: 20,
      tip:
        audit.sensitiveHits.length === 0
          ? '未触碰违禁极限词与自定义拦截词'
          : `命中风险词：${audit.sensitiveHits.join('、')}，建议立即替换`,
    },
  ];

  const total = dimensions.reduce((sum, d) => sum + d.score, 0);
  const grade: HeadlineScoreResult['grade'] =
    total >= 82 ? '爆款潜力' : total >= 65 ? '良好可用' : '建议打磨';

  const suggestions = dimensions.filter((d) => d.score < 16).map((d) => d.tip);

  return { title: clean, total, grade, dimensions, suggestions };
}

/* ==================== 3. 竞品爆文结构拆解器 ==================== */

export interface ViralDeconstruction {
  originalTitle: string;
  openingHook: string;
  outline: string[];
  keywords: string[];
  endingCta: string;
  paragraphCount: number;
  avgParagraphLen: number;
}

export const SAMPLE_VIRAL_POST = `花3000块给猫治闭尿后，我才懂这3个喝水误区有多致命！

以前总觉得猫不爱喝水是天性，直到半夜抱着它冲去急诊，医生一句话把我点醒。

一、水碗千万别紧挨着猫砂盆和食盆
猫咪嗅觉比人类灵敏几十倍，水旁边有猫砂味或猫粮油脂味，它会直接拒喝。

二、塑料碗和太窄的碗容易引发黑下巴与胡须疲劳
换成宽口浅陶瓷碗或玻璃碗，每天早晚各换一次流动鲜水，饮水量肉眼可见翻倍。

三、干粮党每天至少补一顿主食罐或温水泡冻干
靠喝水追上每公斤体重 40-60ml 的需水量很难，湿粮补水才是最省心的解法。

你家猫咪平时爱喝水吗？评论区说说你试过最有效的骗水招数，互相抄作业！`;

const EMOTION_DICT = ['闭尿', '急诊', '避坑', '误区', '致命', '后悔', '省心', '真相', '软便', '黑下巴', '换粮', '猫粮', '新手', '兽医', '互动', '实测', '治愈', '拆家', '跑酷'];

export function deconstructViralArticle(rawText: string): ViralDeconstruction {
  const blocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const originalTitle = blocks[0]?.split('\n')[0]?.replace(/^#+\s*/, '').trim() || '未命名爆文';
  const bodyBlocks = blocks.length > 1 ? blocks.slice(1) : blocks;
  const openingHook = bodyBlocks[0]?.slice(0, 90) || originalTitle;
  const endingCta = bodyBlocks[bodyBlocks.length - 1]?.slice(0, 90) || '文末抛出提问引导评论区互动';

  const outline = bodyBlocks
    .map((b) => b.split('\n')[0].replace(/^#+\s*/, '').trim())
    .filter((line) => line.length >= 4)
    .slice(0, 6);

  const keywords = EMOTION_DICT.filter((kw) => rawText.includes(kw)).slice(0, 8);
  const totalChars = bodyBlocks.reduce((sum, b) => sum + Array.from(b).length, 0);
  const avgParagraphLen = bodyBlocks.length ? Math.round(totalChars / bodyBlocks.length) : 0;

  return {
    originalTitle,
    openingHook,
    outline,
    keywords,
    endingCta,
    paragraphCount: bodyBlocks.length,
    avgParagraphLen,
  };
}

export function buildMimicDraftFromStructure(
  decon: ViralDeconstruction,
  newTopic: string,
  platform: PlatformId,
): DraftContent {
  const spec = getPlatformSpec(platform);
  const topic = newTopic.trim() || '猫咪日常科学护理';
  const titles = [
    `踩过坑才明白！关于「${topic}」，这3个细节90%铲屎官都忽略了`,
    `别再凭感觉处理「${topic}」了！亲测有效的4步自查清单直接抄作业`,
    `关于「${topic}」的真相：做好这3件低成本小事，省心又省钱`,
  ].map((t) => (Array.from(t).length <= spec.titleMaxLen ? t : `${Array.from(t).slice(0, spec.titleMaxLen - 1).join('')}…`));

  const sectionHeaders = decon.outline
    .filter((line) => /^[一二三四五1-50-9]|^##/.test(line))
    .slice(0, 3);

  const step1 = sectionHeaders[0] ? `仿写结构 · 痛点排查（参考：${sectionHeaders[0].slice(0, 14)}）` : '一、为什么大多数人一开始就做错了？';
  const step2 = sectionHeaders[1] ? `仿写结构 · 核心解法（参考：${sectionHeaders[1].slice(0, 14)}）` : '二、3 个立竿见影的实操调整';
  const step3 = sectionHeaders[2] ? `仿写结构 · 长期巩固（参考：${sectionHeaders[2].slice(0, 14)}）` : '三、最容易被忽视的日常习惯';

  const tags = spec.hashtags.join(' ');
  const article = [
    `以前总觉得「${topic}」只是小事，直到真正踩了一次坑，才彻底明白前期预防有多重要。`,
    `## ${step1}\n\n很多铲屎官下意识按人类习惯去处理「${topic}」，却忽略了猫咪敏感的嗅觉与应激阈值。\n\n> 记住一个原则：先顺应猫咪天性做减法，再逐步建立稳定的日常习惯。`,
    `## ${step2}\n\n- **第一步：优化基础环境**，减少光线、噪音与气味干扰。\n- **第二步：连续 72 小时记录**，对比进食、饮水与排泄变化。\n- **第三步：温和循序渐进**，任何调整都预留充足适应期。`,
    `## ${step3}\n\n涉及用药、剂量或持续 24 小时异常时，请第一时间咨询执业兽医，切勿盲目套用偏方。\n\n**今日互动**：你在「${topic}」上踩过什么坑？评论区说说你的实操经验，大家互相抄作业！`,
    tags,
  ]
    .filter(Boolean)
    .join('\n\n');

  const imagePrompts = spec.imageSlots.map((slot) => ({
    label: slot.label,
    aspectRatio: slot.aspectRatio,
    width: slot.width,
    height: slot.height,
    isCustomSize: false,
    text: `Clean authentic lifestyle photo of a cat in a cozy sunlit home illustrating ${topic}, ${slot.styleHint}`,
  }));

  return {
    titles,
    summary: `沿用爆文「痛点开场 + 3步拆解 + 互动收尾」骨架，全新原创围绕「${topic}」的实操避坑指南。`,
    article,
    imagePrompts,
  };
}

/* ==================== 4. 多款猫粮横向对比表生成器 ==================== */

export interface CatFoodCompareItem {
  name: string;
  protein: string;
  fat: string;
  pricePerKg: string;
  mainMeat: string;
  suitability: string;
}

export const DEFAULT_COMPARE_FOODS: CatFoodCompareItem[] = [
  {
    name: '低温烘焙纯鸡粮（示例A）',
    protein: '42%',
    fat: '16%',
    pricePerKg: '¥78/kg',
    mainMeat: '鲜鸡肉 72%',
    suitability: '易黑下巴 / 挑食成猫',
  },
  {
    name: '单一鸭肉低敏膨化粮（示例B）',
    protein: '38%',
    fat: '14%',
    pricePerKg: '¥56/kg',
    mainMeat: '鲜鸭肉 + 鸭肉粉',
    suitability: '玻璃胃 / 易软便猫咪',
  },
  {
    name: '高蛋白控制体重粮（示例C）',
    protein: '40%',
    fat: '11%',
    pricePerKg: '¥68/kg',
    mainMeat: '鲜鸡肉 + 鱼肉',
    suitability: '已绝育 / 易发胖室内猫',
  },
];

export function buildCatFoodComparisonMarkdown(items: CatFoodCompareItem[]): string {
  const valid = items.filter((it) => it.name.trim());
  if (valid.length === 0) return '';
  const rows = valid.map(
    (it) =>
      `| ${it.name.trim()} | ${it.protein || '-'} | ${it.fat || '-'} | ${it.pricePerKg || '-'} | ${it.mainMeat || '-'} | ${it.suitability || '-'} |`,
  );
  return [
    '## 横向对比：核心参数一图看清',
    '',
    '| 产品名称 | 粗蛋白 | 粗脂肪 | 折合单价 | 主肉源 | 适配猫咪 |',
    '| :--- | :---: | :---: | :---: | :--- | :--- |',
    ...rows,
    '',
    '> **选粮小贴士**：换任何新粮都请预留 **7–10 天渐进混粮期**，同时观察便便成形度与黑下巴变化。',
  ].join('\n');
}

/* ==================== 5. 猫咪驱虫 / 疫苗 / 体检周期速查卡 ==================== */

export type CatLifeStage = 'kitten' | 'adult' | 'senior';

export interface CareScheduleRow {
  category: string;
  cycle: string;
  keyNote: string;
}

export const CAT_CARE_SCHEDULES: Record<CatLifeStage, { label: string; rows: CareScheduleRow[] }> = {
  kitten: {
    label: '幼猫阶段（2–12 月龄）',
    rows: [
      { category: '核心疫苗（猫三联）', cycle: '8周 / 12周 / 16周龄各 1 针', keyNote: '接回家先观察 7–10 天健康无软便再接种' },
      { category: '狂犬疫苗', cycle: '12–16 周龄接种 1 针', keyNote: '与猫三联错开 1 周更稳妥，按当地养宠规范执行' },
      { category: '体内外驱虫', cycle: '每月 1 次（体重达标后）', keyNote: '务必按幼猫体重核对滴剂规格，避免过量' },
      { category: '绝育评估', cycle: '6–8 月龄（首次发情前后）', keyNote: '术前做基础血常规+心超评估更安心' },
    ],
  },
  adult: {
    label: '成年猫阶段（1–7 岁）',
    rows: [
      { category: '疫苗加强针', cycle: '首免后满 1 年加强，之后每 1–3 年抗体检测/补打', keyNote: '建议先查抗体滴度，避免过度免疫' },
      { category: '体内外驱虫', cycle: '纯室内外驱 1–2 月/次，内驱 3 月/次', keyNote: '喂生骨肉或常出门遛猫需缩短至每月 1 次' },
      { category: '年度基础体检', cycle: '每年 1 次', keyNote: '重点关注血常规、生化（肝肾指标）、尿检与口腔牙结石' },
      { category: '日常居家自查', cycle: '每周 1 次', keyNote: '观察尿团数量与大小、体重波动及牙龈红线' },
    ],
  },
  senior: {
    label: '中老年猫阶段（7 岁以上）',
    rows: [
      { category: '全面体检', cycle: '每 6 个月 1 次', keyNote: '建议增加 SDMA 早期肾指标、甲状腺 T4、血压与腹部 B 超' },
      { category: '关节与活动观察', cycle: '每月观察记录', keyNote: '留意跳高犹豫、理毛减少或步态僵硬，必要时咨询兽医' },
      { category: '驱虫与疫苗', cycle: '遵兽医个体评估', keyNote: '老年纯室内猫优先做抗体检测，温和驱虫减少应激' },
      { category: '饮水与肾脏养护', cycle: '每日追踪', keyNote: '增加湿粮与流动饮水点，突然多饮多尿需尽快查生化' },
    ],
  },
};

export function buildCatCareScheduleMarkdown(stage: CatLifeStage): string {
  const cfg = CAT_CARE_SCHEDULES[stage] || CAT_CARE_SCHEDULES.adult;
  const rows = cfg.rows.map((r) => `| ${r.category} | ${r.cycle} | ${r.keyNote} |`);
  return [
    `## ${cfg.label} · 驱虫 / 疫苗 / 体检周期速查表`,
    '',
    '| 项目 | 建议周期 | 实操注意事项 |',
    '| :--- | :--- | :--- |',
    ...rows,
    '',
    '> **温馨提示**：以上为常见居家养护参考周期，涉及具体疫苗品牌、用药剂量与个体体质差异，请以执业兽医面诊方案为准。',
  ].join('\n');
}
