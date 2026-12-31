import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  HardDriveDownload,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { isApiReady } from '../lib/api';
import { copyText } from '../lib/clipboard';
import {
  buildAiWorkshopPrompt,
  buildDouyinCardHtml,
  DOUYIN_PLAYTYPES,
  getDouyinPlayTypeMeta,
  validateDouyinCard,
} from '../lib/douyinCard';
import { triggerFileDownload } from '../lib/exporter';
import { useStudioStore } from '../store/useStudioStore';

type EditorPane = 'face' | 'landing';

export function DouyinCardEditor() {
  const douyinCard = useStudioStore((s) => s.douyinCard);
  const api = useStudioStore((s) => s.api);
  const isGeneratingDouyinCard = useStudioStore((s) => s.isGeneratingDouyinCard);
  const accountName = useStudioStore((s) => s.accountName);
  const draft = useStudioStore((s) => s.draft);
  const setDouyinPlayType = useStudioStore((s) => s.setDouyinPlayType);
  const updateDouyinCard = useStudioStore((s) => s.updateDouyinCard);
  const generateDouyinCardWithAi = useStudioStore((s) => s.generateDouyinCardWithAi);
  const showToast = useStudioStore((s) => s.showToast);

  const [pane, setPane] = useState<EditorPane>('face');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [savingLocal, setSavingLocal] = useState(false);
  const [cliStatus, setCliStatus] = useState<{ installed: boolean; bin: string | null; savedPath?: string } | null>(null);

  const meta = getDouyinPlayTypeMeta(douyinCard.playType);
  const validation = useMemo(() => validateDouyinCard(douyinCard), [douyinCard]);
  const coverImageUrl = draft.imagePrompts.find((p) => Boolean(p.imageUrl))?.imageUrl;

  const handleCopyAiWorkshop = async () => {
    const ok = await copyText(buildAiWorkshopPrompt(douyinCard, accountName));
    if (ok) {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    }
    showToast(ok ? '已复制抖音 AI 工坊标准创作指令' : '复制失败', !ok);
  };

  const handleExportH5 = () => {
    const html = buildDouyinCardHtml(douyinCard, accountName, coverImageUrl);
    const safeName = (douyinCard.cardFace.hookTitle || 'douyin-interest-card')
      .replace(/[\\/:*?"<>|\r\n]+/g, '_')
      .slice(0, 36);
    const filename = `${safeName}-兴趣卡H5.html`;
    triggerFileDownload(html, filename, 'text/html;charset=utf-8');
    showToast(`已导出可运行交互 H5：${filename}`);
  };

  const handleSaveH5LocalAndProbeCli = async () => {
    if (savingLocal) return;
    setSavingLocal(true);
    try {
      const html = buildDouyinCardHtml(douyinCard, accountName, coverImageUrl);
      const safeName = (douyinCard.cardFace.hookTitle || 'douyin-interest-card')
        .replace(/[\\/:*?"<>|\r\n]+/g, '_')
        .slice(0, 36);
      const filename = `${safeName}-兴趣卡H5.html`;
      const [saveRes, cliRes] = await Promise.all([
        fetch('/api/douyin/save-h5', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename, html }),
        }).then((r) => r.json()),
        fetch('/api/douyin/cli-status').then((r) => r.json()).catch(() => ({ installed: false, bin: null })),
      ]);
      if (!saveRes?.ok) {
        throw new Error(saveRes?.error || '本地直写失败');
      }
      setCliStatus({
        installed: Boolean(cliRes?.installed),
        bin: cliRes?.bin || null,
        savedPath: saveRes.filePath,
      });
      showToast(
        cliRes?.installed
          ? `已直写本地 H5 并检测到 CLI (${cliRes.bin})`
          : `已直写本地 H5：data/douyin-cards/${saveRes.filename}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '本地直写失败', true);
    } finally {
      setSavingLocal(false);
    }
  };

  const handleAddOption = () => {
    if (douyinCard.cardFace.options.length >= 4) {
      showToast('卡面建议控制在 2–4 个点击选项，避免信息流拥挤', true);
      return;
    }
    updateDouyinCard((cur) => ({
      ...cur,
      cardFace: {
        ...cur.cardFace,
        options: [
          ...cur.cardFace.options,
          {
            id: `opt_${Date.now()}`,
            label: `新选项 ${cur.cardFace.options.length + 1}`,
            tag: '点击查看',
            votes: 120,
            resultTitle: '专属互动结果',
            resultBody: '这里承接用户点击后的深度解读，与卡面信息不重复。',
            tips: ['补充一条可直接落地的养猫实操建议'],
          },
        ],
      },
    }));
  };

  return (
    <div className="glass-panel rounded-[22px] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#F08A3C]" strokeWidth={1.8} />
          <span className="text-xs font-semibold text-zinc-100">抖音兴趣卡 · 互动玩法与双结构设计</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isGeneratingDouyinCard}
            onClick={() => void generateDouyinCardWithAi()}
            className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-zinc-200 hover:text-white disabled:opacity-50 whitespace-nowrap"
          >
            {isGeneratingDouyinCard ? (
              <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.8} />
            ) : (
              <RefreshCw className="w-3 h-3" strokeWidth={1.75} />
            )}
            <span>{isGeneratingDouyinCard ? '生成中…' : isApiReady(api) ? 'AI 定制方案' : '按当前选题刷新'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyAiWorkshop()}
            className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-[#FAD0AA] hover:text-white whitespace-nowrap"
          >
            {copiedPrompt ? (
              <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} />
            ) : (
              <Copy className="w-3 h-3" strokeWidth={1.75} />
            )}
            <span>{copiedPrompt ? '已复制指令' : 'AI 工坊指令'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportH5}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap"
          >
            <Code2 className="w-3 h-3" strokeWidth={1.85} />
            <span>导出交互 H5</span>
          </button>
          <button
            type="button"
            disabled={savingLocal}
            onClick={() => void handleSaveH5LocalAndProbeCli()}
            title="将 H5 直接写入本地 data/douyin-cards 目录并探测抖音兴趣卡 CLI"
            className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-zinc-200 hover:text-white disabled:opacity-50 whitespace-nowrap"
          >
            {savingLocal ? (
              <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.8} />
            ) : (
              <HardDriveDownload className="w-3 h-3 text-emerald-300" strokeWidth={1.8} />
            )}
            <span>直写本地 & 探 CLI</span>
          </button>
        </div>
      </div>

      {cliStatus && (
        <div className="px-3 py-2 rounded-xl bg-black/25 border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className={cliStatus.installed ? 'text-emerald-300' : 'text-zinc-300'}>
            {cliStatus.installed
              ? `已检测到本机 CLI：${cliStatus.bin}`
              : '未检测到本机抖音兴趣卡 CLI（可去「发布清单」复制安装引导）'}
          </span>
          {cliStatus.savedPath && (
            <span className="font-mono text-[10px] text-zinc-400 truncate max-w-[260px]" title={cliStatus.savedPath}>
              已保存：{cliStatus.savedPath}
            </span>
          )}
        </div>
      )}

      {/* 6 大官方猫宠玩法选择 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-400">官方玩法模板</span>
          <span className="text-zinc-500">
            {meta.officialType} · {meta.cardActionHint} → {meta.landingHint}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="选择抖音兴趣卡玩法">
          {DOUYIN_PLAYTYPES.map((item) => {
            const active = item.id === douyinCard.playType;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setDouyinPlayType(item.id)}
                className={`studio-focus micro-press px-3 py-1.5 rounded-xl text-xs border transition-colors whitespace-nowrap ${
                  active
                    ? 'accent-chip-active font-medium'
                    : 'glass-subcard text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.07]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 必选双结构切换：卡面 vs 落地页 */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl glass-segmented" role="tablist" aria-label="兴趣卡双结构编辑">
        <button
          type="button"
          role="tab"
          aria-selected={pane === 'face'}
          onClick={() => setPane('face')}
          className={`studio-focus py-1.5 px-3 rounded-lg text-xs transition-colors ${
            pane === 'face'
              ? 'glass-thumb-active font-medium text-white'
              : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
          }`}
        >
          卡面设计（信息流点击）
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pane === 'landing'}
          onClick={() => setPane('landing')}
          className={`studio-focus py-1.5 px-3 rounded-lg text-xs transition-colors ${
            pane === 'landing'
              ? 'glass-thumb-active font-medium text-white'
              : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
          }`}
        >
          落地页设计（深度承接）
        </button>
      </div>

      {pane === 'face' ? (
        <div className="space-y-3 panel-enter">
          <div className="grid grid-cols-1 gap-2.5">
            <label className="space-y-1 block">
              <span className="text-[11px] text-zinc-400">卡面主标题（建议 ≤20 字，直击钩子）</span>
              <input
                type="text"
                aria-label="卡面主标题"
                value={douyinCard.cardFace.hookTitle}
                onChange={(e) =>
                  updateDouyinCard((cur) => ({
                    ...cur,
                    cardFace: { ...cur.cardFace, hookTitle: e.target.value },
                  }))
                }
                className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-white"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[11px] text-zinc-400">卡面引导副标（仅引导点击，不依赖滑动/长按）</span>
              <input
                type="text"
                aria-label="卡面引导副标"
                value={douyinCard.cardFace.subtitle}
                onChange={(e) =>
                  updateDouyinCard((cur) => ({
                    ...cur,
                    cardFace: { ...cur.cardFace, subtitle: e.target.value },
                  }))
                }
                className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-100"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-400">
                卡面可点击选项（{douyinCard.cardFace.options.length}/4，点击右侧预览区可真实体验）
              </span>
              <button
                type="button"
                onClick={handleAddOption}
                className="studio-focus inline-flex items-center gap-1 text-[11px] text-[#FAD0AA] hover:text-white"
              >
                <Plus className="w-3 h-3" strokeWidth={1.8} />
                <span>新增选项</span>
              </button>
            </div>

            <div className="space-y-2">
              {douyinCard.cardFace.options.map((opt, idx) => (
                <div key={opt.id} className="p-3 rounded-xl glass-subcard space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-[#FAD0AA] shrink-0">0{idx + 1}</span>
                    <input
                      type="text"
                      aria-label={`选项 ${idx + 1} 文案`}
                      value={opt.label}
                      onChange={(e) =>
                        updateDouyinCard((cur) => ({
                          ...cur,
                          cardFace: {
                            ...cur.cardFace,
                            options: cur.cardFace.options.map((o) =>
                              o.id === opt.id ? { ...o, label: e.target.value } : o,
                            ),
                          },
                        }))
                      }
                      className="studio-focus glass-input flex-1 px-2.5 py-1.5 rounded-lg text-xs text-white"
                    />
                    <input
                      type="text"
                      aria-label={`选项 ${idx + 1} 标签`}
                      value={opt.tag || ''}
                      onChange={(e) =>
                        updateDouyinCard((cur) => ({
                          ...cur,
                          cardFace: {
                            ...cur.cardFace,
                            options: cur.cardFace.options.map((o) =>
                              o.id === opt.id ? { ...o, tag: e.target.value } : o,
                            ),
                          },
                        }))
                      }
                      placeholder="角标"
                      className="studio-focus glass-input w-20 px-2 py-1.5 rounded-lg text-xs text-zinc-200"
                    />
                    {douyinCard.cardFace.options.length > 2 && (
                      <button
                        type="button"
                        aria-label={`删除选项 ${opt.label}`}
                        onClick={() =>
                          updateDouyinCard((cur) => ({
                            ...cur,
                            cardFace: {
                              ...cur.cardFace,
                              options: cur.cardFace.options.filter((o) => o.id !== opt.id),
                            },
                          }))
                        }
                        className="studio-focus p-1 text-zinc-500 hover:text-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    aria-label={`选项 ${idx + 1} 落地页结果标题`}
                    value={opt.resultTitle}
                    onChange={(e) =>
                      updateDouyinCard((cur) => ({
                        ...cur,
                        cardFace: {
                          ...cur.cardFace,
                          options: cur.cardFace.options.map((o) =>
                            o.id === opt.id ? { ...o, resultTitle: e.target.value } : o,
                          ),
                        },
                      }))
                    }
                    placeholder="点击后在落地页展示的结果标题"
                    className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-[11px] text-zinc-200"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 panel-enter">
          <label className="space-y-1 block">
            <span className="text-[11px] text-zinc-400">落地页主标题（不得与卡面标题重复）</span>
            <input
              type="text"
              aria-label="落地页主标题"
              value={douyinCard.landingPage.heading}
              onChange={(e) =>
                updateDouyinCard((cur) => ({
                  ...cur,
                  landingPage: { ...cur.landingPage, heading: e.target.value },
                }))
              }
              className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-white"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[11px] text-zinc-400">落地页深度承接说明</span>
            <textarea
              rows={2}
              aria-label="落地页深度承接说明"
              value={douyinCard.landingPage.intro}
              onChange={(e) =>
                updateDouyinCard((cur) => ({
                  ...cur,
                  landingPage: { ...cur.landingPage, intro: e.target.value },
                }))
              }
              className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-100 resize-none"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[11px] text-zinc-400">关注 / 侧边栏复访引导语</span>
            <input
              type="text"
              aria-label="关注引导语"
              value={douyinCard.landingPage.followCta}
              onChange={(e) =>
                updateDouyinCard((cur) => ({
                  ...cur,
                  landingPage: { ...cur.landingPage, followCta: e.target.value },
                }))
              }
              className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-100"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[11px] text-zinc-400">合规免责声明（审核必看）</span>
            <input
              type="text"
              aria-label="合规免责声明"
              value={douyinCard.landingPage.disclaimer}
              onChange={(e) =>
                updateDouyinCard((cur) => ({
                  ...cur,
                  landingPage: { ...cur.landingPage, disclaimer: e.target.value },
                }))
              }
              className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-300"
            />
          </label>
        </div>
      )}

      {/* 官方规范实时校验条 */}
      <div className="pt-2.5 hairline-t grid grid-cols-2 gap-1.5">
        {validation.checks.map((chk) => (
          <div
            key={chk.id}
            title={chk.detail}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/20 border border-white/[0.06] text-[11px]"
          >
            {chk.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={2} />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-[#F5A869] shrink-0" strokeWidth={2} />
            )}
            <span className={`truncate ${chk.ok ? 'text-zinc-300' : 'text-[#FAD0AA]'}`}>{chk.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
