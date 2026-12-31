import type { CatProfile, Draft } from '../types';

export interface VideoStoryboardShot {
  shotNo: number;
  timeRange: string;
  stageLabel: string;
  /** 建议抓拍的真实猫咪动作与景别 */
  catActionShot: string;
  /** 画面居中/底部花字 */
  screenOverlay: string;
  /** 口播台词（含情绪语气提示） */
  voiceover: string;
  /** BGM 或音效提示 */
  bgmCue: string;
}

function stripMd(line: string): string {
  return line
    .replace(/^#+\s*/, '')
    .replace(/^>\s*/, '')
    .replace(/^[-*•]\s+/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .trim();
}

/** 将当前图文草稿一键转化为 45 秒「猫咪实拍抓拍动作 + 花字 + 情绪口播」短视频分镜表 */
export function buildCatVideoStoryboard(
  draft: Draft,
  catProfile?: CatProfile | null,
): VideoStoryboardShot[] {
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic || '养猫日常').trim();
  const catActor = catProfile ? `「${catProfile.name}」（${catProfile.breed}）` : '自家主子';

  const cleanLines = draft.article
    .split(/\r?\n/)
    .map(stripMd)
    .filter((l) => l.length >= 10 && !l.startsWith('#'));

  const hookLine = cleanLines[0] || draft.summary || title;
  const middlePoint = cleanLines[1] || '很多铲屎官一开始都误会了小猫的真实心思。';
  const emotionalTurn =
    cleanLines.find((l) => /心软|治愈|呼噜|其实|十几年|陪伴|真相/.test(l)) ||
    cleanLines[2] ||
    '原来那些让你哭笑不得的小动作，都是它在笨拙地表达在乎。';
  const closingAsk =
    [...cleanLines].reverse().find((l) => /[？?]/.test(l)) ||
    '你家猫也有同款名场面吗？评论区晒图比比看！';

  return [
    {
      shotNo: 1,
      timeRange: '00:00 – 00:04',
      stageLabel: '黄金3秒留人镜',
      catActionShot: `【近景抓拍】推门瞬间或${catActor}突然抬头盯镜头的反差大特写（保留现场自然猫叫/脚步原声）`,
      screenOverlay: title.length > 18 ? `${title.slice(0, 18)}…` : title,
      voiceover: `（语速微快、带悬念或自嘲）养猫的先别划走！${hookLine.slice(0, 46)}`,
      bgmCue: '清脆猫叫原声开场 + 轻快拨弦/生活感卡点切入',
    },
    {
      shotNo: 2,
      timeRange: '00:04 – 00:14',
      stageLabel: '槽点现场还原镜',
      catActionShot: `【中景实拍】拍${catActor}干坏事/高冷甩尾巴/蹲在猫砂盆或纸箱边的真实生活画面`,
      screenOverlay: '理想养猫 vs 现实受难现场',
      voiceover: `（接地气吐槽语气）以前我总觉得它是故意气我——${middlePoint.slice(0, 54)}`,
      bgmCue: '搞笑滑稽木琴轻音效点缀',
    },
    {
      shotNo: 3,
      timeRange: '00:14 – 00:26',
      stageLabel: '细节微距转折镜',
      catActionShot: `【特写慢放】镜头推近拍小猫粉肉垫、缓慢眨眼或轻轻用脑袋蹭手心的慢动作（0.7x 慢放）`,
      screenOverlay: '直到懂了背后的猫语真相…',
      voiceover: `（语速放缓、声音沉下来）直到后来我才明白：${emotionalTurn.slice(0, 58)}`,
      bgmCue: 'BGM 切入温暖钢琴/木吉他旋律',
    },
    {
      shotNo: 4,
      timeRange: '00:26 – 00:38',
      stageLabel: '暖心陪伴共鸣镜',
      catActionShot: `【暖光氛围镜】傍晚台灯下${catActor}安静趴在脚边或键盘旁打呼噜（可贴近收录真实呼噜白噪音）`,
      screenOverlay: '它只有十几年，却把全部耐心给了你',
      voiceover: `（温柔走心）它不会说漂亮话，但每天等门锁响的那一刻，你就是它的全世界。`,
      bgmCue: '叠加猫咪真实低频呼噜声，拉满治愈感',
    },
    {
      shotNo: 5,
      timeRange: '00:38 – 00:45',
      stageLabel: '评论区晒猫收尾镜',
      catActionShot: `【互动定格镜】摸下巴让${catActor}眯眼仰头享受，画面定格留出底部字幕区`,
      screenOverlay: '评论区晒出你家猫的名字 + 体重！',
      voiceover: `（轻松上扬）${closingAsk.replace(/^[^：:]+[：:]\s*/, '').slice(0, 44)}`,
      bgmCue: '旋律温暖收尾',
    },
  ];
}

export function formatStoryboardText(draft: Draft, catProfile?: CatProfile | null): string {
  const shots = buildCatVideoStoryboard(draft, catProfile);
  return shots
    .map(
      (s) =>
        `【镜头 ${s.shotNo}｜${s.timeRange} · ${s.stageLabel}】\n· 抓拍画面：${s.catActionShot}\n· 画面花字：${s.screenOverlay}\n· 口播台词：${s.voiceover}\n· 声音/BGM：${s.bgmCue}`,
    )
    .join('\n\n');
}

export function buildStoryboardCsv(draft: Draft, catProfile?: CatProfile | null): string {
  const shots = buildCatVideoStoryboard(draft, catProfile);
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = [
    ['镜号', '时间段', '叙事阶段', '猫咪实拍抓拍动作', '画面花字', '口播台词', 'BGM与音效'].join(','),
    ...shots.map((s) =>
      [
        String(s.shotNo),
        esc(s.timeRange),
        esc(s.stageLabel),
        esc(s.catActionShot),
        esc(s.screenOverlay),
        esc(s.voiceover),
        esc(s.bgmCue),
      ].join(','),
    ),
  ];
  return `\uFEFF${rows.join('\n')}`;
}
