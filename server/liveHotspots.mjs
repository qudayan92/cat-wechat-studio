/**
 * 猫宠垂类实时爆款抓取引擎（仅抓取与猫宠/养猫人情绪强相关的公开实时爆款，彻底过滤无关泛新闻）
 * 核心维度：
 *  - warm（治愈温度）：陪伴、救助、独居治愈、人猫羁绊
 *  - roast（真实槽点）：逆子迷惑行为、拆家跑酷、铲屎官卑微反差
 *  - insight（养猫痛点）：科学养猫、换粮软便、避坑、健康焦虑
 */

const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;

const CAT_STRICT_RE =
  /猫|小猫|猫咪|喵星|橘猫|布偶|英短|美短|三花|狸花|奶牛猫|无毛猫|暹罗|缅因|加菲|德文|铲屎官|猫粮|猫砂|猫罐头|猫爬架|吸猫|撸猫|养猫|流浪猫|猫咖|毛孩子|猫条|冻干|猫薄荷|呼噜|踩奶|绝育|猫瘟|传腹|软便|闭尿|黑下巴/i;

/** 仅允许极少数与“养猫人心理/情绪价值”强共鸣的生活议题做白名单借势，彻底排除时政/国际/体育/八卦 */
const PET_LIFESTYLE_WHITELIST_RE =
  /独居|租房|打工人下班|情绪价值|精神内耗|治愈系|孤独感|寒潮降温|返乡留守|上门喂猫|宠物寄养|宠物医院|科学养宠|萌宠/i;

const IRRELEVANT_BLOCK_RE =
  /总统|断交|动武|战争|导弹|关税|外交|美联储|股市|A股|房价|世界杯|奥运|男足|NBA|明星离婚|塌房|演唱会|考研成绩|高考/i;

let cachedPayload = null;
/** F11：记录上一轮抓取的热度基线，用于识别新晋起量与热度飙升爆款 */
const previousHeatByTitle = new Map();
let patrolTimer = null;

function formatViews(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return '实时热门';
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿播放`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万播放`;
  return `${Math.round(n)} 播放`;
}

function formatHeat(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return String(raw || '').trim() || '实时热议';
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿热度`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万热度`;
  return `${Math.round(n)} 热度`;
}

/** 识别爆款背后的情绪维度：warm（治愈温度） / roast（真实槽点） / insight（养猫痛点） */
export function classifyEmotionDimension(title, desc = '') {
  const text = `${title} ${desc}`;
  if (
    /笑|离谱|逆子|拆家|跑酷|搞笑|社死|迷惑|气死|卑微|揍|打架|偷吃|翻车|抓狂|怨种|奇葩|尴尬|吵架|凶|咬|哈气|撒泼|弊端|苦相|嫌弃|委屈|戏精|心眼|高智商|拿捏|头疼|整活|爆笑|反差/.test(
      text,
    )
  ) {
    return {
      emotion: 'roast',
      emotionLabel: '真实槽点',
      tone: 'roast',
      angleNote: '强反差 + 铲屎官共鸣槽点，极易引发评论区晒自家逆子战绩',
    };
  }
  if (
    /救|流浪|收养|治愈|暖|泪目|感人|哭|陪伴|回家|等你|黏人|粘人|撒娇|贴贴|天使|小奶猫|领养|温柔|懂事|呼噜|独居|情绪价值|妈妈|宝宝|长大|时间过得|心软|幸福|乖|萌|可爱|睡着|美男子|一家/.test(
      text,
    )
  ) {
    return {
      emotion: 'warm',
      emotionLabel: '治愈温度',
      tone: 'story',
      angleNote: '直击柔软情绪与人猫羁绊，高完读率、高转发收藏',
    };
  }
  return {
    emotion: 'insight',
    emotionLabel: '养猫痛点',
    tone: 'science',
    angleNote: '解决真实养猫焦虑与避坑需求，实用价值强、适合涨粉留存',
  };
}

