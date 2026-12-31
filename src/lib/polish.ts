import type { Tone } from '../types';
import { shortenTopic } from './zeroKeyEngine';

export type PolishMode = 'casual' | 'pro' | 'warm';

export const POLISH_META: Record<PolishMode, { label: string; instruction: string }> = {
  casual: {
    label: '更网感口语',
    instruction: '将正文改写得更轻松口语、有网感，短句为主，保留核心信息与所有 Markdown 结构（##、>、-、**、图片）。',
  },
  pro: {
    label: '更专业干货',
    instruction: '将正文改写得更专业严谨、条理清晰，强化科学依据与实操步骤，保留所有 Markdown 结构（##、>、-、**、图片）。',
  },
  warm: {
    label: '更温暖走心',
    instruction: '将正文改写得更温柔细腻、富有情绪共鸣与陪伴感，保留核心内容与所有 Markdown 结构（##、>、-、**、图片）。',
  },
};

const SENSITIVE_REPLACEMENTS: Array<[string, string]> = [
  ['国家级', '高标准'],
  ['世界级', '行业领先'],
  ['全网最低', '高性价比'],
  ['全网第一', '口碑靠前'],
  ['绝对有效', '实测有效'],
  ['100%有效', '多数情况有效'],
  ['100%根治', '显著改善'],
  ['包治百病', '辅助调理'],
  ['永久根治', '长期改善'],
  ['彻底根治', '有效缓解'],
  ['万能神药', '常用护理方案'],
  ['最顶级', '高品质'],
  ['史上最强', '超实用'],
];

/** 将广告法极限词替换为客观合规表达 */
export function desensitizeText(text: string): { result: string; replacedCount: number } {
  let result = text || '';
  let replacedCount = 0;
  for (const [bad, good] of SENSITIVE_REPLACEMENTS) {
    if (result.includes(bad)) {
      const parts = result.split(bad);
      replacedCount += parts.length - 1;
      result = parts.join(good);
    }
  }
  return { result, replacedCount };
}

/** 将超过阈值的长段落按中文句末标点自然拆分为适合微信手机阅读的短段 */
export function splitLongParagraphs(article: string, maxChars = 120): { result: string; splitCount: number } {
  const lines = (article || '').replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let splitCount = 0;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('>') ||
      trimmed.startsWith('- ') ||
      trimmed.startsWith('* ') ||
      /^\d+[.、)]\s*/.test(trimmed) ||
      trimmed.startsWith('![') ||
      /^(-{3,}|\*{3,})$/.test(trimmed)
    ) {
      out.push(raw);
      continue;
    }

    const plainLen = Array.from(trimmed.replace(/[*`]/g, '')).length;
    if (plainLen <= maxChars) {
      out.push(raw);
      continue;
    }

    // 按句末标点切分句子并重新分组
    const sentences = trimmed.match(/[^。！？!?]+[。！？!?]*/g) ?? [trimmed];
    if (sentences.length <= 1) {
      out.push(raw);
      continue;
    }

    const chunks: string[] = [];
    let current = '';
    for (const s of sentences) {
      const candidate = current + s;
      if (current && Array.from(candidate.replace(/[*`]/g, '')).length > maxChars) {
        chunks.push(current.trim());
        current = s;
      } else {
        current = candidate;
      }
    }
    if (current.trim()) chunks.push(current.trim());

    if (chunks.length > 1) {
      splitCount += 1;
      out.push(chunks.join('\n\n'));
    } else {
      out.push(raw);
    }
  }

  return { result: out.join('\n'), splitCount };
}

