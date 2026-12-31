import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarCheck,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSearch,
  FlaskConical,
  Heart,
  PlusCircle,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import {
  buildCatExpenseStoryDraft,
  computeCatExpenseSummary,
  DEFAULT_CAT_EXPENSE,
  type CatExpenseInput,
} from '../lib/catExpenseStory';
import {
  buildCatTimeCapsuleDraft,
  CAT_MILESTONES,
  computeCatHumanAgeEquivalent,
  type CatMilestoneType,
} from '../lib/catTimeCapsule';
import {
  buildCatPsychologyDraft,
  CAT_BEHAVIOR_PRESETS,
  translateCatBehavior,
  type CatPsychologyDraftMode,
} from '../lib/catPsychology';
import { copyText } from '../lib/clipboard';
import {
  analyzeCatFoodIngredients,
  buildCatCareScheduleMarkdown,
  buildCatFoodComparisonMarkdown,
  buildIngredientReviewDraft,
  buildMimicDraftFromStructure,
  CAT_CARE_SCHEDULES,
  deconstructViralArticle,
  DEFAULT_COMPARE_FOODS,
  SAMPLE_INGREDIENTS,
  SAMPLE_VIRAL_POST,
  scoreHeadline,
  type CatFoodCompareItem,
  type CatLifeStage,
  type IngredientAnalysis,
  type ViralDeconstruction,
} from '../lib/catTools';
import { getPlatformSpec } from '../lib/platforms';
import { useStudioStore } from '../store/useStudioStore';

type ToolSection = 'psychology' | 'capsule' | 'expense' | 'ingredients' | 'headline' | 'viral' | 'compare' | 'care';