/** 从实时猫宠爆款标题与简介中提炼 2–4 个高情绪共鸣词标签 */
export function extractResonanceKeywords(title, desc = '', emotion = 'insight') {
  const text = `${title} ${desc}`;
  const tags = [];
  const rules = [
    { re: /救|流浪|领养|收养|捡/, tag: '#流浪猫双向救赎' },
    { re: /小奶猫|幼猫|奶呼呼|宝宝/, tag: '#奶猫暴击心软' },
    { re: /长大|时间过得|变老|妈妈|陪伴/, tag: '#陪伴倒计时破防' },
    { re: /高智商|心眼|拿捏|成精/, tag: '#高智商猫反拿捏' },
    { re: /拆家|跑酷|偷吃|翻车|逆子|弊端/, tag: '#逆子迷惑行为大赏' },
    { re: /咬|哈气|凶|打架|委屈|苦相/, tag: '#傲娇反差萌' },
    { re: /布偶|英短|美短|橘猫|狸花|三花|奶牛猫|暹罗|缅因|德文/, tag: '#品种性格共鸣' },
    { re: /洗护|洗澡|梳毛|掉毛/, tag: '#洗护粘毛痛点' },
    { re: /猫粮|罐头|挑食|软便|喝水|闭尿|绝育|体检/, tag: '#科学喂养避坑' },
    { re: /独居|下班|回家|治愈|情绪价值/, tag: '#独居下班治愈感' },
  ];

  for (const r of rules) {
    if (r.re.test(text) && !tags.includes(r.tag)) {
      tags.push(r.tag);
      if (tags.length >= 3) break;
    }
  }

  if (tags.length < 2) {
    const fallbackByEmotion = {
      warm: ['#人猫温柔羁绊', '#被小猫接住情绪'],
      roast: ['#铲屎官卑微日常', '#评论区晒猫比惨'],
      insight: ['#养猫人真实痛点', '#新手少走弯路'],
    };
    for (const fb of fallbackByEmotion[emotion] || fallbackByEmotion.insight) {
      if (!tags.includes(fb)) tags.push(fb);
      if (tags.length >= 2) break;
    }
  }

  return tags.slice(0, 4);
}

function guessPlatform(source, emotion) {
  if (source.includes('B站')) return emotion === 'roast' ? 'douyin_card' : 'xiaohongshu';
  if (source.includes('知乎')) return 'zhihu';
  return emotion === 'warm' ? 'wechat' : 'xiaohongshu';
}

function buildFocusedTopic(rawTitle, isCatDirect, emotion) {
  const clean = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (isCatDirect) return clean;
  const short = clean.length > 18 ? `${clean.slice(0, 18)}…` : clean;
  if (emotion === 'warm') {
    return `围绕「${short}」：独居养猫后才懂，被小猫默默接住坏情绪的瞬间`;
  }
  if (emotion === 'roast') {
    return `围绕「${short}」：表面优雅养猫，背地里天天给逆子收拾残局的真实日常`;
  }
  return `围绕「${short}」：养猫人最该提前准备的居家照顾与避坑清单`;
}

async function fetchJsonWithTimeout(url, fetchImpl = fetch, extraHeaders = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
        Referer: 'https://www.bilibili.com/',
        ...extraHeaders,
      },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** 1. B站「喵星人」专属分区 3 日热榜 (rid=218) — 100% 纯猫咪实时爆款 */
async function fetchBilibiliCatRanking(fetchImpl) {
  const json = await fetchJsonWithTimeout(
    'https://api.bilibili.com/x/web-interface/ranking/region?rid=218&day=3&original=0',
    fetchImpl,
  );
  const list = Array.isArray(json?.data) ? json.data : [];
  return list.slice(0, 20).map((item, idx) => {
    const views = Number(item?.play) || 0;
    const bvid = String(item?.bvid || '').trim();
    return {
      source: 'B站喵星人热榜',
      rawTitle: String(item?.title || '').trim(),
      desc: String(item?.description || '').trim(),
      heatText: `${formatViews(views)}${item?.favorites ? ` · ${item.favorites}收藏` : ''}`,
      heatScore: views || Math.max(5000, 300000 - idx * 8000),
      url: bvid ? `https://www.bilibili.com/video/${bvid}` : '',
      forceCatDirect: true,
    };
  });
}

/** 2. B站「喵星人」分区最新热门动态 (rid=218) */
async function fetchBilibiliCatDynamic(fetchImpl) {
  const json = await fetchJsonWithTimeout(
    'https://api.bilibili.com/x/web-interface/dynamic/region?rid=218&ps=20',
    fetchImpl,
  );
  const list = Array.isArray(json?.data?.archives) ? json.data.archives : [];
  return list.map((item, idx) => {
    const views = Number(item?.stat?.view) || 0;
    const likes = Number(item?.stat?.like) || 0;
    const bvid = String(item?.bvid || '').trim();
    return {
      source: 'B站喵星人新热',
      rawTitle: String(item?.title || '').trim(),
      desc: String(item?.desc || '').trim(),
      heatText: `${formatViews(views)}${likes > 0 ? ` · ${likes}赞` : ''}`,
      heatScore: views || Math.max(2000, 120000 - idx * 4000),
      url: bvid ? `https://www.bilibili.com/video/${bvid}` : '',
      forceCatDirect: true,
    };
  });
}

