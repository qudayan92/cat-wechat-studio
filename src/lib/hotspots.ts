import type { PlatformId } from './platforms';
import type { Tone } from '../types';

export interface HotspotSuggestion {
  id: string;
  topic: string;
  tone: Tone;
  platform: PlatformId;
  tag: string;
  reason: string;
}

/** 格式化本地日期为 YYYY-MM-DD */
export function formatDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function addDaysIso(iso: string, delta: number): string {
  const dt = parseDateIso(iso);
  dt.setDate(dt.getDate() + delta);
  return formatDateIso(dt);
}

/** 获取指定日期所在周一至周日的 7 天日期数组 */
export function getWeekDates(anchorIso: string): string[] {
  const dt = parseDateIso(anchorIso);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(dt);
    cur.setDate(dt.getDate() + i);
    return formatDateIso(cur);
  });
}

/** 获取指定月份的日历网格（周一为首列，补齐前后空白为 35 或 42 格） */
export function getMonthGridDates(year: number, monthIndex: number): Array<{ iso: string; inMonth: boolean }> {
  const firstDay = new Date(year, monthIndex, 1);
  const lastDay = new Date(year, monthIndex + 1, 0);
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
  const totalCells = startOffset + lastDay.getDate() <= 35 ? 35 : 42;

  return Array.from({ length: totalCells }, (_, idx) => {
    const cur = new Date(year, monthIndex, 1 - startOffset + idx);
    return {
      iso: formatDateIso(cur),
      inMonth: cur.getMonth() === monthIndex,
    };
  });
}

const SEASONAL_BY_QUARTER: Record<1 | 2 | 3 | 4, HotspotSuggestion[]> = {
  1: [
    { id: 'q1-1', topic: '春节/假期留守猫咪3天怎么安排？自动喂食器与监控避坑清单', tone: 'science', platform: 'wechat', tag: '节假日热点', reason: '节前搜索峰值高，收藏转发率极高' },
    { id: 'q1-2', topic: '开春换毛季猫毛满天飞？3招低成本减少家里飘毛和猫吐毛球', tone: 'science', platform: 'xiaohongshu', tag: '换季刚需', reason: '春季换毛高频痛点，极适合小红书图文清单' },
    { id: 'q1-3', topic: '早春昼夜温差大，猫咪打喷嚏流泪是着凉还是猫鼻支？', tone: 'science', platform: 'zhihu', tag: '健康排查', reason: '知乎专业问答长尾流量稳定' },
    { id: 'q1-4', topic: '带猫回老家过年实录：从高冷贵族到炕头土著只需要一天', tone: 'roast', platform: 'douyin_card', tag: '情绪共鸣', reason: '反差萌强，适合抖音竖屏兴趣卡' },
  ],
  2: [
    { id: 'q2-1', topic: '初夏驱虫全攻略：室内猫到底要不要每月做内外驱？一表看懂', tone: 'science', platform: 'wechat', tag: '季节刚需', reason: '春夏寄生虫高发期，新手必收藏' },
    { id: 'q2-2', topic: '梅雨季猫砂盆发臭长虫？5个防潮除味实操技巧', tone: 'science', platform: 'xhs_card', tag: '环境痛点', reason: '潮湿季高频痛点，适合兴趣卡速查' },
    { id: 'q2-3', topic: '天热了猫咪不爱喝水，自制骗水食谱与饮水机清洗避坑', tone: 'science', platform: 'toutiao', tag: '饮水健康', reason: '泌尿道高发期，头条完读率高' },
    { id: 'q2-4', topic: '开空调后猫主子精准占领风口，两脚兽只配吹热风实录', tone: 'roast', platform: 'weitoutiao', tag: '夏日吐槽', reason: '微头条评论区晒图互动率高' },
  ],
  3: [
    { id: 'q3-1', topic: '三伏天猫咪中暑预警：肉垫发烫、张口呼吸的 5 分钟急救法', tone: 'science', platform: 'wechat', tag: '安全预警', reason: '高温季强刚需，转发率高' },
    { id: 'q3-2', topic: '秋季换季猫咪软便呕吐，益生菌和布拉迪酵母怎么选不踩坑', tone: 'science', platform: 'zhihu', tag: '肠胃科普', reason: '换季肠胃问题高发，成分拆解易出爆款' },
    { id: 'q3-3', topic: '秋夜加班回家，门口那双亮晶晶的眼睛治好了我的精神内耗', tone: 'story', platform: 'wechat_sticker', tag: '治愈故事', reason: '微凉秋夜情绪共鸣强，适合小绿书' },
    { id: 'q3-4', topic: '花3000块买的猫爬架闲置落灰，猫主子独宠快递纸箱', tone: 'roast', platform: 'douyin_sticker', tag: '搞笑晒图', reason: '适合贴纸+实拍轻晒图' },
  ],
  4: [
    { id: 'q4-1', topic: '冬季降温猫咪泌尿道闭塞高发期：4个低成本骗水法救命必看', tone: 'science', platform: 'wechat', tag: '冬季高发', reason: '冬季喝水骤减导致闭尿，刚需收藏爆款' },
    { id: 'q4-2', topic: '冬天猫咪钻被窝睡在胸口，到底是在取暖还是在保护你？', tone: 'story', platform: 'xiaohongshu', tag: '冬日治愈', reason: '温暖陪伴感强，极易引发评论区晒猫' },
    { id: 'q4-3', topic: '双11/年货节囤猫粮避坑：教你看懂配料表前5位，拒绝毒猫粮', tone: 'science', platform: 'xhs_card', tag: '消费避坑', reason: '大促季刚需，兴趣卡保存率高' },
    { id: 'q4-4', topic: '烤火炉把猫毛烤卷了！盘点冬天猫主子烤火的离谱名场面', tone: 'roast', platform: 'douyin_card', tag: '冬日搞笑', reason: '强画面感与反转，适合抖音兴趣卡' },
  ],
};

