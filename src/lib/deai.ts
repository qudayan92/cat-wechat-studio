export interface AiFlavorReport {
  /** 0–100，越低越接近真人写作 */
  riskScore: number;
  level: '自然真人感' | '轻度 AI 味' | '高 AI 风险';
  clicheHits: string[];
  roboticBullets: number;
  sentenceStdDev: number;
  suggestions: string[];
}

const AI_CLICHE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/记住一个核心原则[：:]/g, '我踩完坑才摸清一件事：'],
  [/综上所述[，,：:]?/g, '讲到底，'],
  [/值得注意的是[，,：:]?/g, '有个细节挺容易漏掉，'],
  [/不仅如此[，,]?/g, '更头疼的是，'],
  [/换句话说[，,]?/g, '直白点讲，'],
  [/归根结底[，,]?/g, '说穿了，'],
  [/总而言之[，,]?/g, '说到底，'],
  [/不难发现[，,]?/g, '仔细看就会发现，'],
  [/由此可见[，,]?/g, '这么看下来，'],
  [/众所周知[，,]?/g, '养猫的都知道，'],
  [/与此同时[，,]?/g, '顺带一提，'],
  [/此外[，,]?/g, '还有一点，'],
  [/其实[，,]/g, '说实话，'],
  [/双向奔赴/g, '互相惦记'],
  [/核心逻辑/g, '底层原因'],
  [/建立在(.{2,14})的基础上/g, '全靠$1撑着'],
  [/在(.{2,14})的驱使下/g, '顺着$1'],
  [/往往适得其反/g, '反而容易帮倒忙'],
];

const AI_CLICHE_TERMS = [
  '其实',
  '不仅如此',
  '综上所述',
  '值得注意的是',
  '记住一个核心原则',
  '换句话说',
  '归根结底',
  '总而言之',
  '不难发现',
  '由此可见',
  '众所周知',
  '与此同时',
  '此外',
  '双向奔赴',
  '核心逻辑',
  '一方面',
  '另一方面',
  '往往适得其反',
];

export const DEAI_LLM_INSTRUCTION = `请以真实养猫人的第一人称口吻重写这篇猫宠文章，目标是彻底去除「AI 味」并降低朱雀等 AI 检测器的判分，严格遵守：
1. 严禁使用任何高频 AI 过渡词与套话（禁止出现：其实、不仅如此、综上所述、值得注意的是、换句话说、总而言之、此外、与此同时、记住一个核心原则、双向奔赴、核心逻辑、一方面…另一方面…）。
2. 打破工整的「- **加粗标题**：冒号解释」列表体，尽量改成自然口语段落叙事，最多保留 1 处简短清单。
3. 刻意拉大句长落差（提升 Burstiness）：把 25–35 字的长句和 4–8 字的极短句混排（如「结果呢？直接翻车。」「真不是吓唬人。」）。
4. 保留原稿核心事实、安全提醒与原有的图片标记 ![...](cat-img://...)，不要虚构医学数据。`;