/** 2.5 B站「喵星人」7 日口碑高藏榜 (rid=218&day=7) — 补充高收藏情绪长尾爆款 */
async function fetchBilibiliCatWeeklyRanking(fetchImpl) {
  const json = await fetchJsonWithTimeout(
    'https://api.bilibili.com/x/web-interface/ranking/region?rid=218&day=7&original=0',
    fetchImpl,
  );
  const list = Array.isArray(json?.data) ? json.data : [];
  return list.slice(0, 15).map((item, idx) => {
    const views = Number(item?.play) || 0;
    const bvid = String(item?.bvid || '').trim();
    return {
      source: 'B站喵星人周榜',
      rawTitle: String(item?.title || '').trim(),
      desc: String(item?.description || '').trim(),
      heatText: `${formatViews(views)}${item?.favorites ? ` · ${item.favorites}收藏` : ''}`,
      heatScore: views || Math.max(4000, 260000 - idx * 7000),
      url: bvid ? `https://www.bilibili.com/video/${bvid}` : '',
      forceCatDirect: true,
    };
  });
}

/** 3. B站「动物圈」总榜 (rid=217) — 严格筛选猫宠相关高播爆款 */
async function fetchBilibiliAnimalRanking(fetchImpl) {
  const json = await fetchJsonWithTimeout(
    'https://api.bilibili.com/x/web-interface/ranking/region?rid=217&day=3&original=0',
    fetchImpl,
  );
  const list = Array.isArray(json?.data) ? json.data : [];
  return list.slice(0, 25).map((item, idx) => {
    const views = Number(item?.play) || 0;
    const bvid = String(item?.bvid || '').trim();
    return {
      source: 'B站动物圈热榜',
      rawTitle: String(item?.title || '').trim(),
      desc: String(item?.description || '').trim(),
      heatText: formatViews(views),
      heatScore: views || Math.max(5000, 250000 - idx * 6000),
      url: bvid ? `https://www.bilibili.com/video/${bvid}` : '',
      forceCatDirect: false,
    };
  });
}

/** 4. 知乎热榜 — 仅严格捞取猫宠原生或养猫人强情绪生活议题，彻底剔除无关时政 */
async function fetchZhihuPetRelevant(fetchImpl) {
  const json = await fetchJsonWithTimeout(
    'https://api.zhihu.com/topstory/hot-list?limit=40',
    fetchImpl,
    { Referer: 'https://www.zhihu.com/' },
  );
  const list = Array.isArray(json?.data) ? json.data : [];
  return list.map((item, idx) => {
    const target = item?.target || {};
    const qid = target?.id;
    return {
      source: '知乎热榜',
      rawTitle: String(target?.title || '').trim(),
      desc: String(target?.excerpt || '').trim(),
      heatText: String(item?.detail_text || '').trim() || '知乎热议',
      heatScore: Math.max(1000, 400000 - idx * 8000),
      url: qid ? `https://www.zhihu.com/question/${qid}` : '',
      forceCatDirect: false,
    };
  });
}

/** 5. 头条热榜 — 同样严格过滤，只保留猫宠原生或强情绪共鸣生活词条 */
async function fetchToutiaoPetRelevant(fetchImpl) {
  const json = await fetchJsonWithTimeout(
    'https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc',
    fetchImpl,
    { Referer: 'https://www.toutiao.com/' },
  );
  const list = Array.isArray(json?.data) ? json.data : [];
  return list.slice(0, 40).map((item, idx) => ({
    source: '头条热榜',
    rawTitle: String(item?.Title || '').trim(),
    desc: '',
    heatText: formatHeat(item?.HotValue),
    heatScore: Number(item?.HotValue) || Math.max(1000, 100000 - idx * 2000),
    url: String(item?.Url || '').trim(),
    forceCatDirect: false,
  }));
}

