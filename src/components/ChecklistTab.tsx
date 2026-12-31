import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RotateCcw,
  Share2,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { copyText } from '../lib/clipboard';
import { formatCommentSandboxText, simulateReaderComments } from '../lib/commentSimulator';
import { triggerFileDownload } from '../lib/exporter';
import {
  buildCatVideoStoryboard,
  buildStoryboardCsv,
  formatStoryboardText,
} from '../lib/videoStoryboard';
import {
  buildCommentEngagementPack,
  buildDouyinScript,
  buildMomentsCopy,
  buildPinnedComment,
  buildWeitoutiaoCopy,
  buildXiaohongshuCopy,
} from '../lib/distribution';
import {
  buildAiWorkshopPrompt,
  buildDouyinCliInstallPrompt,
  buildDouyinCliSyncPrompt,
} from '../lib/douyinCard';
import { evaluatePublishReadiness, type ReadinessFixAction } from '../lib/readiness';
import { useStudioStore } from '../store/useStudioStore';

type DistChannel = 'xhs' | 'moments' | 'comment' | 'sandbox' | 'storyboard' | 'douyin' | 'weitoutiao';

const DIST_CHANNELS: { id: DistChannel; label: string; toastLabel: string }[] = [
  { id: 'xhs', label: '小红书笔记', toastLabel: '小红书笔记文案' },
  { id: 'moments', label: '朋友圈短评', toastLabel: '朋友圈转发短评' },
  { id: 'comment', label: '评论区三连控评', toastLabel: '评论区三连控评神评包' },
  { id: 'sandbox', label: '读者评论沙盘', toastLabel: '读者评论沙盘与神回复' },
  { id: 'storyboard', label: '短视频分镜表', toastLabel: '短视频实拍分镜台本' },
  { id: 'douyin', label: '抖音口播', toastLabel: '抖音/视频号口播脚本' },
  { id: 'weitoutiao', label: '微头条动态', toastLabel: '微头条短动态文案' },
];

