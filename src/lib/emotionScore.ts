export type EmotionBoostKind = 'warm' | 'roast' | 'comment';

export interface EmotionDimensionScore {
  key: 'warmth' | 'roast' | 'psychology' | 'interaction';
  label: string;
  score: number; // 0 - 25
  max: 25;
  tip: string;
}

export interface EmotionValueReport {
  totalScore: number; // 0 - 100
  level: '高情绪爆款潜质' | '有共鸣可加猛料' | '偏平淡待提温';
  dimensions: EmotionDimensionScore[];
  summary: string;
}

const WARMTH_RE =
  /治愈|温柔|心软|呼噜|踩奶|等你回家|陪伴|贴贴|破防|偏爱|毛茸茸|小脑袋|默默|暖|安心|被接住|委屈|依偎|蹭/g;

const ROAST_RE =
  /逆子|吐槽|离谱|卑微|拆家|跑酷|打脸|滤镜|真香|祖宗|讨债|血压|笑死|尴尬|社死|翻车|抓狂|偷吃|哈气|怨种|反差|粘毛/g;

const PSYCHOLOGY_RE =
  /独居|内耗|孤独|焦虑|愧疚|底气|安全感|情绪价值|时间过得|变老|十几年|成年人|下班|疲惫|忍痛|信任|压力|执念|理解/g;

const INTERACTION_RE =
  /评论区|晒出|聊聊|你家猫|你家主子|留言|比比看|举个手|经历|打在评论|说说|投票/g;

function countUniqueMatches(text: string, re: RegExp): number {
  const matches = text.match(re);
  if (!matches) return 0;
  return new Set(matches).size;
}

/** 评估猫宠内容的情绪价值（温度 + 槽点 + 心理深度 + 评论区互动），满分 100 */
export function analyzeEmotionValue(article: string, title = ''): EmotionValueReport {
  const fullText = `${title}\n${article}`.trim();
  const warmthHits = countUniqueMatches(fullText, WARMTH_RE);
  const roastHits = countUniqueMatches(fullText, ROAST_RE);
  const psychHits = countUniqueMatches(fullText, PSYCHOLOGY_RE);
  const interactHits = countUniqueMatches(fullText, INTERACTION_RE);
  const hasQuestionEnding = /[？?]\s*(?:#[^\n]*)?$/.test(article.trim());

  const warmthScore = Math.min(25, warmthHits * 6 + (warmthHits > 0 ? 4 : 0));
  const roastScore = Math.min(25, roastHits * 6 + (roastHits > 0 ? 4 : 0));
  const psychScore = Math.min(25, psychHits * 6 + (psychHits > 0 ? 5 : 0));
  const interactionScore = Math.min(25, interactHits * 7 + (hasQuestionEnding ? 8 : 0));

  const totalScore = warmthScore + roastScore + psychScore + interactionScore;
  const level: EmotionValueReport['level'] =
    totalScore >= 72 ? '高情绪爆款潜质' : totalScore >= 46 ? '有共鸣可加猛料' : '偏平淡待提温';

  const dimensions: EmotionDimensionScore[] = [
    {
      key: 'warmth',
      label: '治愈温度',
      score: warmthScore,
      max: 25,
      tip: warmthScore >= 16 ? '陪伴细节细腻，有温度' : '缺少具象的人猫温情细节，可一键补一段温度场景',
    },
    {
      key: 'roast',
      label: '真实槽点',
      score: roastScore,
      max: 25,
      tip: roastScore >= 16 ? '生活反差足，接地气好读' : '略显一本正经，可补一段铲屎官真实反差吐槽',
    },
    {
      key: 'psychology',
      label: '心理深度',
      score: psychScore,
      max: 25,
      tip: psychScore >= 16 ? '切中养猫人深层心理共鸣' : '可加强独居/时间感/养猫心理层面的共情表达',
    },
    {
      key: 'interaction',
      label: '评论钩子',
      score: interactionScore,
      max: 25,
      tip: interactionScore >= 16 ? '文末具备低门槛晒猫互动问句' : '缺少明确的评论区互动问题，建议补一句神问句',
    },
  ];

  const weakest = [...dimensions].sort((a, b) => a.score - b.score)[0];
  const summary =
    totalScore >= 72
      ? '情绪温度、生活槽点与互动钩子均衡，具备高转发与评论区晒猫潜力。'
      : `当前最薄弱环节为「${weakest.label}」：${weakest.tip}。`;

  return { totalScore, level, dimensions, summary };
}

function insertBeforeClosingOrTags(article: string, block: string): string {
  const trimmed = article.trim();
  if (!trimmed) return block;
  const paragraphs = trimmed.split(/\n{2,}/);
  const last = paragraphs[paragraphs.length - 1] || '';
  const hasTrailingTags = /^#[^\s#]+/.test(last.trim());
  const insertIdx = hasTrailingTags ? Math.max(1, paragraphs.length - 1) : paragraphs.length;
  paragraphs.splice(insertIdx, 0, block);
  return paragraphs.join('\n\n');
}

/** 一键向正文自然注入「治愈温度段 / 真实槽点反差段 / 评论区神问句」 */
export function injectEmotionBlock(article: string, kind: EmotionBoostKind, topic = ''): string {
  const cleanTopic = topic.replace(/[「」『』]/g, '').trim().slice(0, 16);
  const topicRef = cleanTopic ? `聊到「${cleanTopic}」` : '说起养猫这件事';

  if (kind === 'warm') {
    const warmBlock = `> **写到这儿突然有点心软**：其实每次${topicRef}，我脑子里浮现的都不是什么大道理，而是加班推开门那一刻，它睡眼惺忪从沙发上跳下来、把毛茸茸的小脑袋往我手心里蹭的瞬间。成年人的疲惫和内耗常常无处安放，还好家里有一只小猫，用十几年全心全意的陪伴，默默把我们的坏情绪接住了。`;
    return insertBeforeClosingOrTags(article, warmBlock);
  }

  if (kind === 'roast') {
    const roastBlock = `不过说归说，养猫的真实滤镜碎起来也是分分钟的事——外人看朋友圈全是岁月静好，只有铲屎官自己知道，上一秒还在被它踩奶治愈，下一秒就能因为它在猫砂盆外精准刨出一地猫砂、或者凌晨三点踩着胸口跑酷而血压飙升。嘴上天天喊着“逆子明天挂闲鱼”，结果转身又乖乖开罐头，这大概就是养猫人最卑微又最真香的反差日常。`;
    return insertBeforeClosingOrTags(article, roastBlock);
  }

  const commentBlock = `**评论区聊聊**：${cleanTopic ? `关于「${cleanTopic}」，` : ''}你家毛孩子干过最让你又气又笑、或者一秒破防心软的事是什么？评论区晒出你家主子的品种和名场面，今晚咱们一起云吸猫！`;
  return insertBeforeClosingOrTags(article, commentBlock);
}