/** 扫描文章的 AI 统计指纹（适配朱雀检测关注维度：高频套话、模板列表、句长均匀度） */
export function detectAiFlavor(article: string): AiFlavorReport {
  const text = (article || '').replace(/\r\n/g, '\n');
  const clicheHits = AI_CLICHE_TERMS.filter((term) => text.includes(term));

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const roboticBullets = lines.filter((l) => /^[-*•]\s+\*\*[^*]+\*\*[：:]/.test(l)).length;
  const symmetricHeadings = lines.filter((l) => /^##\s+(?:[一二三四五]、|0[1-5]｜)/.test(l)).length;

  // 计算句长标准差（句长越均匀，Burstiness 越低，越容易被判 AI）
  const plainBody = lines
    .filter((l) => !l.startsWith('#') && !l.startsWith('!['))
    .map((l) => l.replace(/^[-*•>]\s+/, '').replace(/\*\*(.+?)\*\*/g, '$1'))
    .join('。');
  const sentences = plainBody
    .split(/[。！？!?]+/)
    .map((s) => Array.from(s.trim()).length)
    .filter((n) => n >= 2);

  let sentenceStdDev = 0;
  if (sentences.length >= 3) {
    const mean = sentences.reduce((a, b) => a + b, 0) / sentences.length;
    const variance = sentences.reduce((sum, n) => sum + (n - mean) ** 2, 0) / sentences.length;
    sentenceStdDev = Number(Math.sqrt(variance).toFixed(1));
  }

  let riskScore = 18;
  riskScore += Math.min(42, clicheHits.length * 9);
  riskScore += Math.min(24, roboticBullets * 4);
  riskScore += Math.min(12, symmetricHeadings * 4);
  if (sentences.length >= 4 && sentenceStdDev < 8) {
    riskScore += 14;
  } else if (sentences.length >= 4 && sentenceStdDev < 11) {
    riskScore += 6;
  }

  riskScore = Math.max(8, Math.min(98, Math.round(riskScore)));
  const level: AiFlavorReport['level'] =
    riskScore >= 62 ? '高 AI 风险' : riskScore >= 36 ? '轻度 AI 味' : '自然真人感';

  const suggestions: string[] = [];
  if (clicheHits.length > 0) {
    suggestions.push(`清理 ${clicheHits.length} 处高频 AI 过渡词（如：${clicheHits.slice(0, 3).join('、')}）`);
  }
  if (roboticBullets >= 3) {
    suggestions.push(`正文含 ${roboticBullets} 条「加粗+冒号」模板列表，建议打散为口语自然段`);
  }
  if (sentences.length >= 4 && sentenceStdDev < 10) {
    suggestions.push(`句长偏均匀（标准差 ${sentenceStdDev}），建议穿插 4–8 字短句拉大节奏落差`);
  }
  if (symmetricHeadings >= 2) {
    suggestions.push('小标题偏工整对称，建议改为口语化场景短句');
  }

  return {
    riskScore,
    level,
    clicheHits,
    roboticBullets,
    sentenceStdDev,
    suggestions,
  };
}

/** 零密钥本地去 AI 味改写：替换高频 AI 词 + 打散模板列表 + 注入短句节奏与猫咪细节 */
export function humanizeArticleLocally(
  article: string,
  catProfileHint?: string,
): { result: string; changesCount: number } {
  let out = (article || '').replace(/\r\n/g, '\n');
  let changesCount = 0;

  // 1. 替换高频 AI 套话与书面过渡词
  for (const [pattern, replacement] of AI_CLICHE_REPLACEMENTS) {
    const before = out;
    out = out.replace(pattern, replacement);
    if (out !== before) changesCount += 1;
  }

  // 2. 弱化工整对称的小标题编号（如「## 一、」→「## 」）
  const headingBefore = out;
  out = out.replace(/^##\s+(?:[一二三四五六七]、|0[1-9]｜)/gm, '## ');
  if (out !== headingBefore) changesCount += 1;

  // 3. 将高频「- **加粗**：解释」模板列表打散为口语自然段（保留短清单如 7 日换粮）
  const lines = out.split('\n');
  const nextLines: string[] = [];
  let consecutiveRobotic = 0;
  for (const line of lines) {
    const match = line.match(/^[-*•]\s+\*\*([^*]{2,20})\*\*[：:]\s*(.+)$/);
    if (match && !/第\s*\d/.test(match[1])) {
      consecutiveRobotic += 1;
      if (consecutiveRobotic === 1) {
        nextLines.push(`先说「${match[1]}」这件事。${match[2]}`);
      } else if (consecutiveRobotic === 2) {
        nextLines.push(`再就是${match[1]}——${match[2]}`);
      } else {
        nextLines.push(`还有容易忽略的${match[1]}：${match[2]}`);
      }
      changesCount += 1;
    } else {
      consecutiveRobotic = 0;
      nextLines.push(line);
    }
  }
  out = nextLines.join('\n');

  // 4. 拉大长短句节奏落差（若首段较长且缺少短句停顿，插入自然口语短句）
  const paragraphs = out.split(/\n{2,}/);
  if (paragraphs.length >= 2 && !paragraphs[0].startsWith('![') && !paragraphs[0].startsWith('#')) {
    if (!paragraphs[0].includes('真不是') && !paragraphs[0].includes('说白了')) {
      paragraphs[0] = `${paragraphs[0]}\n\n说白了，这事真不是玄学。`;
      changesCount += 1;
    }
  }

  // 5. 若用户配置了自家猫咪档案，且正文中尚未出现，轻度揉入一句真实细节锚点
  if (catProfileHint) {
    const cleanProfile = catProfileHint.replace(/^>\s*/, '').replace(/\*\*/g, '').trim();
    const shortAnchor = Array.from(cleanProfile).slice(0, 26).join('');
    if (shortAnchor.length >= 6 && !out.includes(shortAnchor.slice(0, 8)) && paragraphs.length >= 2) {
      paragraphs.splice(1, 0, `拿我家主子举例（${shortAnchor}），前阵子就差点在这上面栽跟头。`);
      changesCount += 1;
    }
  }

  out = paragraphs.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  return { result: out, changesCount };
}
