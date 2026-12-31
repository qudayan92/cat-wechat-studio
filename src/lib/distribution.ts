import type { CatProfile, Draft, Tone } from '../types';

const TONE_TAGS: Record<Tone, string[]> = {
  science: ['#科学养猫', '#新手养猫', '#猫咪健康', '#养猫避坑', '#养猫攻略'],
  story: ['#治愈系猫咪', '#独居养猫', '#猫咪日常', '#毛孩子', '#暖心瞬间'],
  roast: ['#养猫日常', '#铲屎官实录', '#猫咪迷惑行为', '#搞笑猫咪', '#猫主子'],
};

function cleanLine(text: string): string {
  return text
    .replace(/^#+\s*/, '')
    .replace(/^[-*•]\s+/, '')
    .replace(/^>\s*/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .trim();
}

function extractHighlights(article: string, maxCount = 4): string[] {
  const lines = article.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const headings = lines.filter((l) => /^##\s+/.test(l)).map(cleanLine).filter(Boolean);
  const bullets = lines.filter((l) => /^[-*•]\s+/.test(l)).map(cleanLine).filter(Boolean);
  const merged = [...headings, ...bullets].filter((item) => item.length >= 4);
  if (merged.length > 0) return merged.slice(0, maxCount);

  return lines
    .map(cleanLine)
    .filter((l) => l.length >= 12)
    .slice(0, maxCount)
    .map((l) => (l.length > 48 ? `${l.slice(0, 48)}…` : l));
}

/** 提取小红书图文笔记文案（含短标题、要点与垂类标签） */
export function buildXiaohongshuCopy(draft: Draft): string {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '养猫笔记').trim();
  const highlights = extractHighlights(draft.article, 4);
  const tags = (TONE_TAGS[draft.tone] || TONE_TAGS.science).join(' ');

  const parts = [
    title,
    '',
    draft.summary ? draft.summary.trim() : '整理了一份实操清单，建议养猫人先收藏再看。',
    '',
    ...highlights.map((item, idx) => `${idx + 1}. ${item}`),
    '',
    '你家主子有类似情况吗？评论区晒出猫咪品种和现状，一起交流。',
    '',
    tags,
  ];
  return parts.join('\n');
}

/** 提取朋友圈转发短评（精简 3 行 + 引导阅读） */
export function buildMomentsCopy(draft: Draft, accountName: string): string {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '今日推文').trim();
  const lead = draft.summary?.trim() || '今天整理了一篇非常实用的养猫干货，推荐给身边养猫的朋友。';
  return `${lead}\n\n今日更新：《${title}》\n点开全文查看完整避坑清单 — ${accountName || '猫宠创作台'}`;
}

export interface CommentPackItem {
  id: 'warm_pin' | 'self_roast' | 'photo_chain';
  floor: string;
  roleLabel: string;
  emotion: 'warm' | 'roast' | 'chain';
  text: string;
}

/** 生成「评论区三连控评神评包」：1楼置顶走心暖场 + 2楼作者带头自黑 + 3楼晒猫接龙盖楼 */
export function buildCommentEngagementPack(
  draft: Draft,
  catProfile?: CatProfile | null,
): CommentPackItem[] {
  const rawTopic = (draft.topic || draft.titles[draft.selectedTitleIdx] || '今天聊的养猫日常')
    .replace(/[「」『』]/g, '')
    .trim();
  const shortTopic = rawTopic.length > 18 ? `${rawTopic.slice(0, 18)}…` : rawTopic;
  const catSubject = catProfile
    ? `我家${catProfile.age}${catProfile.breed}「${catProfile.name}」（平时${catProfile.personality}）`
    : '我家那只毛孩子';
  const catNameOnly = catProfile ? `「${catProfile.name}」` : '我家主子';

  const warmByTone: Record<Tone, string> = {
    science: `置顶补充一句心里话：写这篇「${shortTopic}」不是为了制造养猫焦虑，咱们普通铲屎官不用追求满分，只要每天多花两分钟看看它的精神和饭量，就已经是很棒的家长了。大家有拿不准的小情况可以直接留在下面，看到的都会回～`,
    story: `置顶留个小彩蛋：其实写到「${shortTopic}」后半段的时候，${catNameOnly}正好跳上桌子窝在我键盘旁边打呼噜。有时候真的觉得，我们在外头受的所有委屈，推开门那一刻都被小猫悄悄接住了。今晚评论区交给你们，讲讲你家小猫最治愈你的瞬间吧。`,
    roast: `置顶保命声明：虽然正文把「${shortTopic}」吐槽得体无完肤，但刚刚写完它过来拿脑袋蹭了我一下，我已经没出息地去开罐头赔罪了……养猫人的嘴硬大概也就维持三秒钟。`,
  };

  const roastText = `作者先带头自曝一个槽点：别看我在正文里聊「${shortTopic}」头头是道，前天${catSubject}才刚干出一件大事——凌晨三点半精准起跳踩我肚子跑酷，白天还装作无事发生躺平晒肚皮。来，评论区看看谁家逆子比我家这只更离谱！`;

  const chainText = `评论区开启【晒猫接龙盖楼】：报出「你家猫的名字 + 体重/年龄 + 它干过最出名的一件代表作」，能发图的直接晒图，今晚咱们看看评论区谁家主子最重、谁家戏最多！`;

  return [
    {
      id: 'warm_pin',
      floor: '1楼 · 置顶暖场',
      roleLabel: '有温度 · 拉近距离',
      emotion: 'warm',
      text: warmByTone[draft.tone] || warmByTone.science,
    },
    {
      id: 'self_roast',
      floor: '2楼 · 带头自黑',
      roleLabel: '有槽点 · 点燃比惨',
      emotion: 'roast',
      text: roastText,
    },
    {
      id: 'photo_chain',
      floor: '3楼 · 晒猫接龙',
      roleLabel: '低门槛 · 盖楼促评',
      emotion: 'chain',
      text: chainText,
    },
  ];
}

/** 提取评论区置顶与三连互动控评包文本 */
export function buildPinnedComment(draft: Draft, catProfile?: CatProfile | null): string {
  const pack = buildCommentEngagementPack(draft, catProfile);
  return pack.map((item) => `【${item.floor}｜${item.roleLabel}】\n${item.text}`).join('\n\n');
}

/** 提取 45 秒抖音 / 视频号口播脚本（黄金 3 秒钩子 + 3 个核心要点 + 互动收尾） */
export function buildDouyinScript(draft: Draft): string {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '养猫干货').trim();
  const highlights = extractHighlights(draft.article, 3);
  const tags = (TONE_TAGS[draft.tone] || TONE_TAGS.science).slice(0, 4).join(' ');

  return [
    `【0-3秒 黄金钩子】养猫的先别划走！${title}`,
    '',
    '【4-35秒 核心口播】',
    ...(highlights.length > 0
      ? highlights.map((h, i) => `第${i + 1}点：${h}`)
      : ['很多人踩坑其实都是忽略了猫咪日常的小细节，今天一次讲透。']),
    '',
    '【36-45秒 互动引导】',
    '你家主子中招了哪一条？评论区扣个数字，点个收藏下次照着做。',
    '',
    tags,
  ].join('\n');
}

/** 提取今日头条 / 微头条短动态导语（观点前置 + 提问促评） */
export function buildWeitoutiaoCopy(draft: Draft): string {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '养猫分享').trim();
  const highlights = extractHighlights(draft.article, 3);
  const lead = draft.summary?.trim() || '养猫这么久，踩过不少坑才总结出这几条真经验。';

  return [
    `【${title}】`,
    lead,
    '',
    ...highlights.map((h) => `· ${h}`),
    '',
    '大家养猫平时都是怎么处理的？欢迎在评论区聊聊你的实操经验。',
  ].join('\n');
}