export function normalizeLiveHotspotItems(rawItems) {
  const seen = new Set();
  const items = [];

  for (const item of rawItems) {
    const rawTitle = String(item?.rawTitle || '').trim();
    if (!rawTitle || rawTitle.length < 4) continue;
    const desc = String(item?.desc || '').trim();
    const fullText = `${rawTitle} ${desc}`;

    // 严格拦截无关时政、财经、体育、娱乐八卦
    if (!item.forceCatDirect && IRRELEVANT_BLOCK_RE.test(fullText)) continue;

    const isCatDirect = Boolean(item.forceCatDirect) || CAT_STRICT_RE.test(fullText);
    const isLifestyleRelevant = !isCatDirect && PET_LIFESTYLE_WHITELIST_RE.test(fullText);

    // 核心原则：不强行硬凑无相关热点，非猫宠且非强共鸣生活议题直接丢弃
    if (!isCatDirect && !isLifestyleRelevant) continue;

    const dedupKey = rawTitle.toLowerCase();
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const cls = classifyEmotionDimension(rawTitle, desc);
    const platform = guessPlatform(item.source, cls.emotion);
    const resonanceKeywords = extractResonanceKeywords(rawTitle, desc, cls.emotion);
    const computedScore = (isCatDirect ? 10_000_000 : 0) + (Number(item.heatScore) || 0);
    const rawHeat = Number(item.heatScore) || 0;
    const prevRawHeat = previousHeatByTitle.get(dedupKey);
    const grewFast = typeof prevRawHeat === 'number' && prevRawHeat > 0 && rawHeat > prevRawHeat * 1.05;
    const isFreshDynamic = item.source === 'B站喵星人新热' && rawHeat >= 15_000;
    const isSurging = Boolean(grewFast || isFreshDynamic);
    const heatDeltaText = grewFast
      ? `热度+${Math.max(5, Math.round(((rawHeat - prevRawHeat) / prevRawHeat) * 100))}%`
      : isFreshDynamic
        ? '新晋飙升'
        : '';
    previousHeatByTitle.set(dedupKey, rawHeat);

    items.push({
      id: `live_${Buffer.from(rawTitle).toString('base64url').slice(0, 14)}`,
      source: item.source,
      rawTitle,
      topic: buildFocusedTopic(rawTitle, isCatDirect, cls.emotion),
      heatText: item.heatText || '实时爆款',
      heatScore: computedScore,
      url: item.url || '',
      isPetNative: isCatDirect,
      emotion: cls.emotion,
      emotionLabel: cls.emotionLabel,
      tone: cls.tone,
      platform,
      tag: `${item.source} · ${cls.emotionLabel}`,
      reason: cls.angleNote,
      resonanceKeywords,
      isSurging,
      heatDeltaText,
    });
  }

  items.sort((a, b) => b.heatScore - a.heatScore);
  // 若首轮冷启动尚无历史快照且动态源未命中高播，将榜单前 2 条高热原生猫宠标记为当前飙升焦点
  const result = items.slice(0, 24);
  if (result.length > 0 && !result.some((it) => it.isSurging)) {
    result.slice(0, 2).forEach((it) => {
      it.isSurging = true;
      it.heatDeltaText = '高热飙升';
    });
  }
  return result;
}

export async function fetchLiveHotspots({ force = false, fetchImpl = fetch } = {}) {
  const now = Date.now();
  if (!force && cachedPayload && now - cachedPayload.fetchedAt < CACHE_TTL_MS) {
    return { ...cachedPayload, cached: true };
  }

  const runners = [
    { name: 'B站喵星人热榜', fn: () => fetchBilibiliCatRanking(fetchImpl) },
    { name: 'B站喵星人周榜', fn: () => fetchBilibiliCatWeeklyRanking(fetchImpl) },
    { name: 'B站喵星人新热', fn: () => fetchBilibiliCatDynamic(fetchImpl) },
    { name: 'B站动物圈热榜', fn: () => fetchBilibiliAnimalRanking(fetchImpl) },
    { name: '知乎猫宠/情绪', fn: () => fetchZhihuPetRelevant(fetchImpl) },
    { name: '头条猫宠/情绪', fn: () => fetchToutiaoPetRelevant(fetchImpl) },
  ];

  const settled = await Promise.all(
    runners.map(async (r) => {
      try {
        const list = await r.fn();
        return { name: r.name, ok: list.length > 0, count: list.length, list };
      } catch (err) {
        return {
          name: r.name,
          ok: false,
          count: 0,
          list: [],
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );

  const allRaw = settled.flatMap((s) => s.list);
  const items = normalizeLiveHotspotItems(allRaw);
  const sources = settled.map(({ name, ok, count }) => ({ name, ok, count }));

  // 若强制刷新因上游短暂风控返回 0 条且已有有效缓存，保留旧缓存避免界面清零
  if (items.length === 0 && cachedPayload && cachedPayload.items.length > 0) {
    return { ...cachedPayload, cached: true, staleFallback: true };
  }

  const payload = {
    ok: true,
    fetchedAt: now,
    cached: false,
    sources,
    items,
  };

  if (items.length > 0) {
    cachedPayload = payload;
  }
  return payload;
}

export function clearLiveHotspotsCache() {
  cachedPayload = null;
  previousHeatByTitle.clear();
}

/** F11：启动后台静默热点巡检定时器（unref 防止阻塞进程退出） */
export function startHotspotBackgroundPatrol(intervalMs = 30 * 60 * 1000) {
  if (patrolTimer) return;
  patrolTimer = setInterval(() => {
    fetchLiveHotspots({ force: true }).catch(() => {});
  }, intervalMs);
  if (typeof patrolTimer.unref === 'function') {
    patrolTimer.unref();
  }
}
