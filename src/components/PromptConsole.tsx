import { useState } from 'react';
import { Bookmark, Check, Loader2, Shuffle, Square, Terminal, X } from 'lucide-react';
import { TONE_META, TONES, TOPIC_TEMPLATES } from '../constants';
import { copyText } from '../lib/clipboard';
import { getPlatformSpec, PLATFORMS } from '../lib/platforms';
import { buildMasterPrompt } from '../lib/prompt';
import { useStudioStore } from '../store/useStudioStore';

export function PromptConsole() {
  const platform = useStudioStore((s) => s.platform);
  const tone = useStudioStore((s) => s.tone);
  const topic = useStudioStore((s) => s.topic);
  const wordCount = useStudioStore((s) => s.wordCount);
  const angle = useStudioStore((s) => s.angle);
  const templateOffset = useStudioStore((s) => s.templateOffset);
  const isGenerating = useStudioStore((s) => s.isGenerating);
  const textError = useStudioStore((s) => s.textError);
  const savedTopics = useStudioStore((s) => s.savedTopics);

  const setPlatform = useStudioStore((s) => s.setPlatform);
  const setTone = useStudioStore((s) => s.setTone);
  const setTopic = useStudioStore((s) => s.setTopic);
  const shuffleTemplates = useStudioStore((s) => s.shuffleTemplates);
  const setWordCount = useStudioStore((s) => s.setWordCount);
  const setAngle = useStudioStore((s) => s.setAngle);
  const generateDraft = useStudioStore((s) => s.generateDraft);
  const cancelGenerate = useStudioStore((s) => s.cancelGenerate);
  const switchTextModelAndRetry = useStudioStore((s) => s.switchTextModelAndRetry);
  const toggleSaveCurrentTopic = useStudioStore((s) => s.toggleSaveCurrentTopic);
  const deleteSavedTopic = useStudioStore((s) => s.deleteSavedTopic);
  const showToast = useStudioStore((s) => s.showToast);

  const [showSaved, setShowSaved] = useState(false);
  const [shuffleRot, setShuffleRot] = useState(0);
  const [promptCopied, setPromptCopied] = useState(false);
  const isCurrentSaved = savedTopics.some((t) => t.text === topic.trim());

  const templates = TOPIC_TEMPLATES[tone];
  const visibleTemplates = Array.from({ length: Math.min(3, templates.length) }, (_, i) => {
    return templates[(templateOffset + i) % templates.length];
  });

  const handleShuffle = () => {
    setShuffleRot((r) => r + 180);
    shuffleTemplates();
  };

  const spec = getPlatformSpec(platform);

  const handleCopyPrompt = async () => {
    const ok = await copyText(buildMasterPrompt({ platform, topic, tone, wordCount, angle }));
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

        {/* 内容调性 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-zinc-400">内容调性</span>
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
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl glass-segmented">
            {TONES.map((t) => {
              const active = t === tone;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`studio-focus py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                    active ? 'glass-thumb-active' : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                  }`}
                >
                  {TONE_META[t].label}
                </button>
              );
            })}
          </div>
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
              {TONE_META[tone].angles.map((ang) => {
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
