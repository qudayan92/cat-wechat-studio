import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileCheck2,
  Flame,
  Loader2,
  Plus,
  RefreshCw,
  Scissors,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { CHAT_TIMEOUT_MS, TONE_META, TONES } from '../constants';
import { computeReviewAnalytics } from '../lib/analytics';
import { chatCurateHotspots, isApiReady } from '../lib/api';
import {
  addDaysIso,
  curateLocalHotspotsForPlatform,
  decomposeViralCopyLocally,
  formatDateIso,
  getMonthGridDates,
  getSeasonalHotspots,
  getWeekDates,
  parseDateIso,
  type HotspotSuggestion,
} from '../lib/hotspots';
import { getPlatformSpec, PLATFORMS, type PlatformId } from '../lib/platforms';
import { useStudioStore } from '../store/useStudioStore';
import type { ScheduleItem, ScheduleStatus, Tone } from '../types';

type PlannerMode = 'radar' | 'calendar' | 'review';
type CalendarView = 'week' | 'month';

const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

const STATUS_META: Record<
  ScheduleStatus,
  { label: string; next: ScheduleStatus; badgeClass: string; icon: typeof Circle }
> = {
  todo: {
    label: '待写作',
    next: 'drafted',
    badgeClass: 'bg-white/[0.08] text-zinc-300 border-white/[0.12]',
    icon: Circle,
  },
  drafted: {
    label: '已成稿',
    next: 'published',
    badgeClass: 'bg-[#F08A3C]/15 text-[#FAD0AA] border-[#F08A3C]/30',
    icon: FileCheck2,
  },
  published: {
    label: '已发布',
    next: 'todo',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    icon: CheckCircle2,
  },
};

