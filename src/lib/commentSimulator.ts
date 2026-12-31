import type { CatProfile, Draft } from '../types';

export interface SimulatedCommentPair {
  id: 'empathy_flaunt' | 'skeptic_debunk' | 'newbie_help';
  personaLabel: string;
  intentTag: string;
  badgeClass: string;
  readerComment: string;
  authorReply: string;
}

/**
 * 读者评论心理沙盘：基于当前稿件选题、调性与主角猫咪档案，
 * 预演发文后最典型的 3 类高互动读者评论，并生成有梗、有温度、不翻车的作者神回复
 */
export function simulateReaderComments(
  draft: Draft,
  catProfile?: CatProfile | null,
): SimulatedCommentPair[] {
  const rawTopic = (draft.topic || draft.titles[draft.selectedTitleIdx] || '养猫这件事')
    .replace(/[「」『』]/g, '')
    .trim();
  const shortTopic = rawTopic.length > 16 ? `${rawTopic.slice(0, 16)}…` : rawTopic;
  const catName = catProfile?.name?.trim() ? `我家「${catProfile.name}」` : '我家猫';
  const catDetail = catProfile
    ? `${catProfile.age}的${catProfile.breed}「${catProfile.name}」`
    : '我家这只小祖宗';

  const readerEmpathy =
    draft.tone === 'roast'
      ? `天哪简直在我家装了监控！我家那只也是，关于「${shortTopic}」每天都在刷新我的血压上限，偏偏一打呼噜我又没出息地原谅了……`
      : draft.tone === 'story'
        ? `看哭了……独居第3年，每次加班推开门看见小猫蹲在玄关等我，真的觉得所有委屈都被接住了。`
        : `太及时了！前阵子在「${shortTopic}」上差点交了智商税，还好今天刷到这篇，已经默默收藏抄作业了！`;

  const authorEmpathyReply =
    draft.tone === 'roast'
      ? `握手握手，同一个世界同一款讨债毛孩子！${catName}刚刚还在旁边揣着农民揣监工呢，快晒张照片让我看看是谁家小可爱这么有排面～`
      : `抱抱你！小猫不会说话，但它们真的把全身最软的毛和全部耐心都留给我们了。替我多摸摸你家小宝贝的下巴呀～`;

  const readerSkeptic =
    draft.tone === 'science'
      ? `现在养个猫怎么这么矫情？以前农村散养吃剩饭不也活得好好的，搞这么复杂纯属制造焦虑吧。`
      : `别自己感动自己了，猫根本没有感情，它粘你纯粹是因为你手里有猫粮罐头罢了。`;

  const authorSkepticReply =
    draft.tone === 'science'
      ? `哈哈理解你的感受，科学养猫真不是为了卷花钱，反而是帮大家把钱花在刀刃上、少跑冤枉医院省大钱～咱们普通家庭量力而行、猫开心健康就够啦！`
      : `哪怕它一开始只是为了那口罐头，可它愿意拿自己短短十几年的时间天天守着我这一个“长期饭票”，这买卖怎么算都是我赚大发了呀～`;

  const readerNewbie = `博主救命！我是刚接猫回家两周的新手，小猫现在也有点类似「${shortTopic}」的情况，需要立刻带去医院还是先在家观察呀？好慌！`;

  const authorNewbieReply = `先别慌！只要小猫目前精神头、主动干饭和排尿排便都正常，可以先按文里说的留出 48–72 小时温和观察（记得别突然换粮或大声惊吓）；但如果伴随拒食、频繁呕吐或蹲盆尿不出，就别犹豫直接找执业兽医看一眼最稳妥。当年养${catDetail}我也慌过，慢慢来都会顺的！`;

  return [
    {
      id: 'empathy_flaunt',
      personaLabel: '晒猫共鸣党',
      intentTag: '暖心接梗 · 盖楼拉互动',
      badgeClass: 'bg-emerald-500/15 text-emerald-300',
      readerComment: readerEmpathy,
      authorReply: authorEmpathyReply,
    },
    {
      id: 'skeptic_debunk',
      personaLabel: '质疑抬杠党',
      intentTag: '高情商软化 · 圈路人粉',
      badgeClass: 'bg-[#F08A3C]/18 text-[#FAD0AA]',
      readerComment: readerSkeptic,
      authorReply: authorSkepticReply,
    },
    {
      id: 'newbie_help',
      personaLabel: '焦虑新手党',
      intentTag: '定心丸 + 医疗底线',
      badgeClass: 'bg-sky-500/15 text-sky-300',
      readerComment: readerNewbie,
      authorReply: authorNewbieReply,
    },
  ];
}

export function formatCommentSandboxText(
  draft: Draft,
  catProfile?: CatProfile | null,
): string {
  const pairs = simulateReaderComments(draft, catProfile);
  return pairs
    .map(
      (p, idx) =>
        `【场景 ${idx + 1}｜${p.personaLabel}（${p.intentTag}）】\n读者可能留言：「${p.readerComment}」\n作者推荐神回复：「${p.authorReply}」`,
    )
    .join('\n\n');
}
