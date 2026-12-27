import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  FileSearch,
  FlaskConical,
  ShieldAlert,
} from 'lucide-react';
import {
  analyzeCatFoodIngredients,
  buildIngredientReviewDraft,
  buildMimicDraftFromStructure,
  deconstructViralArticle,
  SAMPLE_INGREDIENTS,
  SAMPLE_VIRAL_POST,
  scoreHeadline,
  type IngredientAnalysis,
  type ViralDeconstruction,
} from '../lib/catTools';
import { getPlatformSpec } from '../lib/platforms';
import { useStudioStore } from '../store/useStudioStore';

type ToolSection = 'ingredients' | 'headline' | 'viral';

export function ToolsTab() {
  const [section, setSection] = useState<ToolSection>('ingredients');

  return (
    <div className="p-5 space-y-5">
      <div role="tablist" aria-label="垂类工具切换" className="grid grid-cols-3 gap-1 p-1 rounded-xl glass-segmented">
        {[
          { id: 'ingredients' as const, label: '配料表解析', icon: FlaskConical },
          { id: 'headline' as const, label: '标题 5 维评分', icon: Award },
          { id: 'viral' as const, label: '爆文结构拆解', icon: FileSearch },
        ].map((tab) => {
          const active = tab.id === section;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(tab.id)}
              className={`studio-focus micro-press inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                active
                  ? 'glass-thumb-active font-medium text-white'
                  : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F08A3C]' : 'text-zinc-400'}`} strokeWidth={1.75} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div key={section} className="panel-enter">
        {section === 'ingredients' && <IngredientAnalyzerSection />}
        {section === 'headline' && <HeadlineScorerSection />}
        {section === 'viral' && <ViralDeconstructorSection />}
      </div>
    </div>
  );
}

/* ==================== 1. 猫粮/罐头配料表解析 ==================== */
function IngredientAnalyzerSection() {
  const platform = useStudioStore((s) => s.platform);
  const applyGeneratedContentAsDraft = useStudioStore((s) => s.applyGeneratedContentAsDraft);
  const showToast = useStudioStore((s) => s.showToast);

  const [productName, setProductName] = useState(SAMPLE_INGREDIENTS[0].name);
  const [rawIngredients, setRawIngredients] = useState(SAMPLE_INGREDIENTS[0].text);
  const [result, setResult] = useState<IngredientAnalysis | null>(() =>
    analyzeCatFoodIngredients(SAMPLE_INGREDIENTS[0].name, SAMPLE_INGREDIENTS[0].text),
  );

  const spec = getPlatformSpec(platform);

  const handleAnalyze = () => {
    if (!rawIngredients.trim()) {
      showToast('请先粘贴猫粮或罐头配料表文本', true);
      return;
    }
    setResult(analyzeCatFoodIngredients(productName, rawIngredients));
  };

  const handleGenerateDraft = () => {
    const activeResult = result || analyzeCatFoodIngredients(productName, rawIngredients);
    const content = buildIngredientReviewDraft(activeResult, platform);
    applyGeneratedContentAsDraft(content, {
      topic: `${activeResult.productName}配料表成分测评`,
      tone: 'science',
      source: '垂类工具 · 配料表解析',
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">猫粮 / 罐头配料表成分解析</span>
          <div className="flex items-center gap-1.5">
            {SAMPLE_INGREDIENTS.map((s, idx) => (
              <button
                key={s.name}
                type="button"
                onClick={() => {
                  setProductName(s.name);
                  setRawIngredients(s.text);
                  setResult(analyzeCatFoodIngredients(s.name, s.text));
                }}
                className="studio-focus px-2 py-0.5 rounded-lg glass-btn text-[11px] text-zinc-300 hover:text-white"
              >
                {idx === 0 ? '高鲜肉样本' : '避坑样本'}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          aria-label="猫粮或罐头名称"
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
          placeholder="产品名称（如：XX 无谷鲜肉全价猫粮）"
          className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-white placeholder:text-zinc-500"
        />

        <textarea
          aria-label="配料表文本"
          rows={3}
          value={rawIngredients}
          onChange={(e) => setRawIngredients(e.target.value)}
          placeholder="粘贴完整配料表（用顿号、逗号或换行分隔），例如：鲜鸡肉(45%)、鸡肉粉、红薯干、鱼油、牛磺酸…"
          className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 leading-relaxed resize-none"
        />

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleAnalyze}
            className="studio-focus micro-press glass-btn px-3.5 py-1.5 rounded-xl text-xs text-zinc-100 hover:text-white"
          >
            立即解析成分
          </button>
          <button
            type="button"
            onClick={handleGenerateDraft}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-medium"
          >
            <span>生成{spec.shortName}测评稿</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {result && (
        <div className="p-4 rounded-2xl glass-subcard space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-white">{result.productName}</span>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                前 5 位核心原料：{result.topFive.join(' → ') || '未识别'}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div
                className={`text-xl font-mono font-bold tabular-nums ${
                  result.score >= 80
                    ? 'text-emerald-300'
                    : result.score >= 58
                      ? 'text-[#FAD0AA]'
                      : 'text-red-300'
                }`}
              >
                {result.score}
                <span className="text-xs font-normal text-zinc-500"> / 100</span>
              </div>
              <span className="text-[11px] text-zinc-300">{result.verdict}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs">
            {result.goodHits.length > 0 && (
              <div className="p-3 rounded-xl bg-emerald-500/[0.08] border border-emerald-400/20 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.8} />
                  <span>绿灯优质成分（{result.goodHits.length}）</span>
                </div>
                <div className="space-y-1 text-[11px] text-emerald-100/90">
                  {result.goodHits.map((h) => (
                    <p key={h.name}>
                      <strong>{h.name}</strong>：{h.note}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {result.warnHits.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/[0.08] border border-amber-400/20 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-amber-200 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.8} />
                  <span>黄灯关注成分（{result.warnHits.length}）</span>
                </div>
                <div className="space-y-1 text-[11px] text-amber-100/90">
                  {result.warnHits.map((h) => (
                    <p key={h.name}>
                      <strong>{h.name}</strong>：{h.note}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {result.badHits.length > 0 && (
              <div className="p-3 rounded-xl bg-red-500/[0.1] border border-red-400/25 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-red-200 font-medium">
                  <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.8} />
                  <span>红灯避坑风险（{result.badHits.length}）</span>
                </div>
                <div className="space-y-1 text-[11px] text-red-100/90">
                  {result.badHits.map((h) => (
                    <p key={h.name}>
                      <strong>{h.name}</strong>：{h.note}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 2. 爆款标题 5 维评分器 ==================== */
function HeadlineScorerSection() {
  const platform = useStudioStore((s) => s.platform);
  const draft = useStudioStore((s) => s.draft);
  const auditRules = useStudioStore((s) => s.auditRules);
  const updateTitle = useStudioStore((s) => s.updateTitle);
  const selectTitle = useStudioStore((s) => s.selectTitle);
  const showToast = useStudioStore((s) => s.showToast);

  const [customTitle, setCustomTitle] = useState(draft.titles[draft.selectedTitleIdx] || draft.titles[0] || '');

  const spec = getPlatformSpec(platform);
  const activeScore = useMemo(
    () => scoreHeadline(customTitle, platform, auditRules),
    [auditRules, customTitle, platform],
  );
  const draftScores = useMemo(
    () => draft.titles.map((t) => scoreHeadline(t, platform, auditRules)),
    [auditRules, draft.titles, platform],
  );

  const handleApplyToCurrent = () => {
    if (!customTitle.trim()) return;
    updateTitle(draft.selectedTitleIdx, customTitle.trim());
    showToast('已设为当前稿件主标题');
  };

  return (
    <div className="space-y-4">
      {/* 手动输入 / A/B 测分 */}
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">
            实时测分（按【{spec.name}】≤{spec.titleMaxLen}字标准）
          </span>
          <button
            type="button"
            onClick={handleApplyToCurrent}
            className="studio-focus micro-press glass-cta-primary px-3 py-1 rounded-lg text-[11px] font-medium"
          >
            设为当前主标题
          </button>
        </div>

        <input
          type="text"
          aria-label="输入待测爆款标题"
          value={customTitle}
          onChange={(e) => setCustomTitle(e.target.value)}
          placeholder="输入任意标题测试 5 维爆款得分…"
          className="studio-focus glass-input w-full px-3.5 py-2.5 rounded-xl text-xs text-white placeholder:text-zinc-500"
        />

        {/* 总分与 5 维进度条 */}
        <div className="pt-1 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-zinc-400">综合爆款指数</span>
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                  activeScore.total >= 82
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : activeScore.total >= 65
                      ? 'bg-[#F08A3C]/15 text-[#FAD0AA]'
                      : 'bg-white/[0.08] text-zinc-300'
                }`}
              >
                {activeScore.grade}
              </span>
              <span className="text-lg font-mono font-bold text-white tabular-nums">{activeScore.total} 分</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {activeScore.dimensions.map((d) => (
              <div key={d.key} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-300">{d.label}</span>
                  <span className="font-mono text-zinc-400 tabular-nums">
                    {d.score}/{d.max}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-black/35 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F08A3C] transition-[width] duration-200"
                    style={{ width: `${Math.round((d.score / d.max) * 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-zinc-500">{d.tip}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 当前稿件 3 个备选标题横向对比 */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-zinc-300">当前稿件备选标题对比（点击载入测分）</span>
        <div className="space-y-1.5">
          {draftScores.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setCustomTitle(item.title);
                selectTitle(idx);
              }}
              className={`studio-focus w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                idx === draft.selectedTitleIdx
                  ? 'accent-chip-active'
                  : 'glass-subcard hover:bg-white/[0.07]'
              }`}
            >
              <span className="text-xs text-zinc-100 leading-relaxed flex-1">{item.title}</span>
              <span className="font-mono text-xs font-semibold text-[#FAD0AA] tabular-nums shrink-0">
                {item.total} 分
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. 竞品爆文结构拆解器 ==================== */
function ViralDeconstructorSection() {
  const platform = useStudioStore((s) => s.platform);
  const applyGeneratedContentAsDraft = useStudioStore((s) => s.applyGeneratedContentAsDraft);
  const showToast = useStudioStore((s) => s.showToast);

  const [rawPost, setRawPost] = useState(SAMPLE_VIRAL_POST);
  const [newTopic, setNewTopic] = useState('猫咪换季掉毛严重怎么办');
  const [decon, setDecon] = useState<ViralDeconstruction | null>(() => deconstructViralArticle(SAMPLE_VIRAL_POST));

  const spec = getPlatformSpec(platform);

  const handleDeconstruct = () => {
    if (!rawPost.trim()) {
      showToast('请先粘贴一篇竞品爆文内容', true);
      return;
    }
    setDecon(deconstructViralArticle(rawPost));
    showToast('已拆解爆文结构与开头/结尾话术');
  };

  const handleMimicGenerate = () => {
    const activeDecon = decon || deconstructViralArticle(rawPost);
    const content = buildMimicDraftFromStructure(activeDecon, newTopic, platform);
    applyGeneratedContentAsDraft(content, {
      topic: newTopic.trim() || '爆文结构仿写',
      tone: 'science',
      source: '垂类工具 · 爆文骨架仿写',
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">粘贴竞品爆文 · 秒拆骨架</span>
          <button
            type="button"
            onClick={() => {
              setRawPost(SAMPLE_VIRAL_POST);
              setDecon(deconstructViralArticle(SAMPLE_VIRAL_POST));
            }}
            className="studio-focus px-2 py-0.5 rounded-lg glass-btn text-[11px] text-zinc-300 hover:text-white"
          >
            载入爆文样本
          </button>
        </div>

        <textarea
          aria-label="竞品爆文原文"
          rows={4}
          value={rawPost}
          onChange={(e) => setRawPost(e.target.value)}
          placeholder="粘贴任意高赞猫宠推文/笔记的标题和正文…"
          className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 leading-relaxed resize-none"
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleDeconstruct}
            className="studio-focus micro-press glass-btn px-3.5 py-1.5 rounded-xl text-xs text-zinc-100 hover:text-white"
          >
            拆解文章骨架
          </button>
        </div>
      </div>

      {decon && (
        <div className="p-4 rounded-2xl glass-subcard space-y-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-zinc-200">结构拆解报告</span>
            <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
              {decon.paragraphCount} 段 · 均段 {decon.avgParagraphLen} 字
            </span>
          </div>

          <div className="space-y-2">
            <div className="p-2.5 rounded-xl bg-black/20 border border-white/[0.06]">
              <span className="block text-[10px] text-zinc-400 mb-1">黄金 3 秒开头钩子</span>
              <p className="text-zinc-100 leading-relaxed">{decon.openingHook}</p>
            </div>

            <div className="p-2.5 rounded-xl bg-black/20 border border-white/[0.06]">
              <span className="block text-[10px] text-zinc-400 mb-1">核心论点骨架</span>
              <ul className="space-y-1 text-zinc-200">
                {decon.outline.map((line, i) => (
                  <li key={i} className="truncate">
                    {i + 1}. {line}
                  </li>
                ))}
              </ul>
            </div>

            {decon.keywords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-400">情绪/痛点词：</span>
                {decon.keywords.map((kw) => (
                  <span key={kw} className="px-2 py-0.5 rounded-md bg-[#F08A3C]/15 text-[#FAD0AA] text-[11px]">
                    {kw}
                  </span>
                ))}
              </div>
            )}

            <div className="p-2.5 rounded-xl bg-black/20 border border-white/[0.06]">
              <span className="block text-[10px] text-zinc-400 mb-1">文末互动收尾</span>
              <p className="text-zinc-200 leading-relaxed">{decon.endingCta}</p>
            </div>
          </div>

          {/* 按此骨架仿写新稿 */}
          <div className="pt-3 hairline-t space-y-2">
            <span className="block text-[11px] font-medium text-zinc-300">按此爆文骨架，一键原创仿写新选题</span>
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="输入你的新选题"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="输入你的新猫宠选题…"
                className="studio-focus glass-input flex-1 px-3 py-2 rounded-xl text-xs text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={handleMimicGenerate}
                className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap"
              >
                <span>生成{spec.shortName}新稿</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