export function PlannerTab() {
  const platform = useStudioStore((s) => s.platform);
  const api = useStudioStore((s) => s.api);
  const schedule = useStudioStore((s) => s.schedule);
  const setPlatform = useStudioStore((s) => s.setPlatform);
  const setTone = useStudioStore((s) => s.setTone);
  const setTopic = useStudioStore((s) => s.setTopic);
  const setActiveSubTab = useStudioStore((s) => s.setActiveSubTab);
  const addScheduleItem = useStudioStore((s) => s.addScheduleItem);
  const updateScheduleStatus = useStudioStore((s) => s.updateScheduleStatus);
  const updateScheduleMetrics = useStudioStore((s) => s.updateScheduleMetrics);
  const deleteScheduleItem = useStudioStore((s) => s.deleteScheduleItem);
  const fillWeekSchedule = useStudioStore((s) => s.fillWeekSchedule);
  const startWritingFromSchedule = useStudioStore((s) => s.startWritingFromSchedule);
  const recordModelUsage = useStudioStore((s) => s.recordModelUsage);
  const showToast = useStudioStore((s) => s.showToast);

  const todayIso = useMemo(() => formatDateIso(new Date()), []);
  const [mode, setMode] = useState<PlannerMode>('radar');
  const [calendarView, setCalendarView] = useState<CalendarView>('week');
  const [anchorIso, setAnchorIso] = useState(todayIso);
  const [selectedDayIso, setSelectedDayIso] = useState(todayIso);

  // 爆款拆解与热点提炼状态
  const [viralInput, setViralInput] = useState('');
  const [decomposed, setDecomposed] = useState<HotspotSuggestion[]>([]);
  const [curatedHotspots, setCuratedHotspots] = useState<HotspotSuggestion[]>([]);
  const [curating, setCurating] = useState(false);
  const [localBatchSeed, setLocalBatchSeed] = useState(0);
  const [onlyCurrentPlatform, setOnlyCurrentPlatform] = useState(false);

  // 手动新增排期表单
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDate, setNewDate] = useState(todayIso);
  const [newTopic, setNewTopic] = useState('');
  const [newPlatform, setNewPlatform] = useState<PlatformId>(platform);
  const [newTone, setNewTone] = useState<Tone>('science');

  // 数据复盘内联录入表单
  const [editingMetricsId, setEditingMetricsId] = useState<string | null>(null);
  const [mViews, setMViews] = useState('0');
  const [mLikes, setMLikes] = useState('0');
  const [mCollects, setMCollects] = useState('0');
  const [mComments, setMComments] = useState('0');
  const [mFollowers, setMFollowers] = useState('0');
  const [mLandingClicks, setMLandingClicks] = useState('');
  const [mNote, setMNote] = useState('');

  const reviewAnalytics = useMemo(() => computeReviewAnalytics(schedule), [schedule]);
  const sortedReviewItems = useMemo(() => {
    const rank = (s: ScheduleStatus) => (s === 'published' ? 0 : s === 'drafted' ? 1 : 2);
    return [...schedule].sort(
      (a, b) => rank(a.status) - rank(b.status) || b.date.localeCompare(a.date) || b.createdAt - a.createdAt,
    );
  }, [schedule]);

  const openMetricsEditor = (item: ScheduleItem) => {
    setEditingMetricsId(item.id);
    setMViews(String(item.metrics?.views ?? ''));
    setMLikes(String(item.metrics?.likes ?? ''));
    setMCollects(String(item.metrics?.collects ?? ''));
    setMComments(String(item.metrics?.comments ?? ''));
    setMFollowers(String(item.metrics?.followers ?? ''));
    setMLandingClicks(item.metrics?.landingClicks !== undefined ? String(item.metrics.landingClicks) : '');
    setMNote(item.metrics?.note ?? '');
  };

  const handleSaveMetrics = (e: FormEvent, id: string) => {
    e.preventDefault();
    updateScheduleMetrics(id, {
      views: Number(mViews) || 0,
      likes: Number(mLikes) || 0,
      collects: Number(mCollects) || 0,
      comments: Number(mComments) || 0,
      followers: Number(mFollowers) || 0,
      landingClicks: mLandingClicks.trim() !== '' ? Number(mLandingClicks) || 0 : undefined,
      note: mNote,
    });
    setEditingMetricsId(null);
  };

  const handleComposeByCombo = (targetPlatform: PlatformId, targetTone: Tone) => {
    setPlatform(targetPlatform);
    setTone(targetTone);
    setActiveSubTab('compose');
    showToast(`已按「${getPlatformSpec(targetPlatform).shortName} · ${TONE_META[targetTone].label}」最强组合开写`);
  };

  const seasonalHotspots = useMemo(() => getSeasonalHotspots(new Date()), []);
  const activePlatformSpec = getPlatformSpec(platform);
  const displayedHotspots = useMemo(() => {
    const merged = [...curatedHotspots, ...seasonalHotspots];
    if (!onlyCurrentPlatform) return merged;
    return merged.filter((h) => h.platform === platform);
  }, [curatedHotspots, onlyCurrentPlatform, platform, seasonalHotspots]);

  const handleCurateHotspots = async () => {
    if (curating) return;
    if (!isApiReady(api)) {
      const nextSeed = localBatchSeed + 1;
      setLocalBatchSeed(nextSeed);
      const localItems = curateLocalHotspotsForPlatform(platform, nextSeed);
      setCuratedHotspots(localItems);
      showToast(`已为「${activePlatformSpec.shortName}」刷新 ${localItems.length} 条精选热点`);
      return;
    }

    setCurating(true);
    try {
      const month = new Date().getMonth() + 1;
      const aiItems = await chatCurateHotspots(api, activePlatformSpec.name, month, viralInput.trim(), {
        timeoutMs: CHAT_TIMEOUT_MS,
        onUsage: (u) =>
          recordModelUsage({
            model: u.model,
            kind: 'text',
            promptTokens: u.promptTokens,
            completionTokens: u.completionTokens,
            imageTokens: 0,
            totalTokens: u.totalTokens,
            detail: `热点提炼 · ${activePlatformSpec.shortName}`,
          }),
      });
      setCuratedHotspots(
        aiItems.map((item, idx) => ({
          id: `ai-hot-${Date.now()}-${idx}`,
          topic: item.topic,
          tone: item.tone,
          platform,
          tag: item.tag,
          reason: item.reason,
        })),
      );
      showToast(`AI 已为「${activePlatformSpec.shortName}」实时提炼 ${aiItems.length} 条热点选题`);
    } catch (err) {
      const nextSeed = localBatchSeed + 1;
      setLocalBatchSeed(nextSeed);
      setCuratedHotspots(curateLocalHotspotsForPlatform(platform, nextSeed));
      showToast(`AI 提炼失败，已回退本地热点：${err instanceof Error ? err.message : String(err)}`, true);
    } finally {
      setCurating(false);
    }
  };

  const weekDates = useMemo(() => getWeekDates(anchorIso), [anchorIso]);
  const anchorDate = useMemo(() => parseDateIso(anchorIso), [anchorIso]);
  const monthGrid = useMemo(
    () => getMonthGridDates(anchorDate.getFullYear(), anchorDate.getMonth()),
    [anchorDate],
  );

  const scheduleByDate = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    for (const item of schedule) {
      const list = map.get(item.date) || [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [schedule]);

  const counts = useMemo(() => {
    let todo = 0;
    let drafted = 0;
    let published = 0;
    for (const item of schedule) {
      if (item.status === 'todo') todo += 1;
      else if (item.status === 'drafted') drafted += 1;
      else published += 1;
    }
    return { todo, drafted, published };
  }, [schedule]);

  const handleDecompose = () => {
    if (!viralInput.trim()) {
      showToast('请先粘贴一段爆款标题或正文片段', true);
      return;
    }
    const items = decomposeViralCopyLocally(viralInput, platform);
    setDecomposed(items);
    showToast('已拆解出 3 个不同调性的猫宠切入选题');
  };

  const handleComposeDirectly = (item: HotspotSuggestion) => {
    setPlatform(item.platform);
    setTone(item.tone);
    setTopic(item.topic);
    setActiveSubTab('compose');
    showToast(`已带入【${getPlatformSpec(item.platform).shortName}】选题，可直接生成`);
  };

  const handleQuickAddToSchedule = (item: HotspotSuggestion) => {
    // 优先排到今天，如果今天已有则顺延到下一个空日
    let targetDate = todayIso;
    for (let i = 0; i < 14; i++) {
      const candidate = addDaysIso(todayIso, i);
      if (!scheduleByDate.has(candidate)) {
        targetDate = candidate;
        break;
      }
    }
    addScheduleItem({
      date: targetDate,
      topic: item.topic,
      platform: item.platform,
      tone: item.tone,
    });
  };

  const handleManualAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newTopic.trim()) {
      showToast('请输入排期选题内容', true);
      return;
    }
    addScheduleItem({
      date: newDate || todayIso,
      topic: newTopic,
      platform: newPlatform,
      tone: newTone,
    });
    setNewTopic('');
    setShowAddForm(false);
  };

  const shiftRange = (dir: -1 | 1) => {
    if (calendarView === 'week') {
      setAnchorIso((cur) => addDaysIso(cur, dir * 7));
    } else {
      const dt = parseDateIso(anchorIso);
      dt.setMonth(dt.getMonth() + dir);
      setAnchorIso(formatDateIso(dt));
    }
  };

  const renderScheduleCard = (item: ScheduleItem) => {
    const st = STATUS_META[item.status];
    const StatusIcon = st.icon;
    const pSpec = getPlatformSpec(item.platform);
    return (
      <div
        key={item.id}
        className="p-3 rounded-xl glass-subcard flex items-start justify-between gap-2.5 transition-colors hover:bg-white/[0.07]"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-medium text-zinc-100 leading-relaxed break-words">{item.topic}</p>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/15 text-[#FAD0AA]">{pSpec.shortName}</span>
            <span className="px-2 py-0.5 rounded-md bg-white/[0.07] text-zinc-300">
              {TONE_META[item.tone]?.label ?? item.tone}
            </span>
            <button
              type="button"
              title="点击切换状态（待写作 → 已成稿 → 已发布）"
              onClick={() => updateScheduleStatus(item.id, st.next)}
              className={`studio-focus inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] transition-colors ${st.badgeClass}`}
            >
              <StatusIcon className="w-3 h-3" strokeWidth={1.85} />
              <span>{st.label}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => startWritingFromSchedule(item.id)}
            className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-zinc-100 hover:text-white whitespace-nowrap"
          >
            <span>{item.draftId ? '继续编辑' : '去创作'}</span>
            <ArrowRight className="w-3 h-3 text-[#F08A3C]" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            aria-label={`删除排期 ${item.topic}`}
            onClick={() => deleteScheduleItem(item.id)}
            className="studio-focus p-1 rounded-lg text-zinc-500 hover:text-red-300 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="p-5 space-y-5">
      {/* 顶部三视图分段切换 */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl glass-segmented" role="tablist" aria-label="热点排期视图">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'radar'}
          onClick={() => setMode('radar')}
          className={`studio-focus micro-press inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs transition-colors whitespace-nowrap ${
            mode === 'radar'
              ? 'glass-thumb-active font-medium text-white'
              : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
          }`}
        >
          <Flame className={`w-3.5 h-3.5 ${mode === 'radar' ? 'text-[#F08A3C]' : 'text-zinc-400'}`} strokeWidth={1.75} />
          <span>热点雷达</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'calendar'}
          onClick={() => setMode('calendar')}
          className={`studio-focus micro-press inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs transition-colors whitespace-nowrap ${
            mode === 'calendar'
              ? 'glass-thumb-active font-medium text-white'
              : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
          }`}
        >
          <CalendarDays
            className={`w-3.5 h-3.5 ${mode === 'calendar' ? 'text-[#F08A3C]' : 'text-zinc-400'}`}
            strokeWidth={1.75}
          />
          <span>内容日历</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'review'}
          onClick={() => setMode('review')}
          className={`studio-focus micro-press inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs transition-colors whitespace-nowrap ${
            mode === 'review'
              ? 'glass-thumb-active font-medium text-white'
              : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
          }`}
        >
          <BarChart3
            className={`w-3.5 h-3.5 ${mode === 'review' ? 'text-[#F08A3C]' : 'text-zinc-400'}`}
            strokeWidth={1.75}
          />
          <span>数据复盘</span>
        </button>
      </div>

      {/* ==================== 视图 1：热点雷达 ==================== */}
      {mode === 'radar' && (
        <div key="radar" className="space-y-5 panel-enter">
          {/* 粘贴爆款文案一键拆选题 */}
          <div className="p-4 rounded-2xl glass-subcard space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                <Scissors className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
                <span>粘贴爆款文案 · 一键拆猫宠选题</span>
              </div>
              <span className="text-[11px] text-zinc-500">自动拆成科普 / 故事 / 吐槽 3 个角度</span>
            </div>

            <textarea
              aria-label="粘贴爆款标题或正文片段"
              rows={2}
              value={viralInput}
              onChange={(e) => setViralInput(e.target.value)}
              placeholder="粘贴小红书、公众号或抖音看到的爆款标题/段落，例如：为什么越贵的猫粮猫咪反而越不爱吃？"
              className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 leading-relaxed resize-none"
            />

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleDecompose}
                className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-medium"
              >
                <span>拆解为 3 个猫宠选题</span>
              </button>
            </div>

            {decomposed.length > 0 && (
              <div className="space-y-2 pt-2 hairline-t">
                {decomposed.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-black/20 border border-white/[0.08] space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-zinc-100 leading-relaxed">{item.topic}</p>
                      <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/15 text-[#FAD0AA] text-[10px] shrink-0">
                        {item.tag}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-zinc-400">{item.reason}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickAddToSchedule(item)}
                          className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-zinc-200 hover:text-white"
                        >
                          <CalendarPlus className="w-3 h-3" strokeWidth={1.75} />
                          <span>加入排期</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleComposeDirectly(item)}
                          className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium"
                        >
                          <span>去创作</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 季节与常青猫宠热点雷达 */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-zinc-300">当季猫宠热点与常青爆款雷达</span>
                <span className="text-[11px] font-mono text-zinc-500">{new Date().getMonth() + 1} 月推荐</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOnlyCurrentPlatform((v) => !v)}
                  className={`studio-focus px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                    onlyCurrentPlatform
                      ? 'accent-chip-active'
                      : 'glass-subcard text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {onlyCurrentPlatform ? `仅看${activePlatformSpec.shortName}` : '全部平台'}
                </button>
                <button
                  type="button"
                  disabled={curating}
                  onClick={() => void handleCurateHotspots()}
                  className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-[#FAD0AA] hover:text-white disabled:opacity-50 whitespace-nowrap"
                >
                  {curating ? (
                    <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.8} />
                  ) : (
                    <RefreshCw className="w-3 h-3" strokeWidth={1.8} />
                  )}
                  <span>{curating ? '提炼中…' : `提炼${activePlatformSpec.shortName}热点`}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {displayedHotspots.length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center rounded-2xl glass-subcard">
                  当前平台暂无内置热点，点击右上角「提炼{activePlatformSpec.shortName}热点」即可一键生成。
                </p>
              ) : (
                displayedHotspots.map((item) => {
                  const pSpec = getPlatformSpec(item.platform);
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl glass-subcard hover:bg-white/[0.07] transition-colors space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-zinc-100 leading-relaxed">{item.topic}</p>
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.08] text-zinc-300 text-[10px] shrink-0">
                          {item.tag}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 text-zinc-400">
                          <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/15 text-[#FAD0AA]">{pSpec.shortName}</span>
                          <span>{TONE_META[item.tone].label}</span>
                          <span className="text-zinc-500">· {item.reason}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleQuickAddToSchedule(item)}
                            className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-zinc-200 hover:text-white"
                          >
                            <CalendarPlus className="w-3 h-3" strokeWidth={1.75} />
                            <span>加入排期</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleComposeDirectly(item)}
                            className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#FAD0AA] hover:text-white"
                          >
                            <span>去创作</span>
                            <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 视图 2：内容日历排期 ==================== */}
      {mode === 'calendar' && (
        <div key="calendar" className="space-y-4 panel-enter">
          {/* 顶部工具条 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div className="inline-flex p-0.5 rounded-lg glass-segmented">
                <button
                  type="button"
                  onClick={() => setCalendarView('week')}
                  className={`studio-focus px-2.5 py-1 rounded-md text-[11px] transition-colors ${
                    calendarView === 'week' ? 'glass-thumb-active text-white font-medium' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  周视图
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarView('month')}
                  className={`studio-focus px-2.5 py-1 rounded-md text-[11px] transition-colors ${
                    calendarView === 'month' ? 'glass-thumb-active text-white font-medium' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  月视图
                </button>
              </div>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  aria-label="上一周期"
                  onClick={() => shiftRange(-1)}
                  className="studio-focus p-1.5 rounded-lg glass-btn text-zinc-300 hover:text-white"
                >
                  <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnchorIso(todayIso);
                    setSelectedDayIso(todayIso);
                  }}
                  className="studio-focus px-2.5 py-1 rounded-lg glass-btn text-[11px] text-zinc-200 font-mono tabular-nums"
                >
                  {calendarView === 'week'
                    ? `${weekDates[0].slice(5)} ~ ${weekDates[6].slice(5)}`
                    : `${anchorDate.getFullYear()}-${String(anchorDate.getMonth() + 1).padStart(2, '0')}`}
                </button>
                <button
                  type="button"
                  aria-label="下一周期"
                  onClick={() => shiftRange(1)}
                  className="studio-focus p-1.5 rounded-lg glass-btn text-zinc-300 hover:text-white"
                >
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="studio-focus micro-press whitespace-nowrap glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:text-white"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>新增排期</span>
              </button>
              <button
                type="button"
                onClick={() => fillWeekSchedule(anchorIso)}
                className="studio-focus micro-press whitespace-nowrap glass-cta-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
              >
                <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>一键排满本周 7 天</span>
              </button>
            </div>
          </div>

          {/* 状态统计条 */}
          <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11px] text-zinc-400">
            <span>
              共 <strong className="text-zinc-200 font-mono">{schedule.length}</strong> 条排期
            </span>
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>待写作 {counts.todo}</span>
              <span className="text-[#FAD0AA]">已成稿 {counts.drafted}</span>
              <span className="text-emerald-300">已发布 {counts.published}</span>
            </div>
          </div>

          {/* 手动新增排期表单 */}
          {showAddForm && (
            <form onSubmit={handleManualAddSubmit} className="p-3.5 rounded-2xl glass-subcard space-y-2.5 panel-enter">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  aria-label="排期日期"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="studio-focus glass-input px-2.5 py-1.5 rounded-xl text-xs font-mono text-zinc-100"
                />
                <select
                  aria-label="排期目标平台"
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value as PlatformId)}
                  className="studio-focus glass-input px-2.5 py-1.5 rounded-xl text-xs text-zinc-100"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#16171E]">
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="排期内容调性"
                  value={newTone}
                  onChange={(e) => setNewTone(e.target.value as Tone)}
                  className="studio-focus glass-input px-2.5 py-1.5 rounded-xl text-xs text-zinc-100"
                >
                  {TONES.map((t) => (
                    <option key={t} value={t} className="bg-[#16171E]">
                      {TONE_META[t].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="输入排期选题，例如：换季猫咪软便怎么居家排查"
                  className="studio-focus glass-input flex-1 px-3 py-2 rounded-xl text-xs text-white placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  className="studio-focus micro-press glass-cta-primary px-4 py-2 rounded-xl text-xs font-medium shrink-0"
                >
                  保存
                </button>
              </div>
            </form>
          )}

          {/* 周视图列表 */}
          {calendarView === 'week' && (
            <div className="space-y-2.5">
              {weekDates.map((iso, idx) => {
                const items = scheduleByDate.get(iso) || [];
                const isToday = iso === todayIso;
                return (
                  <div
                    key={iso}
                    className={`p-3 rounded-2xl border space-y-2 ${
                      isToday
                        ? 'bg-[#F08A3C]/[0.06] border-[#F08A3C]/25'
                        : 'bg-white/[0.02] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`font-medium ${isToday ? 'text-[#FAD0AA]' : 'text-zinc-300'}`}>
                          {WEEKDAY_LABELS[idx]}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500 tabular-nums">{iso}</span>
                        {isToday && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F08A3C]/20 text-[#FAD0AA] text-[10px]">
                            今天
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewDate(iso);
                          setShowAddForm(true);
                        }}
                        className="studio-focus text-[11px] text-zinc-400 hover:text-white transition-colors"
                      >
                        + 添加
                      </button>
                    </div>

                    {items.length === 0 ? (
                      <p className="text-[11px] text-zinc-500 pl-0.5">暂无排期</p>
                    ) : (
                      <div className="space-y-2">{items.map(renderScheduleCard)}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 月视图网格 + 选中日明细 */}
          {calendarView === 'month' && (
            <div className="space-y-3">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-zinc-500">
                {WEEKDAY_LABELS.map((w) => (
                  <span key={w} className="py-1">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthGrid.map(({ iso, inMonth }) => {
                  const items = scheduleByDate.get(iso) || [];
                  const isToday = iso === todayIso;
                  const isSelected = iso === selectedDayIso;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelectedDayIso(iso)}
                      className={`studio-focus min-h-[58px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                        isSelected
                          ? 'accent-chip-active'
                          : isToday
                            ? 'bg-[#F08A3C]/10 border-[#F08A3C]/30 text-zinc-100'
                            : inMonth
                              ? 'glass-subcard text-zinc-200 hover:bg-white/[0.07]'
                              : 'bg-white/[0.01] border-transparent text-zinc-600'
                      }`}
                    >
                      <span className="font-mono text-[11px] tabular-nums">{Number(iso.slice(8))}</span>
                      {items.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap">
                          {items.slice(0, 3).map((it) => (
                            <span
                              key={it.id}
                              className={`w-1.5 h-1.5 rounded-full ${
                                it.status === 'published'
                                  ? 'bg-emerald-400'
                                  : it.status === 'drafted'
                                    ? 'bg-[#F08A3C]'
                                    : 'bg-zinc-400'
                              }`}
                            />
                          ))}
                          {items.length > 3 && <span className="text-[9px] text-zinc-400">+{items.length - 3}</span>}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 hairline-t space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium font-mono tabular-nums">{selectedDayIso} 排期明细</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewDate(selectedDayIso);
                      setShowAddForm(true);
                    }}
                    className="studio-focus text-[11px] text-[#FAD0AA] hover:text-white"
                  >
                    + 在此日添加
                  </button>
                </div>
                {(scheduleByDate.get(selectedDayIso) || []).length === 0 ? (
                  <p className="text-xs text-zinc-500 py-3 text-center">当天暂无排期</p>
                ) : (
                  <div className="space-y-2">{(scheduleByDate.get(selectedDayIso) || []).map(renderScheduleCard)}</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 视图 3：发布数据复盘与爆款洞察 ==================== */}
      {mode === 'review' && (
        <div key="review" className="space-y-5 panel-enter">
          {/* 4 项核心 KPI 卡片 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3.5 rounded-2xl glass-subcard space-y-1">
              <div className="text-[11px] text-zinc-400">累计总阅读</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-white">
                {reviewAnalytics.totalViews.toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono">
                已复盘 {reviewAnalytics.trackedCount} 篇
              </div>
            </div>

            <div className="p-3.5 rounded-2xl glass-subcard space-y-1">
              <div className="text-[11px] text-zinc-400">总互动数</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-[#FAD0AA]">
                {reviewAnalytics.totalEngagements.toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-500">点赞 + 收藏 + 评论</div>
            </div>

            <div className="p-3.5 rounded-2xl glass-subcard space-y-1">
              <div className="text-[11px] text-zinc-400">平均互动率</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-emerald-300">
                {reviewAnalytics.avgEngagementRate}%
              </div>
              <div className="text-[10px] text-zinc-500">互动 / 阅读</div>
            </div>

            <div className="p-3.5 rounded-2xl glass-subcard space-y-1">
              <div className="text-[11px] text-zinc-400">累计净涨粉</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-white">
                +{reviewAnalytics.totalFollowers.toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-500">已录入稿件汇总</div>
            </div>
          </div>

          {/* 高转化「平台 × 调性」洞察 */}
          <div className="p-4 rounded-2xl glass-subcard space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                <TrendingUp className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
                <span>高转化「平台 × 调性」洞察</span>
              </div>
              <span className="text-[11px] text-zinc-500">按篇均阅读与互动率排序</span>
            </div>

            {reviewAnalytics.topCombos.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                在下方为已发布排期录入阅读、点赞、收藏与涨粉数据后，这里会自动沉淀你的最强爆款组合。
              </p>
            ) : (
              <div className="space-y-2">
                {reviewAnalytics.topCombos.map((combo, idx) => {
                  const pSpec = getPlatformSpec(combo.platform);
                  return (
                    <div
                      key={combo.key}
                      className="p-3 rounded-xl bg-black/20 border border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="px-1.5 py-0.5 rounded bg-[#F08A3C]/20 text-[#FAD0AA] font-mono text-[10px]">
                            TOP {idx + 1}
                          </span>
                          <span className="font-medium text-zinc-100">{pSpec.shortName}</span>
                          <span className="text-zinc-500">×</span>
                          <span className="text-zinc-200">{TONE_META[combo.tone]?.label ?? combo.tone}</span>
                          <span className="text-[11px] text-zinc-500 font-mono">({combo.posts} 篇)</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 font-mono tabular-nums">
                          <span>篇均阅读 {combo.avgViews.toLocaleString()}</span>
                          <span className="text-emerald-300">互动率 {combo.engagementRate}%</span>
                          <span>净涨粉 +{combo.totalFollowers.toLocaleString()}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleComposeByCombo(combo.platform, combo.tone)}
                        className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0"
                      >
                        <span>按此组合开写</span>
                        <ArrowRight className="w-3 h-3" strokeWidth={1.85} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 单篇数据录入与复盘列表 */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">单篇数据录入与复盘</span>
              {schedule.length === 0 && (
                <button
                  type="button"
                  onClick={() => setMode('calendar')}
                  className="studio-focus text-[11px] text-[#FAD0AA] hover:text-white"
                >
                  去内容日历添加排期 →
                </button>
              )}
            </div>

            {sortedReviewItems.length === 0 ? (
              <div className="p-6 rounded-2xl glass-subcard text-center space-y-2.5">
                <p className="text-xs text-zinc-400">当前排期为空，先去内容日历排期或一键排满本周 7 天。</p>
                <button
                  type="button"
                  onClick={() => {
                    fillWeekSchedule(anchorIso);
                  }}
                  className="studio-focus micro-press glass-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs text-zinc-200 hover:text-white"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.8} />
                  <span>一键生成本周排期</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedReviewItems.map((item) => {
                  const pSpec = getPlatformSpec(item.platform);
                  const st = STATUS_META[item.status];
                  const isEditing = editingMetricsId === item.id;
                  const m = item.metrics;
                  const itemEng = m ? m.likes + m.collects + m.comments : 0;
                  const itemRate = m && m.views > 0 ? ((itemEng / m.views) * 100).toFixed(1) : '0.0';

                  return (
                    <div key={item.id} className="p-3.5 rounded-2xl glass-subcard space-y-2.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="text-xs font-medium text-zinc-100 leading-relaxed break-words">{item.topic}</p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-mono text-zinc-500 tabular-nums">{item.date}</span>
                            <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/15 text-[#FAD0AA]">
                              {pSpec.shortName}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white/[0.07] text-zinc-300">
                              {TONE_META[item.tone]?.label ?? item.tone}
                            </span>
                            <span className={`px-2 py-0.5 rounded-md border text-[10px] ${st.badgeClass}`}>
                              {st.label}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingMetricsId(null) : openMetricsEditor(item))}
                          className="studio-focus micro-press glass-btn px-2.5 py-1 rounded-lg text-[11px] text-zinc-200 hover:text-white whitespace-nowrap shrink-0"
                        >
                          {isEditing ? '收起' : m ? '更新数据' : '录入数据'}
                        </button>
                      </div>

                      {m && !isEditing && (
                        <div className="pt-2 hairline-t space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-mono tabular-nums text-zinc-300">
                            <span>阅读 {m.views.toLocaleString()}</span>
                            <span>点赞 {m.likes.toLocaleString()}</span>
                            <span>收藏 {m.collects.toLocaleString()}</span>
                            <span>评论 {m.comments.toLocaleString()}</span>
                            <span className="text-emerald-300">互动率 {itemRate}%</span>
                            <span className="text-[#FAD0AA]">涨粉 +{m.followers.toLocaleString()}</span>
                            {typeof m.landingClicks === 'number' && m.landingClicks > 0 && (
                              <span className="text-sky-300">
                                落地页跳转 {m.landingClicks.toLocaleString()}
                                {m.views > 0 ? ` (${((m.landingClicks / m.views) * 100).toFixed(1)}%)` : ''}
                              </span>
                            )}
                          </div>
                          {m.note && (
                            <p className="text-[11px] text-zinc-400 leading-relaxed">复盘心得：{m.note}</p>
                          )}
                        </div>
                      )}

                      {isEditing && (
                        <form
                          onSubmit={(e) => handleSaveMetrics(e, item.id)}
                          className="pt-2.5 hairline-t space-y-2.5 panel-enter"
                        >
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            <label className="space-y-1 block">
                              <span className="text-[10px] text-zinc-400 block">阅读/曝光</span>
                              <input
                                type="number"
                                min={0}
                                aria-label="阅读数"
                                value={mViews}
                                onChange={(e) => setMViews(e.target.value)}
                                className="studio-focus glass-input w-full px-2 py-1.5 rounded-lg text-xs font-mono text-white"
                              />
                            </label>
                            <label className="space-y-1 block">
                              <span className="text-[10px] text-zinc-400 block">点赞</span>
                              <input
                                type="number"
                                min={0}
                                aria-label="点赞数"
                                value={mLikes}
                                onChange={(e) => setMLikes(e.target.value)}
                                className="studio-focus glass-input w-full px-2 py-1.5 rounded-lg text-xs font-mono text-white"
                              />
                            </label>
                            <label className="space-y-1 block">
                              <span className="text-[10px] text-zinc-400 block">收藏</span>
                              <input
                                type="number"
                                min={0}
                                aria-label="收藏数"
                                value={mCollects}
                                onChange={(e) => setMCollects(e.target.value)}
                                className="studio-focus glass-input w-full px-2 py-1.5 rounded-lg text-xs font-mono text-white"
                              />
                            </label>
                            <label className="space-y-1 block">
                              <span className="text-[10px] text-zinc-400 block">评论</span>
                              <input
                                type="number"
                                min={0}
                                aria-label="评论数"
                                value={mComments}
                                onChange={(e) => setMComments(e.target.value)}
                                className="studio-focus glass-input w-full px-2 py-1.5 rounded-lg text-xs font-mono text-white"
                              />
                            </label>
                            <label className="space-y-1 block">
                              <span className="text-[10px] text-zinc-400 block">涨粉</span>
                              <input
                                type="number"
                                min={0}
                                aria-label="涨粉数"
                                value={mFollowers}
                                onChange={(e) => setMFollowers(e.target.value)}
                                className="studio-focus glass-input w-full px-2 py-1.5 rounded-lg text-xs font-mono text-white"
                              />
                            </label>
                            <label className="space-y-1 block">
                              <span className="text-[10px] text-zinc-400 block">落地页跳转</span>
                              <input
                                type="number"
                                min={0}
                                aria-label="落地页跳转数"
                                value={mLandingClicks}
                                onChange={(e) => setMLandingClicks(e.target.value)}
                                placeholder="选填"
                                className="studio-focus glass-input w-full px-2 py-1.5 rounded-lg text-xs font-mono text-white placeholder:text-zinc-600"
                              />
                            </label>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              aria-label="复盘心得"
                              value={mNote}
                              onChange={(e) => setMNote(e.target.value)}
                              placeholder="选填：记录爆点或避坑点（如：封面对比图点击率高、痛点开头留存好）"
                              className="studio-focus glass-input flex-1 px-3 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                            />
                            <button
                              type="submit"
                              className="studio-focus micro-press glass-cta-primary px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
                            >
                              保存复盘
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