/** 零密钥模式下的本地标题灵感刷新 */
export function generateAltTitles(topic: string, tone: Tone, seed = 0): string[] {
  const short = shortenTopic(topic.trim() || '科学养猫日常', 16);
  const pools: Record<Tone, string[][]> = {
    science: [
      [
        `养猫3年才懂：「${short}」做好这3点，省下一大笔体检费`,
        `兽医朋友私下提醒：面对「${short}」，千万别再这么操作了`,
        `新手铲屎官速存！「${short}」避坑清单，一文看懂`,
      ],
      [
        `别等猫咪难受才后悔！关于「${short}」的4个关键信号`,
        `实测总结｜搞定「${short}」，低成本又省心的科学方案`,
        `养猫必避坑：「${short}」背后，90%人忽略的细节`,
      ],
    ],
    story: [
      [
        `下班推开门那一刻，「${short}」治好了我一整周的疲惫`,
        `小猫不会说话，但它在「${short}」里藏了全部的偏爱`,
        `关于「${short}」：谢谢你，愿意做我平凡生活里的小太阳`,
      ],
      [
        `被小猫默默爱着是什么体验？看完「${short}」眼眶湿了`,
        `独居养猫后才明白：「${short}」是毛孩子给我们的温柔底气`,
        `记一件小事｜「${short}」让我决定好好善待每一天`,
      ],
    ],
    roast: [
      [
        `家人们谁懂啊！「${short}」现场，我彻底认清了家庭地位`,
        `关于「${short}」：这届猫主子，真是把两脚兽拿捏得死死的`,
        `笑到打鸣｜围观「${short}」，全网逆子居然统一了剧本`,
      ],
      [
        `养猫前以为岁月静好，直到遇到「${short}」大型翻车现场`,
        `建议查查我家的猫！「${short}」实录，铲屎官血压已拉满`,
        `嘴上说要把猫挂闲鱼，看完「${short}」我又下单了三个罐头`,
      ],
    ],
  };

  const variants = pools[tone];
  return variants[Math.abs(seed) % variants.length];
}

/** 零密钥模式下的本地正文风格润色（保留 Markdown 结构并增强节奏） */
export function polishArticleLocally(article: string, mode: PolishMode): string {
  const { result: split } = splitLongParagraphs(article, 110);
  const { result: clean } = desensitizeText(split);

  const openers: Record<PolishMode, string> = {
    casual: '说句大实话，养猫久了才发现——很多坑真是谁踩谁知道。',
    pro: '从临床观察与日常养护数据来看，建立清晰的操作标准比盲目试错更有效。',
    warm: '其实每一只小猫都在用自己的方式，安静地陪我们度过那些不起眼的日子。',
  };

  const lead = openers[mode];
  if (clean.includes(lead)) return clean;
  return `${lead}\n\n${clean}`;
}

export type ParagraphRewriteMode = 'roast' | 'warm' | 'concise';

/** F10：对单个段落进行局部快捷情绪改写（不破坏全篇其他已定稿段落） */
export function rewriteParagraphLocally(paragraph: string, mode: ParagraphRewriteMode): string {
  const trimmed = paragraph.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('![')) return paragraph;

  if (mode === 'roast') {
    const clean = trimmed.replace(/^>\s*/, '');
    if (clean.includes('打脸') || clean.includes('小祖宗')) return trimmed;
    return `${clean}——说真的，外人听着可能觉得离谱，但凡家里供着一只同款小祖宗的铲屎官，看到这儿估计已经默默捂住胸口了。`;
  }

  if (mode === 'warm') {
    const clean = trimmed.replace(/^>\s*/, '');
    if (clean.includes('笨拙地') || clean.includes('接住')) return trimmed;
    return `${clean}有时候回头想想，小猫不会讲一句漂亮话，却总是用这些笨拙又固执的小细节，把我们的疲惫稳稳接住。`;
  }

  // mode === 'concise'：压缩冗余过渡词与水分，提炼紧凑短句
  let concise = trimmed
    .replace(/(?:其实说实话|不得不说的是|值得注意的是|换句话说|总而言之|其实)[，,、\s]*/g, '')
    .replace(/非常非常/g, '格外')
    .replace(/完完全全/g, '彻底');
  const clauses = concise.split(/(?<=[。！？!?])/);
  if (clauses.length > 2) {
    concise = clauses.slice(0, 2).join('').trim();
  } else if (Array.from(concise).length > 96) {
    concise = `${Array.from(concise).slice(0, 88).join('')}。`;
  }
  return concise || trimmed;
}

/** 按双换行段落索引精准改写正文中的指定段落 */
export function rewriteSingleParagraphInArticle(
  article: string,
  paragraphIndex: number,
  mode: ParagraphRewriteMode,
): string {
  const blocks = article.split(/\n{2,}/);
  if (paragraphIndex < 0 || paragraphIndex >= blocks.length) return article;
  blocks[paragraphIndex] = rewriteParagraphLocally(blocks[paragraphIndex], mode);
  return blocks.join('\n\n');
}