const EVERGREEN_HOTSPOTS: HotspotSuggestion[] = [
  { id: 'ev-1', topic: '新手养猫第一年：这5笔钱完全没必要花，把预算留给真正重要的事', tone: 'science', platform: 'wechat', tag: '常青爆款', reason: '省钱避坑主题全年高打开率' },
  { id: 'ev-2', topic: '猫咪半夜三点跑酷拆家，其实是在用狩猎本能向你求陪玩', tone: 'science', platform: 'xiaohongshu', tag: '行为解读', reason: '养猫人共同痛点，评论互动强' },
  { id: 'ev-3', topic: '老猫听力退化后，依然每天准时在玄关等下班的脚步声', tone: 'story', platform: 'toutiao', tag: '泪点故事', reason: '高情绪价值，易获推荐流加权' },
  { id: 'ev-4', topic: '当代年轻人养猫图鉴：猫吃进口主食罐，我吃拼好饭', tone: 'roast', platform: 'weitoutiao', tag: '共鸣段子', reason: '短平快自嘲，微头条极易爆评' },
];

/** 按当前日期返回季节热点 + 常青爆款选题雷达 */
export function getSeasonalHotspots(date: Date = new Date()): HotspotSuggestion[] {
  const month = date.getMonth() + 1;
  const quarter: 1 | 2 | 3 | 4 = month <= 3 ? 1 : month <= 6 ? 2 : month <= 9 ? 3 : 4;
  return [...SEASONAL_BY_QUARTER[quarter], ...EVERGREEN_HOTSPOTS];
}

const LOCAL_EXTRA_HOTSPOTS: Array<{ topic: string; tone: Tone; tag: string; reason: string }> = [
  { topic: '猫咪突然乱尿在床上不是报复！3步区分发情、应激与自发性膀胱炎', tone: 'science', tag: '高频痛点', reason: '搜索量常年居高不下，极易被收藏转发' },
  { topic: '多猫家庭总是打架哈气？新猫隔离与气味交换 14 天标准流程', tone: 'science', tag: '多猫刚需', reason: '二胎猫家庭核心痛点，实操步骤清晰' },
  { topic: '从不敢靠近人到主动翻肚皮：收养一只胆小流浪猫的第 100 天', tone: 'story', tag: '治愈连载', reason: '成长对比反差强，适合图集或长文叙事' },
  { topic: '给猫剪指甲像拆炸弹？实测 3 种保定手法让逆子乖乖伸爪', tone: 'roast', tag: '实用吐槽', reason: '兼具搞笑画面感与实用干货，评论区共鸣强' },
  { topic: '猫粮配料表里的“肉粉”和“鲜肉”差在哪？30 秒看懂避坑口诀', tone: 'science', tag: '成分避坑', reason: '消费决策刚需，适合兴趣卡与科普长文' },
];

/** 零密钥本地提炼一批面向当前平台的热点选题（按批号轮换不重样） */
export function curateLocalHotspotsForPlatform(
  platform: PlatformId,
  batchSeed = 0,
): HotspotSuggestion[] {
  const rotated = LOCAL_EXTRA_HOTSPOTS.map((_, i) => LOCAL_EXTRA_HOTSPOTS[(i + batchSeed) % LOCAL_EXTRA_HOTSPOTS.length]);
  return rotated.slice(0, 4).map((item, idx) => ({
    id: `cur-${batchSeed}-${idx}`,
    topic: item.topic,
    tone: item.tone,
    platform,
    tag: item.tag,
    reason: item.reason,
  }));
}

