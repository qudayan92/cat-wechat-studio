import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BookMarked,
  Check,
  Code2,
  Copy,
  Loader2,
  Plus,
  PlusCircle,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Trash2,
  Undo2,
} from 'lucide-react';
import { auditArticle } from '../lib/audit';
import { copyText } from '../lib/clipboard';
import { detectAiFlavor } from '../lib/deai';
import { getPlatformSpec, PLATFORMS } from '../lib/platforms';
import { POLISH_META, type PolishMode } from '../lib/polish';
import { markdownToPlain } from '../lib/text';
import { useStudioStore } from '../store/useStudioStore';
import type { SnippetCategory } from '../types';

const POLISH_MODES: PolishMode[] = ['casual', 'pro', 'warm'];

const SNIPPET_CAT_LABEL: Record<SnippetCategory, string> = {
  disclaimer: '免责声明',
  cta: '互动结尾',
  quote: '干货口诀',
  profile: '猫咪档案',
};

export function TitlesTab() {
  const platform = useStudioStore((s) => s.platform);
  const draft = useStudioStore((s) => s.draft);
  const auditRules = useStudioStore((s) => s.auditRules);
  const snippets = useStudioStore((s) => s.snippets);
  const isPolishing = useStudioStore((s) => s.isPolishing);
  const isAdapting = useStudioStore((s) => s.isAdapting);
  const isRefreshingTitles = useStudioStore((s) => s.isRefreshingTitles);
  const previousDraftSnapshot = useStudioStore((s) => s.previousDraftSnapshot);

  const selectTitle = useStudioStore((s) => s.selectTitle);
  const updateTitle = useStudioStore((s) => s.updateTitle);
  const updateSummary = useStudioStore((s) => s.updateSummary);
  const updateArticle = useStudioStore((s) => s.updateArticle);
  const regenerateTitles = useStudioStore((s) => s.regenerateTitles);
  const polishArticle = useStudioStore((s) => s.polishArticle);
  const deaiArticle = useStudioStore((s) => s.deaiArticle);
  const adaptCurrentDraftToPlatform = useStudioStore((s) => s.adaptCurrentDraftToPlatform);
  const autoSplitParagraphs = useStudioStore((s) => s.autoSplitParagraphs);
  const autoDesensitize = useStudioStore((s) => s.autoDesensitize);
  const undoLastOptimization = useStudioStore((s) => s.undoLastOptimization);
  const addSnippet = useStudioStore((s) => s.addSnippet);
  const deleteSnippet = useStudioStore((s) => s.deleteSnippet);
  const insertSnippetToArticle = useStudioStore((s) => s.insertSnippetToArticle);
  const showToast = useStudioStore((s) => s.showToast);

  const [showMarkdown, setShowMarkdown] = useState(false);
  const [showSnippets, setShowSnippets] = useState(false);
  const [showAddSnippet, setShowAddSnippet] = useState(false);
  const [newSnippetTitle, setNewSnippetTitle] = useState('');
  const [newSnippetCat, setNewSnippetCat] = useState<SnippetCategory>('quote');
  const [newSnippetContent, setNewSnippetContent] = useState('');
  const [copiedField, setCopiedField] = useState<'title' | 'summary' | null>(null);

  const spec = getPlatformSpec(platform);
  const activeTitle = draft.titles[draft.selectedTitleIdx] || '';
  const audit = useMemo(
    () => auditArticle(activeTitle, draft.article, spec.titleMaxLen, auditRules),
    [activeTitle, auditRules, draft.article, spec.titleMaxLen],
  );
  const aiReport = useMemo(() => detectAiFlavor(draft.article), [draft.article]);
  const hasIssues = audit.sensitiveHits.length > 0 || audit.longParagraphs > 0 || audit.titleTooLong;

  const handleCopyField = async (field: 'title' | 'summary', text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1400);
    }
    showToast(ok ? (field === 'title' ? '已复制当前标题' : '已复制摘要') : '复制失败', !ok);
  };

  const handleCopyPlain = async () => {
    const title = draft.titles[draft.selectedTitleIdx] || '';
    const plain = `${title}\n\n摘要：${draft.summary}\n\n${markdownToPlain(draft.article)}`;
    const ok = await copyText(plain);
    showToast(ok ? '已复制纯文本' : '复制失败', !ok);
  };

  const handleAddSnippetSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newSnippetTitle.trim() || !newSnippetContent.trim()) return;
    addSnippet(newSnippetTitle, newSnippetCat, newSnippetContent);
    setNewSnippetTitle('');
    setNewSnippetContent('');
    setShowAddSnippet(false);
  };

  return (
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-400">备选标题</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyField('title', activeTitle)}
            className="studio-focus glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-zinc-300"
          >
            {copiedField === 'title' ? (
              <Check className="w-3 h-3 text-emerald-400 pop-check" strokeWidth={2.2} />
            ) : (
              <Copy className="w-3 h-3 text-zinc-400" strokeWidth={1.65} />
            )}
            <span>{copiedField === 'title' ? '已复制' : '复制标题'}</span>
          </button>
          <button
            type="button"
            disabled={isRefreshingTitles}
            onClick={() => void regenerateTitles()}
            className="studio-focus glass-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg disabled:opacity-60 text-xs text-zinc-200 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshingTitles ? 'animate-spin' : ''}`} strokeWidth={1.65} />
            <span>换标题</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {draft.titles.map((title, idx) => {
          const selected = idx === draft.selectedTitleIdx;
          const charLen = Array.from(title.trim()).length;
          const tooLong = charLen > spec.titleMaxLen;

          return (
            <div
              key={idx}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors duration-150 ${
                selected ? 'accent-chip-active' : 'glass-subcard hover:bg-white/[0.06]'
              }`}
            >
              <button
                type="button"
                onClick={() => selectTitle(idx)}
                aria-label={`选择标题 ${idx + 1}`}
                className={`studio-focus micro-press w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono font-medium shrink-0 ${
                  selected ? 'bg-[#F08A3C] text-[#14100C]' : 'bg-white/10 text-zinc-400 hover:bg-white/20'
                }`}
              >
                {selected ? <Check className="w-3 h-3 pop-check" strokeWidth={2.5} /> : idx + 1}
              </button>
              <input
                type="text"
                value={title}
                onChange={(e) => updateTitle(idx, e.target.value)}
                className="flex-1 min-w-0 bg-transparent text-xs font-medium text-zinc-100 focus:outline-none"
              />
              <span
                className={`font-mono text-[11px] tabular-nums shrink-0 ${
                  tooLong ? 'text-amber-300' : 'text-zinc-500'
                }`}
              >
                {charLen}字
              </span>
            </div>
          );
        })}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="summaryInput" className="text-xs font-medium text-zinc-400">
            摘要
          </label>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
              {Array.from(draft.summary.trim()).length}字
            </span>
            <button
              type="button"
              onClick={() => void handleCopyField('summary', draft.summary)}
              className="studio-focus inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors"
            >
              {copiedField === 'summary' ? (
                <Check className="w-3 h-3 text-emerald-400 pop-check" strokeWidth={2.2} />
              ) : (
                <Copy className="w-3 h-3" strokeWidth={1.65} />
              )}
              <span>{copiedField === 'summary' ? '已复制' : '复制摘要'}</span>
            </button>
          </div>
        </div>
        <textarea
          id="summaryInput"
          rows={2}
          value={draft.summary}
          onChange={(e) => updateSummary(e.target.value)}
          className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-xs text-zinc-100 leading-relaxed resize-none transition-colors"
        />
      </div>

      {/* 仅在检出合规或排版问题时静默提醒，不喧宾夺主 */}
      {hasIssues && (
        <div className="px-3.5 py-3 rounded-xl border border-amber-400/25 bg-amber-500/[0.07] text-xs text-amber-100 space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div className="flex-1 space-y-0.5 leading-relaxed">
              {audit.sensitiveHits.length > 0 && <p>疑似极限词：{audit.sensitiveHits.join('、')}</p>}
              {audit.longParagraphs > 0 && <p>{audit.longParagraphs} 个段落超过 160 字</p>}
              {audit.titleTooLong && (
                <p>
                  当前标题超过 {spec.name} 建议上限（{spec.titleMaxLen} 字），列表展示可能截断
                </p>
              )}
            </div>
          </div>

          {(audit.sensitiveHits.length > 0 || audit.longParagraphs > 0) && (
            <div className="flex flex-wrap items-center gap-2 pl-5">
              {audit.sensitiveHits.length > 0 && (
                <button
                  type="button"
                  onClick={autoDesensitize}
                  className="studio-focus px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-50 text-[11px] font-medium transition-colors"
                >
                  一键合规替换
                </button>
              )}
              {audit.longParagraphs > 0 && (
                <button
                  type="button"
                  onClick={autoSplitParagraphs}
                  className="studio-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-50 text-[11px] font-medium transition-colors"
                >
                  <Scissors className="w-3 h-3" strokeWidth={1.65} />
                  <span>拆长段</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI 味体检与一键去 AI 味（适配朱雀等 AI 检测器） */}
      <div className="p-3.5 rounded-xl glass-subcard space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
            <span className="text-xs font-medium text-zinc-200">AI 味体检</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-medium tabular-nums border ${
                aiReport.riskScore >= 62
                  ? 'bg-red-500/15 border-red-400/30 text-red-200'
                  : aiReport.riskScore >= 36
                    ? 'bg-amber-500/15 border-amber-400/30 text-amber-100'
                    : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
              }`}
            >
              {aiReport.riskScore} 分 · {aiReport.level}
            </span>
          </div>

          <button
            type="button"
            disabled={isPolishing}
            onClick={() => void deaiArticle()}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium disabled:opacity-50 whitespace-nowrap"
          >
            {isPolishing && <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.8} />}
            <span>一键去 AI 味</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 font-mono tabular-nums">
          <span>AI 套话 {aiReport.clicheHits.length} 处</span>
          <span>模板列表 {aiReport.roboticBullets} 处</span>
          <span>句长落差 {aiReport.sentenceStdDev}</span>
        </div>

        {aiReport.clicheHits.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-zinc-500">命中高频词：</span>
            {aiReport.clicheHits.slice(0, 6).map((term) => (
              <span
                key={term}
                className="px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-400/20 text-amber-100"
              >
                {term}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 正文润色 */}
      <div className="p-3.5 rounded-xl glass-subcard space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
            {isPolishing && <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />}
            <span>{isPolishing ? '润色中' : '正文润色'}</span>
          </div>
          {previousDraftSnapshot && (
            <button
              type="button"
              onClick={undoLastOptimization}
              className="studio-focus inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.08] text-[11px] text-zinc-200 hover:bg-white/[0.14] transition-colors"
            >
              <Undo2 className="w-3 h-3" strokeWidth={1.65} />
              <span>撤销</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {POLISH_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              disabled={isPolishing}
              onClick={() => void polishArticle(mode)}
              className="studio-focus glass-btn px-3 py-1.5 rounded-lg disabled:opacity-50 text-xs text-zinc-200 transition-colors"
            >
              {POLISH_META[mode].label}
            </button>
          ))}
          <button
            type="button"
            disabled={isPolishing}
            onClick={autoSplitParagraphs}
            className="studio-focus glass-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-50 text-xs text-zinc-300 hover:text-white transition-colors"
          >
            <Scissors className="w-3 h-3" strokeWidth={1.65} />
            <span>拆长段</span>
          </button>
        </div>
      </div>

      {/* 一稿多发：将当前已写好的稿件一键转写至其他平台 */}
      <div className="p-3.5 rounded-xl glass-subcard space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            {isAdapting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F08A3C]" strokeWidth={1.75} />
            ) : (
              <ArrowRightLeft className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
            )}
            <span>{isAdapting ? '正在跨平台转写…' : '一稿多发 · 转写到其他平台'}</span>
          </div>
          <span className="text-[11px] text-zinc-500">原稿自动留存历史</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PLATFORMS.filter((p) => p.id !== platform).map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={isAdapting}
              onClick={() => void adaptCurrentDraftToPlatform(p.id)}
              className="studio-focus micro-press glass-btn px-2.5 py-1 rounded-lg disabled:opacity-50 text-xs text-zinc-200 hover:text-white"
            >
              转写为{p.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* 常用猫宠素材与金句库（可折叠，一键插入文末） */}
      <div className="p-3.5 rounded-xl glass-subcard space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowSnippets((v) => !v)}
            className="studio-focus inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
          >
            <BookMarked className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
            <span>常用素材与金句库（{snippets.length}）</span>
          </button>
          <div className="flex items-center gap-1.5">
            {showSnippets && (
              <button
                type="button"
                onClick={() => setShowAddSnippet((v) => !v)}
                className="studio-focus inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] text-[#FAD0AA] hover:bg-white/[0.06]"
              >
                <Plus className="w-3 h-3" strokeWidth={1.8} />
                <span>新增素材</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSnippets((v) => !v)}
              className="studio-focus px-2 py-0.5 rounded-lg text-[11px] text-zinc-400 hover:text-white"
            >
              {showSnippets ? '收起' : '展开'}
            </button>
          </div>
        </div>

        {showSnippets && (
          <div className="space-y-2 pt-1 panel-enter">
            {showAddSnippet && (
              <form onSubmit={handleAddSnippetSubmit} className="p-2.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="素材名称"
                    value={newSnippetTitle}
                    onChange={(e) => setNewSnippetTitle(e.target.value)}
                    placeholder="素材名称（如：自家三花档案）"
                    className="studio-focus glass-input flex-1 px-2.5 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                  />
                  <select
                    aria-label="素材分类"
                    value={newSnippetCat}
                    onChange={(e) => setNewSnippetCat(e.target.value as SnippetCategory)}
                    className="studio-focus glass-input px-2 py-1.5 rounded-lg text-xs text-zinc-200"
                  >
                    {(Object.keys(SNIPPET_CAT_LABEL) as SnippetCategory[]).map((cat) => (
                      <option key={cat} value={cat} className="bg-[#16171E]">
                        {SNIPPET_CAT_LABEL[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  aria-label="素材正文内容"
                  rows={2}
                  value={newSnippetContent}
                  onChange={(e) => setNewSnippetContent(e.target.value)}
                  placeholder="输入可复用的 Markdown 段落、免责声明或猫咪介绍…"
                  className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-500 resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="studio-focus micro-press glass-cta-primary px-3 py-1 rounded-lg text-xs font-medium"
                  >
                    保存素材
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-1.5">
              {snippets.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-black/20 border border-white/[0.06] flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-zinc-100 truncate">{item.title}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[10px] text-zinc-400 shrink-0">
                        {SNIPPET_CAT_LABEL[item.category]}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">{item.content}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => insertSnippetToArticle(item.id)}
                      className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[#FAD0AA] hover:text-white whitespace-nowrap"
                    >
                      <PlusCircle className="w-3 h-3" strokeWidth={1.75} />
                      <span>插入文末</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`删除素材 ${item.title}`}
                      onClick={() => deleteSnippet(item.id)}
                      className="studio-focus p-1 rounded-lg text-zinc-500 hover:text-red-300"
                    >
                      <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pt-1">
        <div className="flex items-center justify-between mb-2">
          <button
            type="button"
            onClick={() => setShowMarkdown((v) => !v)}
            className="studio-focus inline-flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-lg text-xs text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <Code2 className="w-3.5 h-3.5" strokeWidth={1.65} />
            <span>{showMarkdown ? '收起源码' : '展开 Markdown 源码'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyPlain}
            className="studio-focus inline-flex items-center gap-1.5 px-2 py-1 -mr-2 rounded-lg text-xs text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <Copy className="w-3.5 h-3.5" strokeWidth={1.65} />
            <span>复制纯文本</span>
          </button>
        </div>
        {showMarkdown && (
          <textarea
            aria-label="正文 Markdown 源码"
            rows={12}
            value={draft.article}
            onChange={(e) => updateArticle(e.target.value)}
            className="studio-focus glass-input w-full px-3.5 py-3 rounded-xl text-xs text-zinc-200 leading-6 font-mono transition-colors"
          />
        )}
      </div>
    </div>
  );
}