export function ToolsTab() {
  const [section, setSection] = useState<ToolSection>('psychology');

  return (
    <div className="p-5 space-y-5">
      <div role="tablist" aria-label="垂类工具切换" className="flex flex-wrap gap-1 p-1 rounded-xl glass-segmented">
        {[
          { id: 'psychology' as const, label: '猫语心理室', icon: Heart },
          { id: 'capsule' as const, label: '时光胶囊', icon: Clock },
          { id: 'expense' as const, label: '养猫账单反差', icon: Calculator },
          { id: 'ingredients' as const, label: '配料表解析', icon: FlaskConical },
          { id: 'headline' as const, label: '标题评分', icon: Award },
          { id: 'viral' as const, label: '爆文拆解', icon: FileSearch },
          { id: 'compare' as const, label: '猫粮对比表', icon: Scale },
          { id: 'care' as const, label: '驱虫疫苗速查', icon: CalendarCheck },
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
              className={`studio-focus micro-press flex-1 min-w-[92px] inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs whitespace-nowrap transition-colors ${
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
        {section === 'psychology' && <CatPsychologySection />}
        {section === 'capsule' && <CatTimeCapsuleSection />}
        {section === 'expense' && <CatExpenseStorySection />}
        {section === 'ingredients' && <IngredientAnalyzerSection />}
        {section === 'headline' && <HeadlineScorerSection />}
        {section === 'viral' && <ViralDeconstructorSection />}
        {section === 'compare' && <CatFoodCompareSection />}
        {section === 'care' && <CatCareScheduleSection />}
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

/* ==================== 4. 多款猫粮横向对比表生成器 ==================== */
function CatFoodCompareSection() {
  const draft = useStudioStore((s) => s.draft);
  const updateArticle = useStudioStore((s) => s.updateArticle);
  const showToast = useStudioStore((s) => s.showToast);

  const [items, setItems] = useState<CatFoodCompareItem[]>(DEFAULT_COMPARE_FOODS);
  const markdown = useMemo(() => buildCatFoodComparisonMarkdown(items), [items]);

  const updateField = (idx: number, field: keyof CatFoodCompareItem, value: string) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  };

  const handleInsert = () => {
    if (!markdown) return;
    updateArticle(`${draft.article.trim()}\n\n${markdown}`);
    showToast('已将猫粮横向对比表插入当前正文末尾');
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        {items.map((item, idx) => (
          <div key={idx} className="p-3.5 rounded-2xl glass-subcard space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#FAD0AA] shrink-0">款 {idx + 1}</span>
              <input
                type="text"
                aria-label={`猫粮 ${idx + 1} 名称`}
                value={item.name}
                onChange={(e) => updateField(idx, 'name', e.target.value)}
                className="studio-focus glass-input flex-1 px-2.5 py-1.5 rounded-lg text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                aria-label={`猫粮 ${idx + 1} 粗蛋白`}
                value={item.protein}
                onChange={(e) => updateField(idx, 'protein', e.target.value)}
                placeholder="粗蛋白"
                className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs font-mono text-zinc-200"
              />
              <input
                type="text"
                aria-label={`猫粮 ${idx + 1} 粗脂肪`}
                value={item.fat}
                onChange={(e) => updateField(idx, 'fat', e.target.value)}
                placeholder="粗脂肪"
                className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs font-mono text-zinc-200"
              />
              <input
                type="text"
                aria-label={`猫粮 ${idx + 1} 单价`}
                value={item.pricePerKg}
                onChange={(e) => updateField(idx, 'pricePerKg', e.target.value)}
                placeholder="折合单价"
                className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs font-mono text-zinc-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                aria-label={`猫粮 ${idx + 1} 主肉源`}
                value={item.mainMeat}
                onChange={(e) => updateField(idx, 'mainMeat', e.target.value)}
                placeholder="主肉源"
                className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs text-zinc-200"
              />
              <input
                type="text"
                aria-label={`猫粮 ${idx + 1} 适配猫咪`}
                value={item.suitability}
                onChange={(e) => updateField(idx, 'suitability', e.target.value)}
                placeholder="适配猫咪"
                className="studio-focus glass-input px-2.5 py-1.5 rounded-lg text-xs text-zinc-200"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="p-3.5 rounded-2xl bg-black/25 border border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">生成的对比表格（Markdown）</span>
          <button
            type="button"
            onClick={handleInsert}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>一键插入正文</span>
          </button>
        </div>
        <pre className="text-[11px] font-mono text-zinc-300 whitespace-pre-wrap break-words leading-relaxed">
          {markdown}
        </pre>
      </div>
    </div>
  );
}

/* ==================== 5. 驱虫 / 疫苗 / 体检周期速查卡 ==================== */
function CatCareScheduleSection() {
  const draft = useStudioStore((s) => s.draft);
  const updateArticle = useStudioStore((s) => s.updateArticle);
  const showToast = useStudioStore((s) => s.showToast);

  const [stage, setStage] = useState<CatLifeStage>('adult');
  const cfg = CAT_CARE_SCHEDULES[stage];
  const markdown = useMemo(() => buildCatCareScheduleMarkdown(stage), [stage]);

  const handleInsert = () => {
    updateArticle(`${draft.article.trim()}\n\n${markdown}`);
    showToast(`已将「${cfg.label}」驱虫疫苗速查表插入正文末尾`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5">
        {(['kitten', 'adult', 'senior'] as CatLifeStage[]).map((key) => {
          const active = key === stage;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStage(key)}
              className={`studio-focus micro-press py-2 px-2.5 rounded-xl text-xs border transition-colors ${
                active ? 'accent-chip-active font-medium' : 'glass-subcard text-zinc-300 hover:text-white'
              }`}
            >
              {key === 'kitten' ? '幼猫 (2–12月)' : key === 'adult' ? '成年猫 (1–7岁)' : '老年猫 (7岁+)'}
            </button>
          );
        })}
      </div>

      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-100">{cfg.label}</span>
          <button
            type="button"
            onClick={handleInsert}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>一键插入正文</span>
          </button>
        </div>

        <div className="space-y-2">
          {cfg.rows.map((row) => (
            <div key={row.category} className="p-3 rounded-xl bg-black/20 border border-white/[0.06] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-zinc-100">{row.category}</span>
                <span className="px-2 py-0.5 rounded bg-[#F08A3C]/15 text-[#FAD0AA] text-[11px]">{row.cycle}</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">{row.keyNote}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== 6. 猫语心理室（行为心理深挖 & 猫第一人称独白成稿） ==================== */
function CatPsychologySection() {
  const platform = useStudioStore((s) => s.platform);
  const catProfiles = useStudioStore((s) => s.catProfiles);
  const activeCatId = useStudioStore((s) => s.activeCatId);
  const applyGeneratedContentAsDraft = useStudioStore((s) => s.applyGeneratedContentAsDraft);
  const addSnippet = useStudioStore((s) => s.addSnippet);
  const showToast = useStudioStore((s) => s.showToast);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(CAT_BEHAVIOR_PRESETS[0].id);
  const [customBehavior, setCustomBehavior] = useState<string>('');
  const [copiedMono, setCopiedMono] = useState(false);

  const activeCat = useMemo(
    () => (activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null),
    [activeCatId, catProfiles],
  );
  const spec = getPlatformSpec(platform);

  const insight = useMemo(() => {
    const query = customBehavior.trim() || selectedPresetId;
    return translateCatBehavior(query, activeCat);
  }, [activeCat, customBehavior, selectedPresetId]);

  const handleCopyMonologue = async () => {
    const ok = await copyText(insight.catMonologue);
    if (ok) {
      setCopiedMono(true);
      window.setTimeout(() => setCopiedMono(false), 1600);
    }
    showToast(ok ? '已复制小猫第一人称独白金句' : '复制失败，请检查剪贴板权限', !ok);
  };

  const handleBuildDraft = (mode: CatPsychologyDraftMode) => {
    const content = buildCatPsychologyDraft(insight, mode, platform, activeCat);
    applyGeneratedContentAsDraft(content, {
      topic: content.titles[0] || insight.behavior,
      tone: mode === 'cat_pov' ? 'story' : 'roast',
      source: mode === 'cat_pov' ? '垂类工具 · 猫第一人称独白' : '垂类工具 · 先吐槽后破防',
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">选择高频迷惑/暖心行为（或输入自家猫刚刚干的事）</span>
          <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[11px] text-zinc-300">
            {activeCat ? `主角：${activeCat.name}（${activeCat.breed}）` : '可在创作台绑定主角猫咪'}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CAT_BEHAVIOR_PRESETS.map((preset) => {
            const active = !customBehavior.trim() && selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setCustomBehavior('');
                  setSelectedPresetId(preset.id);
                }}
                className={`studio-focus micro-press px-2.5 py-1 rounded-xl text-xs border transition-colors ${
                  active ? 'accent-chip-active font-medium' : 'glass-btn text-zinc-300 hover:text-white'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          aria-label="自定义猫咪行为"
          value={customBehavior}
          onChange={(e) => setCustomBehavior(e.target.value)}
          placeholder="也可输入自家猫的迷惑/暖心行为，例如：每天早上五点准时蹲在枕头边拍我的脸…"
          className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-white placeholder:text-zinc-500"
        />
      </div>

      {/* 三层情绪与心理深度拆解 */}
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="text-xs font-semibold text-zinc-100 leading-relaxed">
          行为现场：{insight.behavior}
        </div>

        <div className="p-3 rounded-xl bg-black/25 border border-white/[0.07] space-y-1">
          <span className="inline-block px-1.5 py-0.5 rounded bg-[#F08A3C]/18 text-[#FAD0AA] text-[10px] font-medium">
            人类第一反应（槽点表象）
          </span>
          <p className="text-xs text-zinc-200 leading-relaxed">{insight.humanMisread}</p>
        </div>

        <div className="p-3 rounded-xl bg-black/25 border border-white/[0.07] space-y-1">
          <span className="inline-block px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px] font-medium">
            猫咪真实心理（行为学与依恋真相）
          </span>
          <p className="text-xs text-zinc-200 leading-relaxed">{insight.realPsychology}</p>
        </div>

        <div className="p-3 rounded-xl bg-emerald-500/[0.07] border border-emerald-400/25 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-medium">
              小猫第一人称内心独白（有槽点 · 有温度）
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  addSnippet(
                    `猫语独白 · ${insight.behavior.slice(0, 10)}`,
                    'warm_quote',
                    `> “${insight.catMonologue}”`,
                  )
                }
                className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] text-zinc-200 hover:text-white"
              >
                <PlusCircle className="w-3 h-3" strokeWidth={1.75} />
                <span>存入弹药库</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyMonologue()}
                className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] text-emerald-200 hover:text-white"
              >
                {copiedMono ? <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} /> : <Copy className="w-3 h-3" strokeWidth={1.75} />}
                <span>{copiedMono ? '已复制金句' : '复制独白'}</span>
              </button>
            </div>
          </div>
          <p className="text-xs text-zinc-100 leading-relaxed">“{insight.catMonologue}”</p>
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed">
          <span className="text-zinc-300 font-medium">温柔回应建议：</span>
          {insight.careTip}
        </p>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleBuildDraft('cat_pov')}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium"
          >
            <span>生成小猫独白稿（{spec.shortName}）</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={() => handleBuildDraft('contrast')}
            className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium text-[#FAD0AA] hover:text-white"
          >
            <span>生成先吐槽后破防稿</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 7. 养猫账单 vs 情绪治愈值反差生成器（F04） ==================== */
function CatExpenseStorySection() {
  const platform = useStudioStore((s) => s.platform);
  const catProfiles = useStudioStore((s) => s.catProfiles);
  const activeCatId = useStudioStore((s) => s.activeCatId);
  const applyGeneratedContentAsDraft = useStudioStore((s) => s.applyGeneratedContentAsDraft);

  const [expense, setExpense] = useState<CatExpenseInput>(DEFAULT_CAT_EXPENSE);
  const activeCat = useMemo(
    () => (activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null),
    [activeCatId, catProfiles],
  );
  const spec = getPlatformSpec(platform);
  const summary = useMemo(() => computeCatExpenseSummary(expense), [expense]);

  const updateField = (key: keyof CatExpenseInput, raw: string) => {
    const val = Math.max(0, Number(raw) || 0);
    setExpense((prev) => ({ ...prev, [key]: val }));
  };

  const handleGenerateStory = () => {
    const content = buildCatExpenseStoryDraft(expense, platform, activeCat);
    applyGeneratedContentAsDraft(content, {
      topic: content.titles[0] || `年度养猫账单${summary.yearlyTotal}元`,
      tone: 'roast',
      source: '垂类工具 · 养猫账单反差器',
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">录入自家猫真实开销（含逆子战损费）</span>
          <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/18 text-[#FAD0AA] text-[11px] font-medium">
            {summary.roastBadge}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-400">月均主粮 (元/月)</span>
            <input
              type="number"
              min={0}
              value={expense.foodMonthly}
              onChange={(e) => updateField('foodMonthly', e.target.value)}
              className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-400">月均猫砂 (元/月)</span>
            <input
              type="number"
              min={0}
              value={expense.litterMonthly}
              onChange={(e) => updateField('litterMonthly', e.target.value)}
              className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-400">月均罐头零食 (元/月)</span>
            <input
              type="number"
              min={0}
              value={expense.snacksMonthly}
              onChange={(e) => updateField('snacksMonthly', e.target.value)}
              className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-400">年度体检驱虫疫苗 (元/年)</span>
            <input
              type="number"
              min={0}
              value={expense.medicalYearly}
              onChange={(e) => updateField('medicalYearly', e.target.value)}
              className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-amber-200/90">年度逆子战损费 (抓沙发/碎杯子)</span>
            <input
              type="number"
              min={0}
              value={expense.damageYearly}
              onChange={(e) => updateField('damageYearly', e.target.value)}
              className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-amber-100 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-emerald-300/90">日均陪伴治愈时长 (小时/天)</span>
            <input
              type="number"
              min={1}
              max={24}
              value={expense.companionshipHoursPerDay}
              onChange={(e) => updateField('companionshipHoursPerDay', e.target.value)}
              className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-emerald-200 font-mono"
            />
          </label>
        </div>

        {/* 情绪反差数据卡 */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-black/25 border border-white/[0.07]">
            <div className="text-[10px] text-zinc-500">全年碎钞总计</div>
            <div className="text-sm font-mono font-semibold text-zinc-100 tabular-nums">{summary.yearlyTotal} 元</div>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/[0.08] border border-amber-400/20">
            <div className="text-[10px] text-amber-200/80">逆子战损占比</div>
            <div className="text-sm font-mono font-semibold text-amber-200 tabular-nums">{summary.damageSharePct}%</div>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-400/25">
            <div className="text-[10px] text-emerald-300/90">折算日均买快乐</div>
            <div className="text-sm font-mono font-semibold text-emerald-300 tabular-nums">{summary.dailyCost} 元/天</div>
          </div>
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed">
          反差钩子预览：看似一年花掉 {summary.yearlyTotal} 元，但折合每小时无条件陪伴仅 <span className="text-emerald-300 font-mono">{summary.hourlyHealingCost} 元</span>——连半杯奶茶钱都不到，却买断了一只小猫 365 天守在门口等你的满眼欢喜。
        </p>

        <button
          type="button"
          onClick={handleGenerateStory}
          className="studio-focus micro-press glass-cta-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-medium"
        >
          <span>一键生成「账单吐槽 → 治愈破防」反差图文（{spec.shortName}）</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}

/* ==================== 8. 小猫时光胶囊 & 猫龄换算纪念日家书工坊 ==================== */
function CatTimeCapsuleSection() {
  const platform = useStudioStore((s) => s.platform);
  const catProfiles = useStudioStore((s) => s.catProfiles);
  const activeCatId = useStudioStore((s) => s.activeCatId);
  const applyGeneratedContentAsDraft = useStudioStore((s) => s.applyGeneratedContentAsDraft);

  const activeCat = useMemo(
    () => (activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null),
    [activeCatId, catProfiles],
  );
  const defaultAge = useMemo(() => {
    const num = parseFloat(activeCat?.age || '');
    return Number.isFinite(num) && num > 0 ? num : 3;
  }, [activeCat]);

  const [milestone, setMilestone] = useState<CatMilestoneType>('adopt_anniversary');
  const [catYears, setCatYears] = useState<number>(defaultAge);
  const [memoryDetail, setMemoryDetail] = useState<string>(CAT_MILESTONES[0].defaultMemory);
  const [wishNote, setWishNote] = useState<string>('不求你多聪明懂事，只愿你每天能吃能睡、慢一点变老');

  const spec = getPlatformSpec(platform);
  const ageEq = useMemo(() => computeCatHumanAgeEquivalent(catYears), [catYears]);
  const activeMilestoneMeta = CAT_MILESTONES.find((m) => m.id === milestone) || CAT_MILESTONES[0];

  const handleSelectMilestone = (id: CatMilestoneType) => {
    setMilestone(id);
    const found = CAT_MILESTONES.find((m) => m.id === id);
    if (found) setMemoryDetail(found.defaultMemory);
  };

  const handleGenerateCapsule = () => {
    const content = buildCatTimeCapsuleDraft({
      milestone,
      catYears,
      memoryDetail,
      wishNote,
      platform,
      catProfile: activeCat,
    });
    applyGeneratedContentAsDraft(content, {
      topic: content.titles[0] || `${activeCat?.name || '小猫'}的${activeMilestoneMeta.label}`,
      tone: 'story',
      source: `垂类工具 · 时光胶囊（${activeMilestoneMeta.label}）`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">选择纪念日主题</span>
          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
            猫龄 {ageEq.catYears} 岁 ≈ 人类 {ageEq.humanYears} 岁 · {ageEq.lifeStageLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {CAT_MILESTONES.map((m) => {
            const active = m.id === milestone;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMilestone(m.id)}
                className={`studio-focus micro-press p-2.5 rounded-xl border text-left transition-colors ${
                  active ? 'accent-chip-active' : 'glass-subcard text-zinc-300 hover:text-white'
                }`}
              >
                <div className="text-xs font-medium">{m.label}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5 truncate">{m.subtitle}</div>
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="catAgeSlider" className="text-zinc-400">
              当前猫龄（支持 0.5–18 岁，实时折算人类年龄）
            </label>
            <span className="font-mono text-[#FAD0AA] tabular-nums">
              {ageEq.catYears} 岁 → 相当于人类 {ageEq.humanYears} 岁
            </span>
          </div>
          <input
            id="catAgeSlider"
            type="range"
            min={0.5}
            max={18}
            step={0.5}
            value={catYears}
            onChange={(e) => setCatYears(Number(e.target.value))}
            className="w-full accent-[#F08A3C] cursor-pointer"
          />
          <p className="text-[11px] text-zinc-400 leading-relaxed">{ageEq.psychologyHint}</p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="capsuleMemoryInput" className="text-[11px] text-zinc-400 block">
            最想写进时光胶囊的一个独家细节（有反差更有温度）
          </label>
          <textarea
            id="capsuleMemoryInput"
            rows={2}
            value={memoryDetail}
            onChange={(e) => setMemoryDetail(e.target.value)}
            className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-100 leading-relaxed resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="capsuleWishInput" className="text-[11px] text-zinc-400 block">
            写给小猫的新一年心愿
          </label>
          <input
            id="capsuleWishInput"
            type="text"
            value={wishNote}
            onChange={(e) => setWishNote(e.target.value)}
            className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-white"
          />
        </div>

        <button
          type="button"
          onClick={handleGenerateCapsule}
          className="studio-focus micro-press glass-cta-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-medium"
        >
          <span>一键生成「{activeMilestoneMeta.label}家书 + 小猫傲娇回信」（{spec.shortName}）</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
