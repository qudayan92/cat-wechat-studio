import { useState, type FormEvent } from 'react';
import { Bookmark, Check, Loader2, Plus, RotateCcw, Shuffle, Square, Terminal, X } from 'lucide-react';
import { DouyinCardEditor } from './DouyinCardEditor';
import { TONE_META, TONES, TOPIC_TEMPLATES } from '../constants';
import { copyText } from '../lib/clipboard';
import { NARRATIVE_ARCS } from '../lib/narrativeArcs';
import { getDefaultPlatformTones, getPlatformSpec, PLATFORMS } from '../lib/platforms';
import { buildMasterPrompt } from '../lib/prompt';
import { extractPersonalWinningFormula } from '../lib/winningFormula';
import { useStudioStore } from '../store/useStudioStore';
import type { Tone } from '../types';

export function PromptConsole() {
  const platform = useStudioStore((s) => s.platform);
  const tone = useStudioStore((s) => s.tone);
  const activeToneOptionId = useStudioStore((s) => s.activeToneOptionId);
  const platformTones = useStudioStore((s) => s.platformTones);
  const topic = useStudioStore((s) => s.topic);
  const wordCount = useStudioStore((s) => s.wordCount);
  const angle = useStudioStore((s) => s.angle);
  const templateOffset = useStudioStore((s) => s.templateOffset);
  const isGenerating = useStudioStore((s) => s.isGenerating);
  const textError = useStudioStore((s) => s.textError);
  const savedTopics = useStudioStore((s) => s.savedTopics);
  const catProfiles = useStudioStore((s) => s.catProfiles);
  const activeCatId = useStudioStore((s) => s.activeCatId);
  const coStarCatIds = useStudioStore((s) => s.coStarCatIds);
  const narrativeArc = useStudioStore((s) => s.narrativeArc);
  const useWinningFormula = useStudioStore((s) => s.useWinningFormula);
  const schedule = useStudioStore((s) => s.schedule);
  const styleSamples = useStudioStore((s) => s.styleSamples);
  const activeStyleSampleId = useStudioStore((s) => s.activeStyleSampleId);
  const sponsoredBrief = useStudioStore((s) => s.sponsoredBrief);

  const setPlatform = useStudioStore((s) => s.setPlatform);
  const setTone = useStudioStore((s) => s.setTone);
  const selectPlatformTone = useStudioStore((s) => s.selectPlatformTone);
  const addPlatformTone = useStudioStore((s) => s.addPlatformTone);
  const deletePlatformTone = useStudioStore((s) => s.deletePlatformTone);
  const resetPlatformTones = useStudioStore((s) => s.resetPlatformTones);
  const setTopic = useStudioStore((s) => s.setTopic);
  const shuffleTemplates = useStudioStore((s) => s.shuffleTemplates);
  const setWordCount = useStudioStore((s) => s.setWordCount);
  const setAngle = useStudioStore((s) => s.setAngle);
  const generateDraft = useStudioStore((s) => s.generateDraft);
  const cancelGenerate = useStudioStore((s) => s.cancelGenerate);
  const switchTextModelAndRetry = useStudioStore((s) => s.switchTextModelAndRetry);
  const toggleSaveCurrentTopic = useStudioStore((s) => s.toggleSaveCurrentTopic);
  const deleteSavedTopic = useStudioStore((s) => s.deleteSavedTopic);
  const selectCatProfile = useStudioStore((s) => s.selectCatProfile);
  const toggleCoStarCat = useStudioStore((s) => s.toggleCoStarCat);
  const setNarrativeArc = useStudioStore((s) => s.setNarrativeArc);
  const setUseWinningFormula = useStudioStore((s) => s.setUseWinningFormula);
  const addCatProfile = useStudioStore((s) => s.addCatProfile);
  const deleteCatProfile = useStudioStore((s) => s.deleteCatProfile);
  const selectStyleSample = useStudioStore((s) => s.selectStyleSample);
  const addStyleSample = useStudioStore((s) => s.addStyleSample);
  const deleteStyleSample = useStudioStore((s) => s.deleteStyleSample);
  const setSponsoredBrief = useStudioStore((s) => s.setSponsoredBrief);
  const showToast = useStudioStore((s) => s.showToast);

  const [showSaved, setShowSaved] = useState(false);
  const [manageTones, setManageTones] = useState(false);
  const [manageCats, setManageCats] = useState(false);
  const [showAdvancedBrief, setShowAdvancedBrief] = useState(false);
  const [newSampleTitle, setNewSampleTitle] = useState('');
  const [newSampleExcerpt, setNewSampleExcerpt] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatBreed, setNewCatBreed] = useState('');
  const [newCatAge, setNewCatAge] = useState('');
  const [newCatPersonality, setNewCatPersonality] = useState('');
  const [newCatVisual, setNewCatVisual] = useState('');
  const [newToneLabel, setNewToneLabel] = useState('');
  const [newToneBase, setNewToneBase] = useState<Tone>('science');
  const [shuffleRot, setShuffleRot] = useState(0);
  const [promptCopied, setPromptCopied] = useState(false);
  const isCurrentSaved = savedTopics.some((t) => t.text === topic.trim());

  const currentTones = platformTones[platform] || getDefaultPlatformTones(platform);
  const activeToneOpt = currentTones.find((t) => t.id === activeToneOptionId) || currentTones[0];
  const currentAngles = activeToneOpt?.angles?.length ? activeToneOpt.angles : TONE_META[tone].angles;

  const templates = TOPIC_TEMPLATES[tone];
  const visibleTemplates = Array.from({ length: Math.min(3, templates.length) }, (_, i) => {
    return templates[(templateOffset + i) % templates.length];
  });

  const handleShuffle = () => {
    setShuffleRot((r) => r + 180);
    shuffleTemplates();
  };

  const handleAddToneSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newToneLabel.trim()) return;
    addPlatformTone(newToneLabel, newToneBase);
    setNewToneLabel('');
  };

  const handleAddCatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    addCatProfile({
      name: newCatName,
      breed: newCatBreed,
      age: newCatAge,
      personality: newCatPersonality,
      visualPrompt: newCatVisual,
    });
    setNewCatName('');
    setNewCatBreed('');
    setNewCatAge('');
    setNewCatPersonality('');
    setNewCatVisual('');
  };

  const spec = getPlatformSpec(platform);
  const activeCat = activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null;
  const coCats = activeCat
    ? catProfiles.filter((c) => c.id !== activeCat.id && coStarCatIds.includes(c.id))
    : [];
  const activeStyle = activeStyleSampleId ? styleSamples.find((s) => s.id === activeStyleSampleId) || null : null;
  const personalFormula = extractPersonalWinningFormula(schedule);

  const handleAddSampleSubmit = (e: FormEvent) => {
    e.preventDefault();
    addStyleSample(newSampleTitle, newSampleExcerpt);
    if (newSampleTitle.trim() && newSampleExcerpt.trim().length >= 20) {
      setNewSampleTitle('');
      setNewSampleExcerpt('');
    }
  };

  const handleCopyPrompt = async () => {
    const ok = await copyText(
      buildMasterPrompt({
        platform,
        topic,
        tone,
        toneLabel: activeToneOpt?.label,
        wordCount,
        angle,
        catProfile: activeCat,
        coCats,
        narrativeArc,
        winningFormulaNote: useWinningFormula ? personalFormula.promptNote : undefined,
        styleSample: activeStyle,
        sponsoredBrief: sponsoredBrief.enabled ? sponsoredBrief : null,
      }),
    );
    if (ok) {
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 1500);
    }
    showToast(ok ? `已复制「${spec.name}」提示词` : '复制失败', !ok);
  };

  return (
    <div className="space-y-4">
      <div className="glass-panel rounded-[22px] p-5 space-y-5">
        {/* 发布平台切换（切换后自动适配字数档位、写作结构与配图比例） */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">发布平台</span>
            <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
              推荐配图 {spec.imageSlots.map((s) => `${s.width}×${s.height}`).join(' / ')}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="选择目标发布平台">
            {PLATFORMS.map((p) => {
              const active = p.id === platform;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPlatform(p.id)}
                  className={`studio-focus micro-press px-2.5 py-1.5 rounded-xl text-xs border transition-colors ${
                    active
                      ? 'accent-chip-active font-medium'
                      : 'glass-subcard text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.07]'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            {spec.workflowSummary}
          </p>
        </div>

        {/* 内容调性（随平台定位自动切换，支持手动增删） */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">内容调性</span>
              <span className="text-[11px] text-zinc-500">· {spec.shortName}定位</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setManageTones((v) => !v)}
                className={`studio-focus inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs border transition-colors ${
                  manageTones
                    ? 'accent-chip-active'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.06] border-transparent'
                }`}
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{manageTones ? '完成' : '增删调性'}</span>
              </button>
              <button
                type="button"
                onClick={handleShuffle}
                className="studio-focus micro-press inline-flex items-center gap-1.5 px-2 py-1 -mr-2 rounded-lg text-xs text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              >
                <Shuffle
                  className="w-3.5 h-3.5 transition-transform duration-300 ease-out"
                  style={{ transform: `rotate(${shuffleRot}deg)` }}
                  strokeWidth={1.65}
                />
                <span>换一批</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`${spec.name}内容调性`}>
            {currentTones.map((item) => {
              const active = item.id === activeToneOpt?.id;
              return (
                <div
                  key={item.id}
                  className={`inline-flex items-center rounded-xl border transition-colors ${
                    active
                      ? 'glass-thumb-active'
                      : 'glass-subcard text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.07]'
                  }`}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => selectPlatformTone(item.id)}
                    className={`studio-focus micro-press py-1.5 text-xs font-medium whitespace-nowrap ${
                      manageTones && currentTones.length > 1 ? 'pl-3 pr-1.5' : 'px-3.5'
                    } ${active ? 'text-white' : ''}`}
                  >
                    {item.label}
                  </button>
                  {manageTones && currentTones.length > 1 && (
                    <button
                      type="button"
                      aria-label={`删除调性 ${item.label}`}
                      onClick={() => deletePlatformTone(item.id)}
                      className="studio-focus pr-2 pl-0.5 py-1.5 text-zinc-400 hover:text-red-300 transition-colors"
                    >
                      <X className="w-3 h-3" strokeWidth={1.85} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {manageTones && (
            <form
              onSubmit={handleAddToneSubmit}
              className="p-2.5 rounded-xl bg-black/25 border border-white/[0.08] flex flex-wrap items-center gap-2 panel-enter"
            >
              <input
                type="text"
                aria-label="新增调性名称"
                value={newToneLabel}
                onChange={(e) => setNewToneLabel(e.target.value)}
                placeholder={`为${spec.shortName}新增调性（如：成分测评）`}
                className="studio-focus glass-input flex-1 min-w-[160px] px-3 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
              />
              <select
                aria-label="底层风格基调"
                value={newToneBase}
                onChange={(e) => setNewToneBase(e.target.value as Tone)}
                className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs text-zinc-200"
              >
                {TONES.map((t) => (
                  <option key={t} value={t} className="bg-[#16171E]">
                    基调：{TONE_META[t].label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="studio-focus micro-press glass-cta-primary px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
              >
                添加
              </button>
              <button
                type="button"
                onClick={resetPlatformTones}
                title="恢复当前平台默认调性"
                className="studio-focus glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                <span>恢复默认</span>
              </button>
            </form>
          )}
        </div>

        {/* 出镜主角猫咪档案（选定后自动注入正文人设细节与配图外观提示词） */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">出镜主角猫咪</span>
              {activeCat && (
                <span className="text-[11px] text-[#FAD0AA]">
                  · {activeCat.breed} · {activeCat.age}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setManageCats((v) => !v)}
              className={`studio-focus inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs border transition-colors ${
                manageCats
                  ? 'accent-chip-active'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06] border-transparent'
              }`}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{manageCats ? '完成' : '管理猫咪'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="选择出镜主角猫咪">
            <button
              type="button"
              role="radio"
              aria-checked={activeCatId === null}
              onClick={() => selectCatProfile(null)}
              className={`studio-focus micro-press px-3 py-1.5 rounded-xl text-xs border transition-colors ${
                activeCatId === null
                  ? 'glass-thumb-active font-medium text-white'
                  : 'glass-subcard text-zinc-400 hover:text-zinc-100'
              }`}
            >
              不指定
            </button>
            {catProfiles.map((cat) => {
              const active = cat.id === activeCatId;
              return (
                <div
                  key={cat.id}
                  className={`inline-flex items-center rounded-xl border transition-colors ${
                    active
                      ? 'accent-chip-active font-medium'
                      : 'glass-subcard text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.07]'
                  }`}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => selectCatProfile(cat.id)}
                    className={`studio-focus micro-press py-1.5 text-xs whitespace-nowrap ${
                      manageCats ? 'pl-3 pr-1.5' : 'px-3'
                    }`}
                  >
                    {cat.name}
                  </button>
                  {manageCats && (
                    <button
                      type="button"
                      aria-label={`删除猫咪 ${cat.name}`}
                      onClick={() => deleteCatProfile(cat.id)}
                      className="studio-focus pr-2 pl-0.5 py-1.5 text-zinc-400 hover:text-red-300 transition-colors"
                    >
                      <X className="w-3 h-3" strokeWidth={1.85} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* F05：多猫家庭关系剧场（当已选主角且存在第2只以上猫咪档案时，支持勾选搭档猫上演同台对手戏） */}
          {activeCat && catProfiles.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
              <span className="text-zinc-500">多猫同台搭档：</span>
              {catProfiles
                .filter((c) => c.id !== activeCat.id)
                .map((partner) => {
                  const checked = coStarCatIds.includes(partner.id);
                  return (
                    <button
                      key={partner.id}
                      type="button"
                      onClick={() => toggleCoStarCat(partner.id)}
                      className={`studio-focus micro-press px-2.5 py-0.5 rounded-lg border transition-colors ${
                        checked
                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 font-medium'
                          : 'glass-subcard text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {checked ? `已同台：${partner.name}` : `+ 搭档 ${partner.name}`}
                    </button>
                  );
                })}
            </div>
          )}

          {manageCats && (
            <form
              onSubmit={handleAddCatSubmit}
              className="p-3 rounded-xl bg-black/25 border border-white/[0.08] space-y-2 panel-enter"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  aria-label="猫咪名字"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="名字（如：团子）"
                  className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  aria-label="猫咪品种"
                  value={newCatBreed}
                  onChange={(e) => setNewCatBreed(e.target.value)}
                  placeholder="品种（如：布偶猫）"
                  className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  aria-label="猫咪年龄"
                  value={newCatAge}
                  onChange={(e) => setNewCatAge(e.target.value)}
                  placeholder="年龄（如：2岁）"
                  className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="猫咪性格特点"
                  value={newCatPersonality}
                  onChange={(e) => setNewCatPersonality(e.target.value)}
                  placeholder="性格与习惯（如：胆小粘人、挑食不爱喝水）"
                  className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="外观视觉特征"
                    value={newCatVisual}
                    onChange={(e) => setNewCatVisual(e.target.value)}
                    placeholder="配图外观（如：blue-eyed seal bicolor ragdoll cat）"
                    className="studio-focus glass-input flex-1 px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                  />
                  <button
                    type="submit"
                    className="studio-focus micro-press glass-cta-primary px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    保存
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* 选题 */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <label htmlFor="topicInput" className="text-xs font-medium text-zinc-400">
              选题
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSaveCurrentTopic}
                className={`studio-focus micro-press inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs border ${
                  isCurrentSaved
                    ? 'accent-chip-active'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.06] border-transparent'
                }`}
                title={isCurrentSaved ? '取消收藏' : '收藏当前选题'}
              >
                <Bookmark
                  key={String(isCurrentSaved)}
                  className={`w-3.5 h-3.5 ${isCurrentSaved ? 'fill-current pop-check' : ''}`}
                  strokeWidth={1.65}
                />
                <span>{isCurrentSaved ? '已收藏' : '收藏'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSaved((v) => !v)}
                className={`studio-focus px-2 py-0.5 rounded-lg text-xs transition-colors ${
                  showSaved
                    ? 'glass-thumb-active'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.06] border border-transparent'
                }`}
              >
                选题库
              </button>
            </div>
          </div>

          <textarea
            id="topicInput"
            rows={3}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="输入热搜词、养猫痛点或故事线索"
            className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-zinc-100 placeholder:text-zinc-500 leading-relaxed resize-none transition-colors"
          />

          {showSaved ? (
            <div className="mt-2.5">
              {savedTopics.length === 0 ? (
                <p className="text-xs text-zinc-500 py-1.5">暂无收藏选题</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {savedTopics.map((item) => {
                    const active = topic === item.text;
                    return (
                      <div
                        key={item.id}
                        className={`inline-flex items-center gap-1 max-w-full rounded-lg border text-xs transition-colors ${
                          active
                            ? 'bg-white/[0.12] text-white border-white/20'
                            : 'glass-subcard text-zinc-300 hover:border-white/15'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setTone(item.tone);
                            setTopic(item.text);
                          }}
                          className="studio-focus pl-2.5 py-1 truncate max-w-[280px] text-left"
                        >
                          {item.text}
                        </button>
                        <button
                          type="button"
                          aria-label={`移除收藏选题 ${item.text}`}
                          onClick={() => deleteSavedTopic(item.id)}
                          className="studio-focus pr-1.5 pl-0.5 py-1 text-zinc-400 hover:text-red-300"
                        >
                          <X className="w-3 h-3" strokeWidth={1.65} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {visibleTemplates.map((tpl) => {
                const active = topic === tpl;
                return (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setTopic(tpl)}
                    className={`studio-focus micro-press text-left text-xs px-2.5 py-1 rounded-lg border truncate max-w-full ${
                      active
                        ? 'accent-chip-active'
                        : 'glass-subcard text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.07]'
                    }`}
                  >
                    {tpl}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* F06：6套黄金爆款叙事骨架选择器 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">爆款叙事骨架</span>
            <span className="text-[11px] text-zinc-500">
              {NARRATIVE_ARCS.find((a) => a.id === narrativeArc)?.shortTag}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="选择爆款叙事骨架">
            {NARRATIVE_ARCS.map((arc) => {
              const active = arc.id === narrativeArc;
              return (
                <button
                  key={arc.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setNarrativeArc(arc.id)}
                  className={`studio-focus micro-press px-2.5 py-1 rounded-xl text-xs border transition-colors ${
                    active
                      ? 'accent-chip-active font-medium'
                      : 'glass-subcard text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {arc.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 字数 & 角度 */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div>
            <span className="block text-xs font-medium text-zinc-400 mb-2">目标字数</span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl glass-segmented">
              {spec.wordCounts.map((wc) => {
                const active = wc === wordCount;
                return (
                  <button
                    key={wc}
                    type="button"
                    onClick={() => setWordCount(wc)}
                    className={`studio-focus py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                      active ? 'glass-thumb-active' : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                    }`}
                  >
                    {wc}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="angleInput" className="block text-xs font-medium text-zinc-400 mb-2">
              切入角度
            </label>
            <input
              id="angleInput"
              type="text"
              value={angle}
              onChange={(e) => setAngle(e.target.value)}
              placeholder="避坑指南 / 兽医视角"
              className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 transition-colors"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {currentAngles.map((ang) => {
                const active = angle === ang;
                return (
                  <button
                    key={ang}
                    type="button"
                    onClick={() => setAngle(ang)}
                    className={`studio-focus micro-press text-[11px] px-2.5 py-0.5 rounded-lg border ${
                      active
                        ? 'accent-chip-active'
                        : 'glass-subcard text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {ang}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 高级创作锚点：个人真实文风样本（源头抗朱雀 AI 检测） + 商单软广自然植入 */}
        <div className="pt-1 border-t border-white/[0.06] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-zinc-400 font-medium">进阶锚点</span>
              {activeStyle && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300">
                  文风：{activeStyle.title}
                </span>
              )}
              {sponsoredBrief.enabled && sponsoredBrief.brand.trim() && (
                <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/15 text-[#FAD0AA]">
                  商单：{sponsoredBrief.brand.trim()}
                </span>
              )}
              <button
                type="button"
                onClick={() => setUseWinningFormula(!useWinningFormula)}
                title={personalFormula.summaryText}
                className={`studio-focus micro-press px-2 py-0.5 rounded-md border transition-colors ${
                  useWinningFormula
                    ? 'bg-emerald-500/18 border-emerald-400/35 text-emerald-200 font-medium'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {useWinningFormula
                  ? `已启用爆款基因${personalFormula.hasData ? ` (${personalFormula.bestPlatformName}·${personalFormula.bestToneLabel})` : ''}`
                  : '+ 注入历史爆款基因'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvancedBrief((v) => !v)}
              className={`studio-focus px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                showAdvancedBrief ? 'accent-chip-active' : 'glass-subcard text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {showAdvancedBrief ? '收起进阶锚点' : '文风样本 / 商单植入'}
            </button>
          </div>

          {showAdvancedBrief && (
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/[0.08] space-y-4 panel-enter">
              {/* 1. 个人真实文风样本库 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-200 font-medium">个人真实文风样本（源头降 AI 味）</span>
                  <span className="text-zinc-500">粘贴你自己的原文片段让 AI 模仿口吻</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectStyleSample(null)}
                    className={`studio-focus px-2.5 py-1 rounded-lg text-[11px] border ${
                      activeStyleSampleId === null ? 'glass-thumb-active text-white' : 'glass-subcard text-zinc-400'
                    }`}
                  >
                    不启用
                  </button>
                  {styleSamples.map((sample) => {
                    const active = sample.id === activeStyleSampleId;
                    return (
                      <div
                        key={sample.id}
                        className={`inline-flex items-center rounded-lg border text-[11px] ${
                          active ? 'accent-chip-active' : 'glass-subcard text-zinc-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectStyleSample(sample.id)}
                          className="studio-focus pl-2.5 pr-1 py-1 whitespace-nowrap"
                        >
                          {sample.title}
                        </button>
                        <button
                          type="button"
                          aria-label={`删除文风样本 ${sample.title}`}
                          onClick={() => deleteStyleSample(sample.id)}
                          className="studio-focus pr-1.5 pl-0.5 py-1 text-zinc-400 hover:text-red-300"
                        >
                          <X className="w-3 h-3" strokeWidth={1.8} />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={handleAddSampleSubmit} className="space-y-2">
                  <input
                    type="text"
                    aria-label="文风样本名称"
                    value={newSampleTitle}
                    onChange={(e) => setNewSampleTitle(e.target.value)}
                    placeholder="样本名称（如：我的爆款科普口吻）"
                    className="studio-focus glass-input w-full px-3 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                  />
                  <div className="flex gap-2">
                    <textarea
                      rows={2}
                      aria-label="真实原文片段"
                      value={newSampleExcerpt}
                      onChange={(e) => setNewSampleExcerpt(e.target.value)}
                      placeholder="粘贴 100–400 字你自己写过的真实推文段落…"
                      className="studio-focus glass-input flex-1 px-3 py-1.5 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-500 resize-none"
                    />
                    <button
                      type="submit"
                      className="studio-focus micro-press glass-cta-primary px-3 py-1.5 rounded-lg text-xs font-medium self-end whitespace-nowrap"
                    >
                      保存样本
                    </button>
                  </div>
                </form>
              </div>

              {/* 2. 商单 / 软广自然植入 */}
              <div className="pt-3 hairline-t space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-[11px] font-medium text-zinc-200">开启商单 / 软广自然植入模式</span>
                  <input
                    type="checkbox"
                    aria-label="开启商单自然植入"
                    checked={sponsoredBrief.enabled}
                    onChange={(e) => setSponsoredBrief({ enabled: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#F08A3C] cursor-pointer"
                  />
                </label>
                {sponsoredBrief.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 panel-enter">
                    <input
                      type="text"
                      aria-label="合作品牌或产品名"
                      value={sponsoredBrief.brand}
                      onChange={(e) => setSponsoredBrief({ brand: e.target.value })}
                      placeholder="品牌/产品名（如：XX 低温烘焙猫粮）"
                      className="studio-focus glass-input px-3 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                    />
                    <input
                      type="text"
                      aria-label="核心卖点"
                      value={sponsoredBrief.sellingPoints}
                      onChange={(e) => setSponsoredBrief({ sellingPoints: e.target.value })}
                      placeholder="核心卖点（如：单一鸡肉源、不喷油不黑下巴）"
                      className="studio-focus glass-input px-3 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                    />
                    <input
                      type="text"
                      aria-label="商单引导语"
                      value={sponsoredBrief.cta || ''}
                      onChange={(e) => setSponsoredBrief({ cta: e.target.value })}
                      placeholder="选填：文末自然引导语（如：评论区置顶领试吃装）"
                      className="studio-focus glass-input sm:col-span-2 px-3 py-1.5 rounded-lg text-xs text-zinc-200 placeholder:text-zinc-500"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 主操作按钮 */}
        <div className="flex items-center gap-2.5 pt-1">
          {isGenerating ? (
            <button
              type="button"
              onClick={cancelGenerate}
              className="studio-focus flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.1] hover:bg-white/[0.15] border border-white/20 text-white font-medium text-sm transition-colors"
            >
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              <span>生成中</span>
              <span className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-md bg-black/30 text-[11px]">
                <Square className="w-2.5 h-2.5 fill-current" />
                取消
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={generateDraft}
              className="studio-focus glass-cta-primary flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-[background-color,transform] active:scale-[0.985]"
            >
              <span>生成{spec.shortName}内容</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="studio-focus glass-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-zinc-200"
          >
            {promptCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 pop-check" strokeWidth={2.2} />
            ) : (
              <Terminal className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.65} />
            )}
            <span>{promptCopied ? '已复制' : '复制提示词'}</span>
          </button>
        </div>
      </div>

      {/* 抖音兴趣卡专属：6 大官方互动玩法 + 必选「卡面 / 落地页」双结构编辑器 */}
      {platform === 'douyin_card' && <DouyinCardEditor />}

      {/* API 失败与一键切模型横幅 */}
      {textError && (
        <div className="glass-panel rounded-2xl border-red-400/25 bg-red-950/30 p-4 text-xs text-red-100 space-y-2.5">
          <p className="font-medium break-words leading-relaxed">{textError.message}</p>
          {textError.candidates && textError.candidates.length > 0 && (
            <>
              <p className="text-red-200/80">切换可用模型并重试：</p>
              <div className="flex flex-wrap gap-1.5">
                {textError.candidates.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => switchTextModelAndRetry(m)}
                    className="studio-focus px-2.5 py-1 rounded-lg bg-black/30 border border-red-400/30 hover:bg-white hover:text-zinc-950 text-red-100 font-mono text-[11px] transition-colors"
                  >
                    {m}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
