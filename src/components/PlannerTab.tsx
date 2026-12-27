import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileCheck2,
  Flame,
  Plus,
  Scissors,
  Trash2,
} from 'lucide-react';
import { TONE_META, TONES } from '../constants';
import {
  addDaysIso,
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

type PlannerMode = 'radar' | 'calendar';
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
  const schedule = useStudioStore((s) => s.schedule);
  const setPlatform = useStudioStore((s) => s.setPlatform);
  const setTone = useStudioStore((s) => s.setTone);
  const setTopic = useStudioStore((s) => s.setTopic);
  const setActiveSubTab = useStudioStore((s) => s.setActiveSubTab);
  const addScheduleItem = useStudioStore((s) => s.addScheduleItem);
  const updateScheduleStatus = useStudioStore((s) => s.updateScheduleStatus);
  const deleteScheduleItem = useStudioStore((s) => s.deleteScheduleItem);
  const fillWeekSchedule = useStudioStore((s) => s.fillWeekSchedule);
  const startWritingFromSchedule = useStudioStore((s) => s.startWritingFromSchedule);
  const showToast = useStudioStore((s) => s.showToast);

  const todayIso = useMemo(() => formatDateIso(new Date()), []);
  const [mode, setMode] = useState<PlannerMode>('radar');
  const [calendarView, setCalendarView] = useState<CalendarView>('week');
  const [anchorIso, setAnchorIso] = useState(todayIso);
  const [selectedDayIso, setSelectedDayIso] = useState(todayIso);

  // 爆款拆解状态
  const [viralInput, setViralInput] = useState('');
  const [decomposed, setDecomposed] = useState<HotspotSuggestion[]>([]);

  // 手动新增排期表单
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDate, setNewDate] = useState(todayIso);
  const [newTopic, setNewTopic] = useState('');
  const [newPlatform, setNewPlatform] = useState<PlatformId>(platform);
  const [newTone, setNewTone] = useState<Tone>('science');

  const seasonalHotspots = useMemo(() => getSeasonalHotspots(new Date()), []);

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
      {/* 顶部双视图分段切换 */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl glass-segmented" role="tablist" aria-label="热点排期视图">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'radar'}
          onClick={() => setMode('radar')}
          className={`studio-focus micro-press inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs transition-colors ${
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
          className={`studio-focus micro-press inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs transition-colors ${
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">当季猫宠热点与常青爆款雷达</span>
              <span className="text-[11px] font-mono text-zinc-500">{new Date().getMonth() + 1} 月推荐</span>
            </div>

            <div className="space-y-2">
              {seasonalHotspots.map((item) => {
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
              })}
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
    </div>
  );
}