export function ChecklistTab() {
  const platform = useStudioStore((s) => s.platform);
  const checklist = useStudioStore((s) => s.checklist);
  const draft = useStudioStore((s) => s.draft);
  const douyinCard = useStudioStore((s) => s.douyinCard);
  const accountName = useStudioStore((s) => s.accountName);
  const auditRules = useStudioStore((s) => s.auditRules);
  const catProfiles = useStudioStore((s) => s.catProfiles);
  const activeCatId = useStudioStore((s) => s.activeCatId);
  const toggleChecklistItem = useStudioStore((s) => s.toggleChecklistItem);
  const addChecklistItem = useStudioStore((s) => s.addChecklistItem);
  const deleteChecklistItem = useStudioStore((s) => s.deleteChecklistItem);
  const resetChecklist = useStudioStore((s) => s.resetChecklist);
  const setActiveSubTab = useStudioStore((s) => s.setActiveSubTab);
  const autoDesensitize = useStudioStore((s) => s.autoDesensitize);
  const autoSplitParagraphs = useStudioStore((s) => s.autoSplitParagraphs);
  const showToast = useStudioStore((s) => s.showToast);

  const [newItem, setNewItem] = useState('');
  const [activeChannel, setActiveChannel] = useState<DistChannel>('xhs');
  const [copiedKey, setCopiedKey] = useState<DistChannel | null>(null);
  const [copiedFloorId, setCopiedFloorId] = useState<string | null>(null);

  const activeCat = useMemo(
    () => (activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null),
    [activeCatId, catProfiles],
  );
  const commentPack = useMemo(
    () => buildCommentEngagementPack(draft, activeCat),
    [activeCat, draft],
  );
  const sandboxPairs = useMemo(
    () => simulateReaderComments(draft, activeCat),
    [activeCat, draft],
  );
  const storyboardShots = useMemo(
    () => buildCatVideoStoryboard(draft, activeCat),
    [activeCat, draft],
  );

  const readiness = useMemo(
    () => evaluatePublishReadiness(draft, platform, auditRules, douyinCard),
    [draft, platform, auditRules, douyinCard],
  );

  const distText = useMemo(() => {
    switch (activeChannel) {
      case 'xhs':
        return buildXiaohongshuCopy(draft);
      case 'moments':
        return buildMomentsCopy(draft, accountName);
      case 'comment':
        return buildPinnedComment(draft, activeCat);
      case 'sandbox':
        return formatCommentSandboxText(draft, activeCat);
      case 'storyboard':
        return formatStoryboardText(draft, activeCat);
      case 'douyin':
        return buildDouyinScript(draft);
      case 'weitoutiao':
        return buildWeitoutiaoCopy(draft);
    }
  }, [accountName, activeCat, activeChannel, draft]);

  const doneCount = checklist.filter((c) => c.done).length;
  const pct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const handleFixAction = (action: ReadinessFixAction) => {
    switch (action) {
      case 'compose':
        setActiveSubTab('compose');
        break;
      case 'desensitize':
        autoDesensitize();
        break;
      case 'split':
        autoSplitParagraphs();
        break;
      case 'titles':
      case 'deai':
        setActiveSubTab('titles');
        break;
      case 'images':
        setActiveSubTab('images');
        break;
    }
  };

  const handleCopyDouyinCmd = async (text: string, label: string) => {
    const ok = await copyText(text);
    showToast(ok ? `已复制${label}` : '复制失败，请检查剪贴板权限', !ok);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    addChecklistItem(newItem);
    setNewItem('');
  };

  const handleCopySnippet = async () => {
    const channelMeta = DIST_CHANNELS.find((c) => c.id === activeChannel) || DIST_CHANNELS[0];
    const ok = await copyText(distText);
    if (ok) {
      setCopiedKey(activeChannel);
      showToast(`已复制${channelMeta.toastLabel}`);
      window.setTimeout(() => setCopiedKey((cur) => (cur === activeChannel ? null : cur)), 1800);
    } else {
      showToast('复制失败，请检查浏览器剪贴板权限', true);
    }
  };

  return (
    <div className="p-5 space-y-5">
      {/* ==================== 1. 发布前 5 维自动质检 ==================== */}
      <div className="p-4 rounded-2xl glass-subcard space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-100">
            <ShieldCheck className="w-4 h-4 text-[#F08A3C]" strokeWidth={1.8} />
            <span>{platform === 'douyin_card' ? '抖音兴趣卡专项审核质检' : '发布前自动质检'}</span>
          </div>
          <span
            className={`text-xs font-mono font-semibold tabular-nums ${
              readiness.passedCount === readiness.totalCount ? 'text-emerald-300' : 'text-[#FAD0AA]'
            }`}
          >
            {readiness.passedCount}/{readiness.totalCount} 项通过
          </span>
        </div>

        <div className="w-full h-1.5 bg-black/35 rounded-full overflow-hidden border border-white/[0.06]">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ease-out ${
              readiness.passedCount === readiness.totalCount
                ? 'bg-gradient-to-r from-emerald-400 to-[#12D16B]'
                : 'bg-gradient-to-r from-[#F08A3C] to-[#F5A869]'
            }`}
            style={{ width: `${readiness.score}%` }}
          />
        </div>

        <div className="space-y-1.5">
          {readiness.items.map((item) => (
            <div
              key={item.id}
              className="px-3 py-2 rounded-xl bg-black/20 border border-white/[0.06] flex items-center justify-between gap-2.5"
            >
              <div className="flex items-start gap-2 min-w-0">
                {item.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" strokeWidth={2} />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-[#F5A869] mt-0.5 shrink-0" strokeWidth={2} />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-200">{item.label}</div>
                  <div className="text-[11px] text-zinc-400 leading-snug break-words">{item.detail}</div>
                </div>
              </div>

              {!item.passed && (
                <button
                  type="button"
                  onClick={() => handleFixAction(item.fixAction)}
                  className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-[#FAD0AA] hover:text-white whitespace-nowrap shrink-0"
                >
                  <span>{item.fixLabel}</span>
                  <ArrowRight className="w-3 h-3" strokeWidth={1.8} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 抖音兴趣卡上线通道：AI 工坊 / 官方 CLI 一键对接 */}
      {platform === 'douyin_card' && (
        <div className="p-4 rounded-2xl glass-subcard space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-100">
              <Terminal className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.8} />
              <span>抖音兴趣卡上线对接（AI 工坊 / CLI）</span>
            </div>
            <span className="text-[10px] text-zinc-500">首次需先登录创作者中心 AI 工坊</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => void handleCopyDouyinCmd(buildAiWorkshopPrompt(douyinCard, accountName), 'AI 工坊创作指令')}
              className="studio-focus micro-press glass-btn py-2 px-2.5 rounded-xl text-[11px] text-[#FAD0AA] hover:text-white whitespace-nowrap"
            >
              复制 AI 工坊指令
            </button>
            <button
              type="button"
              onClick={() => void handleCopyDouyinCmd(buildDouyinCliInstallPrompt(), '兴趣卡 CLI 安装指令')}
              className="studio-focus micro-press glass-btn py-2 px-2.5 rounded-xl text-[11px] text-zinc-200 hover:text-white whitespace-nowrap"
            >
              复制 CLI 安装引导
            </button>
            <button
              type="button"
              onClick={() => void handleCopyDouyinCmd(buildDouyinCliSyncPrompt(douyinCard, accountName), 'H5 同步 CLI 指令')}
              className="studio-focus micro-press glass-btn py-2 px-2.5 rounded-xl text-[11px] text-zinc-200 hover:text-white whitespace-nowrap"
            >
              复制 H5 同步指令
            </button>
          </div>
        </div>
      )}

      {/* ==================== 2. 人工发布核对清单 ==================== */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-200">日更发布核对清单</span>
            <span className="text-xs font-mono font-semibold text-[#F5A869] tabular-nums">{pct}%</span>
          </div>
          <button
            type="button"
            onClick={resetChecklist}
            className="studio-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
            <span>重置勾选</span>
          </button>
        </div>

        <div className="w-full h-2 bg-black/35 rounded-full overflow-hidden border border-white/[0.06] p-[1px]">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-[#12D16B] rounded-full transition-[width] duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
          {checklist.map((item) => (
            <label
              key={item.id}
              className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-2xl cursor-pointer transition-colors ${
                item.done
                  ? 'bg-emerald-500/[0.08] border border-emerald-400/25'
                  : 'glass-subcard hover:bg-white/[0.07]'
              }`}
            >
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => toggleChecklistItem(item.id)}
                className="mt-0.5 w-3.5 h-3.5 accent-emerald-400 shrink-0 cursor-pointer"
              />
              <span className={`flex-1 text-xs leading-relaxed ${item.done ? 'line-through text-zinc-500' : 'text-zinc-200'}`}>
                {item.text}
              </span>
              <button
                type="button"
                aria-label={`删除 ${item.text}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  deleteChecklistItem(item.id);
                }}
                className="studio-focus p-0.5 rounded-full text-zinc-500 hover:text-red-300 shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </label>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 pt-1">
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="添加自定义检查项"
            className="studio-focus glass-input flex-1 px-3.5 py-2 rounded-full text-xs text-white placeholder:text-zinc-500 transition-colors"
          />
          <button
            type="submit"
            className="studio-focus glass-btn px-4 py-2 rounded-full text-xs font-medium text-white transition-colors"
          >
            添加
          </button>
        </form>
      </div>

      {/* ==================== 3. 跨平台分发文案一键预览与复制 ==================== */}
      <div className="pt-4 hairline-t space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <Share2 className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
            <span>跨平台分发文案</span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopySnippet()}
            className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
          >
            {copiedKey === activeChannel ? (
              <Check className="w-3.5 h-3.5 pop-check" strokeWidth={2} />
            ) : (
              <Copy className="w-3.5 h-3.5" strokeWidth={1.8} />
            )}
            <span>{copiedKey === activeChannel ? '已复制' : '复制当前文案'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="分发渠道选择">
          {DIST_CHANNELS.map((ch) => {
            const active = ch.id === activeChannel;
            return (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveChannel(ch.id)}
                className={`studio-focus micro-press px-2.5 py-1 rounded-lg text-[11px] border transition-colors whitespace-nowrap ${
                  active
                    ? 'accent-chip-active font-medium'
                    : 'glass-subcard text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {ch.label}
              </button>
            );
          })}
        </div>

        {activeChannel === 'comment' ? (
          <div className="space-y-2">
            {commentPack.map((item) => {
              const badgeClass =
                item.emotion === 'warm'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : item.emotion === 'roast'
                    ? 'bg-[#F08A3C]/18 text-[#FAD0AA]'
                    : 'bg-sky-500/15 text-sky-300';
              const isCopied = copiedFloorId === item.id;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl bg-black/25 border border-white/[0.08] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="font-medium text-zinc-100">{item.floor}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] ${badgeClass}`}>{item.roleLabel}</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyText(item.text);
                        if (ok) {
                          setCopiedFloorId(item.id);
                          showToast(`已复制「${item.floor}」神评`);
                          window.setTimeout(
                            () => setCopiedFloorId((cur) => (cur === item.id ? null : cur)),
                            1600,
                          );
                        } else {
                          showToast('复制失败，请检查剪贴板权限', true);
                        }
                      }}
                      className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] text-zinc-200 hover:text-white"
                    >
                      {isCopied ? (
                        <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} />
                      ) : (
                        <Copy className="w-3 h-3" strokeWidth={1.75} />
                      )}
                      <span>{isCopied ? '已复制' : '复制单条'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed">{item.text}</p>
                </div>
              );
            })}
          </div>
        ) : activeChannel === 'sandbox' ? (
          <div className="space-y-2">
            {sandboxPairs.map((pair) => {
              const isCopied = copiedFloorId === pair.id;
              return (
                <div
                  key={pair.id}
                  className="p-3 rounded-2xl bg-black/25 border border-white/[0.08] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="font-medium text-zinc-100">{pair.personaLabel}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] ${pair.badgeClass}`}>{pair.intentTag}</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyText(pair.authorReply);
                        if (ok) {
                          setCopiedFloorId(pair.id);
                          showToast(`已复制应对「${pair.personaLabel}」的神回复`);
                          window.setTimeout(
                            () => setCopiedFloorId((cur) => (cur === pair.id ? null : cur)),
                            1600,
                          );
                        } else {
                          showToast('复制失败，请检查剪贴板权限', true);
                        }
                      }}
                      className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] text-zinc-200 hover:text-white"
                    >
                      {isCopied ? (
                        <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} />
                      ) : (
                        <Copy className="w-3 h-3" strokeWidth={1.75} />
                      )}
                      <span>{isCopied ? '已复制' : '复制神回复'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed bg-white/[0.03] px-2.5 py-1.5 rounded-lg">
                    <span className="text-zinc-500">预判读者留言：</span>“{pair.readerComment}”
                  </p>
                  <p className="text-xs text-zinc-100 leading-relaxed">
                    <span className="text-[#FAD0AA] font-medium">作者推荐回复：</span>
                    {pair.authorReply}
                  </p>
                </div>
              );
            })}
          </div>
        ) : activeChannel === 'storyboard' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-zinc-400">
              <span>45秒猫咪抓拍镜头 × 花字 × 情绪口播分镜（共 {storyboardShots.length} 镜）</span>
              <button
                type="button"
                onClick={() => {
                  const csv = buildStoryboardCsv(draft, activeCat);
                  triggerFileDownload(csv, '猫宠短视频分镜台本.csv', 'text/csv;charset=utf-8');
                  showToast('已下载「猫宠短视频分镜台本.csv」');
                }}
                className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] text-[#FAD0AA] hover:text-white"
              >
                <Download className="w-3 h-3" strokeWidth={1.75} />
                <span>导出分镜 CSV</span>
              </button>
            </div>
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {storyboardShots.map((shot) => (
                <div
                  key={shot.shotNo}
                  className="p-3 rounded-2xl bg-black/25 border border-white/[0.08] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-100">
                      镜 {shot.shotNo} · {shot.stageLabel}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#F08A3C]/18 text-[#FAD0AA] font-mono text-[10px]">
                      {shot.timeRange}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-200/90 leading-relaxed">{shot.catActionShot}</p>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    <span className="text-zinc-500">画面花字：</span>
                    {shot.screenOverlay}
                  </p>
                  <p className="text-[11px] text-zinc-200 leading-relaxed">
                    <span className="text-zinc-500">口播台词：</span>
                    {shot.voiceover}
                  </p>
                  <p className="text-[10px] text-zinc-500">BGM/音效：{shot.bgmCue}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <pre className="p-3.5 rounded-2xl bg-black/25 border border-white/[0.08] text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap break-words font-sans max-h-[210px] overflow-y-auto">
            {distText}
          </pre>
        )}
      </div>
    </div>
  );
}