/** 离线爆款文案拆解：从粘贴的爆款标题/正文提取核心关键词，拆解为 3 个不同调性的猫宠切入选题 */
export function decomposeViralCopyLocally(rawText: string, targetPlatform: PlatformId): HotspotSuggestion[] {
  const clean = rawText
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[#【】\[\]()（）《》""“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const firstSentence = clean.split(/[。！？!?\n]/).find((s) => s.trim().length >= 4)?.trim() || clean;
  const core = Array.from(firstSentence).slice(0, 18).join('').trim() || '日常科学养猫细节';

  return [
    {
      id: `dec-sci-${Date.now().toString(36)}`,
      topic: `别盲目跟风！从兽医与成分视角拆解「${core}」背后的科学养猫逻辑`,
      tone: 'science',
      platform: targetPlatform,
      tag: '科普拆解',
      reason: '承接原爆款注意力，用避坑/实测角度建立专业信任',
    },
    {
      id: `dec-sto-${Date.now().toString(36)}`,
      topic: `看到「${core}」突然破防：养猫之后才懂的那些被小生命温柔接住的瞬间`,
      tone: 'story',
      platform: targetPlatform,
      tag: '情绪共鸣',
      reason: '借势热点切入人猫情感共鸣，拉高点赞与评论分享',
    },
    {
      id: `dec-roa-${Date.now().toString(36)}`,
      topic: `关于「${core}」：别人家都是天使猫，我家主子每天都在上演喜剧现场`,
      tone: 'roast',
      platform: targetPlatform,
      tag: '反差吐槽',
      reason: '用反差感与自嘲撬动评论区铲屎官晒猫互动',
    },
  ];
}

/** 为本周 7 天生成不重样的错峰排期方案（跳过已有排期的日期） */
export function buildWeeklySchedulePlan(
  weekDates: string[],
  occupiedDates: Set<string>,
  preferredPlatform: PlatformId,
  referenceDate: Date = new Date(),
): Array<{ date: string; topic: string; tone: Tone; platform: PlatformId }> {
  const pool = getSeasonalHotspots(referenceDate);
  // 周一到周日错峰调性节奏：科普 → 故事 → 科普 → 吐槽 → 科普 → 故事 → 吐槽
  const toneOrder: Tone[] = ['science', 'story', 'science', 'roast', 'science', 'story', 'roast'];
  const usedTopics = new Set<string>();
  const results: Array<{ date: string; topic: string; tone: Tone; platform: PlatformId }> = [];

  weekDates.forEach((date, idx) => {
    if (occupiedDates.has(date)) return;
    const wantedTone = toneOrder[idx % toneOrder.length];
    const match =
      pool.find((h) => h.tone === wantedTone && !usedTopics.has(h.topic)) ||
      pool.find((h) => !usedTopics.has(h.topic)) ||
      pool[idx % pool.length];
    usedTopics.add(match.topic);
    results.push({
      date,
      topic: match.topic,
      tone: match.tone,
      platform: idx % 2 === 0 ? preferredPlatform : match.platform,
    });
  });

  return results;
}

const SERIES_EPISODE_ARCS: Array<{ suffix: string; tone: Tone }> = [
  { suffix: '入门认知与必备准备清单', tone: 'science' },
  { suffix: '新手最容易踩的 3 个高频误区', tone: 'science' },
  { suffix: '真实养猫日常实操与细节拆解', tone: 'story' },
  { suffix: '低成本进阶方案与避坑对比', tone: 'science' },
  { suffix: '铲屎官真实翻车合集与搞笑复盘', tone: 'roast' },
  { suffix: '异常信号居家排查与就医红线', tone: 'science' },
  { suffix: '全系列一图自查总结与评论区答疑', tone: 'story' },
];

/** 一键策划 3–7 期专题连载并排入连续日期 */
export function buildSeriesSchedulePlan(args: {
  seriesTitle: string;
  episodes: 3 | 5 | 7;
  startDateIso: string;
  platform: PlatformId;
  toneMode?: 'auto' | Tone;
}): Array<{ date: string; topic: string; tone: Tone; platform: PlatformId }> {
  const cleanTitle = args.seriesTitle.trim() || '新手科学养猫专题';
  const count = Math.max(3, Math.min(7, args.episodes));
  const out: Array<{ date: string; topic: string; tone: Tone; platform: PlatformId }> = [];

  for (let i = 0; i < count; i++) {
    const arc = SERIES_EPISODE_ARCS[i % SERIES_EPISODE_ARCS.length];
    const tone: Tone = args.toneMode && args.toneMode !== 'auto' ? args.toneMode : arc.tone;
    out.push({
      date: addDaysIso(args.startDateIso, i),
      topic: `【${cleanTitle} · 第${i + 1}期】${arc.suffix}`,
      tone,
      platform: args.platform,
    });
  }
  return out;
}
