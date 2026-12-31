import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  Download,
  FileCode2,
  FileText,
  FolderArchive,
  ImageDown,
  Monitor,
  MoreHorizontal,
  PenLine,
  Plus,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { DouyinCardSimulator } from './DouyinCardSimulator';
import { WechatPublishModal } from './WechatPublishModal';
import { DEFAULT_ACCOUNT, THEME_KEYS, WECHAT_THEMES } from '../constants';
import { copyRichHtml, copyText } from '../lib/clipboard';
import { buildAiWorkshopPrompt } from '../lib/douyinCard';
import { exportDraftHtml, exportDraftMarkdown, exportDraftText, exportPublishBundleZip } from '../lib/exporter';
import { domToMarkdown } from '../lib/htmlToMarkdown';
import { computeReadingStats, exportDraftLongImage } from '../lib/longImageExporter';
import { buildCopyHtml, IMG_TOKEN_PREFIX, renderBodyHtml, renderFooterHtml, renderSummaryHtml } from '../lib/markdown';
import { getPlatformSpec } from '../lib/platforms';
import { formatDate, markdownToPlain } from '../lib/text';
import { useStudioStore } from '../store/useStudioStore';
import type { ThemeKey } from '../types';

type PreviewFrame = 'wide' | 'mobile';

const THEME_SWATCH: Record<ThemeKey, string> = {
  minimal: '#E4E4E7',
  warm: '#F28B3C',
  emerald: '#10B981',
  apricot: '#D99B66',
  radio: '#4E7294',
};

export function PreviewStage() {
  const platform = useStudioStore((s) => s.platform);
  const themeKey = useStudioStore((s) => s.theme);
  const accountName = useStudioStore((s) => s.accountName);
  const footerCta = useStudioStore((s) => s.footerCta);
  const profiles = useStudioStore((s) => s.profiles);
  const activeProfileId = useStudioStore((s) => s.activeProfileId);
  const directEdit = useStudioStore((s) => s.directEdit);
  const draft = useStudioStore((s) => s.draft);
  const douyinCard = useStudioStore((s) => s.douyinCard);

  const setTheme = useStudioStore((s) => s.setTheme);
  const setAccountName = useStudioStore((s) => s.setAccountName);
  const selectProfile = useStudioStore((s) => s.selectProfile);
  const addProfile = useStudioStore((s) => s.addProfile);
  const deleteProfile = useStudioStore((s) => s.deleteProfile);
  const toggleDirectEdit = useStudioStore((s) => s.toggleDirectEdit);
  const updateTitle = useStudioStore((s) => s.updateTitle);
  const updateArticle = useStudioStore((s) => s.updateArticle);
  const showToast = useStudioStore((s) => s.showToast);

  const [frame, setFrame] = useState<PreviewFrame>('wide');
  const [copied, setCopied] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileCta, setNewProfileCta] = useState('');
  const [newProfileTheme, setNewProfileTheme] = useState<ThemeKey>('warm');

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const spec = getPlatformSpec(platform);
  const theme = WECHAT_THEMES[themeKey] ?? WECHAT_THEMES.minimal;
  const activeTitle = draft.titles[draft.selectedTitleIdx] || '未命名猫宠推文';
  const displayAccount = accountName.trim() || DEFAULT_ACCOUNT;
  const dateStr = useMemo(() => formatDate(new Date(draft.createdAt || Date.now())), [draft.createdAt]);
  const readingStats = useMemo(() => computeReadingStats(draft.article), [draft.article]);

  const resolveImage = useCallback(
    (token: string) => {
      const idx = Number(token.replace(IMG_TOKEN_PREFIX, ''));
      return Number.isInteger(idx) ? draft.imagePrompts[idx]?.imageUrl : undefined;
    },
    [draft.imagePrompts],
  );

  const bodyHtml = useMemo(
    () => renderBodyHtml(draft.article, theme, { resolveImage }),
    [draft.article, theme, resolveImage],
  );
  const summaryHtml = useMemo(() => renderSummaryHtml(draft.summary, theme), [draft.summary, theme]);
  const footerHtml = useMemo(
    () => renderFooterHtml(displayAccount, theme, footerCta),
    [displayAccount, theme, footerCta],
  );

  useEffect(() => {
    if (!profileMenuOpen && !exportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
      if (exportMenuOpen && exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [profileMenuOpen, exportMenuOpen]);

  useEffect(() => {
    if (!directEdit && bodyRef.current) {
      bodyRef.current.innerHTML = bodyHtml;
    }
  }, [bodyHtml, directEdit, draft.id, themeKey]);

  useEffect(() => {
    if (directEdit && bodyRef.current) {
      bodyRef.current.innerHTML = bodyHtml;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directEdit, draft.id]);

  const syncBodyEditsToMarkdown = useCallback(() => {
    if (!bodyRef.current) return;
    const md = domToMarkdown(bodyRef.current);
    if (md !== draft.article) {
      updateArticle(md);
    }
  }, [draft.article, updateArticle]);

  const handleToggleDirectEdit = useCallback(() => {
    if (directEdit) {
      syncBodyEditsToMarkdown();
      if (titleRef.current) {
        const editedTitle = titleRef.current.textContent || '';
        if (editedTitle !== activeTitle) {
          updateTitle(draft.selectedTitleIdx, editedTitle);
        }
      }
      toggleDirectEdit(false);
    } else {
      toggleDirectEdit(true);
    }
  }, [activeTitle, directEdit, draft.selectedTitleIdx, syncBodyEditsToMarkdown, toggleDirectEdit, updateTitle]);

  const handleCopyWechatRich = useCallback(async () => {
    let articleToCopy = draft.article;
    if (directEdit && bodyRef.current) {
      articleToCopy = domToMarkdown(bodyRef.current);
      if (articleToCopy !== draft.article) updateArticle(articleToCopy);
    }

    let ok = false;
    if (platform === 'douyin_card') {
      ok = await copyText(buildAiWorkshopPrompt(douyinCard, displayAccount));
    } else if (spec.copyFormat === 'markdown') {
      ok = await copyText(`# ${activeTitle}\n\n${articleToCopy}`);
    } else if (spec.copyFormat === 'plain_social') {
      ok = await copyText(`${activeTitle}\n\n${markdownToPlain(articleToCopy)}`);
    } else {
      const richHtml = buildCopyHtml({
        summary: draft.summary,
        article: articleToCopy,
        account: displayAccount,
        footerCta,
        theme,
        resolveImage,
      });
      const plain = `${activeTitle}\n\n${draft.summary ? `导读：${draft.summary}\n\n` : ''}${markdownToPlain(articleToCopy)}`;
      ok = await copyRichHtml(richHtml, plain);
    }

    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
    showToast(
      ok ? (platform === 'douyin_card' ? '已复制抖音 AI 工坊标准创作指令' : `已复制【${spec.name}】发布内容`) : '复制失败',
      !ok,
    );
  }, [activeTitle, directEdit, displayAccount, douyinCard, draft.article, draft.summary, footerCta, platform, resolveImage, showToast, spec.copyFormat, spec.name, theme, updateArticle]);

  const handleAddProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    addProfile(newProfileName, newProfileTheme, newProfileCta);
    setNewProfileName('');
    setNewProfileCta('');
    setProfileMenuOpen(false);
  };

  const handleExportMd = () => {
    if (directEdit) syncBodyEditsToMarkdown();
    const filename = exportDraftMarkdown(useStudioStore.getState().draft, displayAccount);
    setExportMenuOpen(false);
    showToast(`已导出 ${filename}`);
  };

  const handleExportHtml = () => {
    if (directEdit) syncBodyEditsToMarkdown();
    const filename = exportDraftHtml({
      draft: useStudioStore.getState().draft,
      account: displayAccount,
      footerCta,
      theme,
      resolveImage,
    });
    setExportMenuOpen(false);
    showToast(`已导出 ${filename}`);
  };

  const handleExportText = () => {
    if (directEdit) syncBodyEditsToMarkdown();
    const filename = exportDraftText(useStudioStore.getState().draft, displayAccount);
    setExportMenuOpen(false);
    showToast(`已导出 ${filename}`);
  };

  const handleExportLongImage = () => {
    if (directEdit) syncBodyEditsToMarkdown();
    try {
      const filename = exportDraftLongImage({
        draft: useStudioStore.getState().draft,
        account: displayAccount,
        footerCta,
        theme,
      });
      setExportMenuOpen(false);
      showToast(`已生成并下载长图 ${filename}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '长图渲染失败', true);
    }
  };

  const handleExportBundleZip = () => {
    if (directEdit) syncBodyEditsToMarkdown();
    const st = useStudioStore.getState();
    const activeCat = st.activeCatId ? st.catProfiles.find((c) => c.id === st.activeCatId) || null : null;
    const { filename, fileCount } = exportPublishBundleZip({
      draft: st.draft,
      account: displayAccount,
      footerCta,
      theme,
      catProfile: activeCat,
      resolveImage,
    });
    setExportMenuOpen(false);
    showToast(`已打包下载 ${filename}（含 ${fileCount} 个文件）`);
  };

  useEffect(() => {
    const onCopyEvent = () => {
      void handleCopyWechatRich();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && directEdit) {
        handleToggleDirectEdit();
      }
    };
    window.addEventListener('studio:copy-rich', onCopyEvent);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('studio:copy-rich', onCopyEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [directEdit, handleCopyWechatRich, handleToggleDirectEdit]);

  const isPhone = frame === 'mobile';

  return (
    <section
      aria-label="右侧内容预览区"
      className="flex flex-1 min-w-0 w-full h-full min-h-0 flex-col items-center"
    >
      {/* 顶部悬浮磨玻璃检视工具栏 */}
      <div className="relative z-20 w-full mb-3.5 px-3 py-2.5 rounded-[22px] glass-panel flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          {/* 3 套排版主题色点 */}
          <div className="flex items-center gap-1 p-1 rounded-full glass-segmented">
            {THEME_KEYS.map((key) => {
              const active = key === themeKey;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (directEdit) syncBodyEditsToMarkdown();
                    setTheme(key);
                  }}
                  className={`studio-focus inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    active ? 'glass-thumb-active' : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: THEME_SWATCH[key] }}
                    aria-hidden="true"
                  />
                  <span>{WECHAT_THEMES[key].label}</span>
                </button>
              );
            })}
          </div>

          {/* 宽屏 / iPhone 视图切换 */}
          <div
            className="hidden sm:flex items-center gap-0.5 p-1 rounded-full glass-segmented"
            role="group"
            aria-label="预览视口切换"
          >
            <button
              type="button"
              onClick={() => setFrame('wide')}
              title="宽屏校样视图 (640px)"
              aria-label="宽屏校样视图"
              className={`studio-focus p-1.5 rounded-full transition-colors ${
                !isPhone ? 'glass-thumb-active' : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => setFrame('mobile')}
              title="微信手机阅读视图 (390px)"
              aria-label="微信手机阅读视图"
              className={`studio-focus p-1.5 rounded-full transition-colors ${
                isPhone ? 'glass-thumb-active' : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* 公众号人设切换器 */}
          <div className="relative" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-label="切换公众号人设"
              className="studio-focus glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-zinc-100 transition-colors max-w-[146px]"
            >
              <span className="truncate">{displayAccount}</span>
              <ChevronDown className="w-3 h-3 text-zinc-400 shrink-0" strokeWidth={1.75} />
            </button>

            {profileMenuOpen && (
              <div className="modal-enter glass-popover absolute left-0 mt-2.5 w-64 rounded-2xl p-3.5 z-40 space-y-3">
                <div className="space-y-1.5">
                  <span className="block px-1 text-[11px] font-medium text-zinc-400">当前公众号名称</span>
                  <input
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    aria-label="公众号名称"
                    className="studio-focus glass-input w-full px-3 py-1.5 rounded-xl text-xs text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block px-1 text-[11px] font-medium text-zinc-400">矩阵账号人设</span>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {profiles.map((p) => {
                      const active = p.id === activeProfileId;
                      return (
                        <div
                          key={p.id}
                          className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
                            active
                              ? 'bg-[#F5A869]/15 text-[#F8C291] border border-[#F5A869]/35'
                              : 'hover:bg-white/[0.06] text-zinc-200 border border-transparent'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              selectProfile(p.id);
                              setProfileMenuOpen(false);
                            }}
                            className="flex-1 text-left truncate"
                          >
                            {p.name}
                          </button>
                          <span className="text-[10px] text-zinc-400 shrink-0">{WECHAT_THEMES[p.theme]?.label}</span>
                          {profiles.length > 1 && (
                            <button
                              type="button"
                              aria-label={`删除人设 ${p.name}`}
                              onClick={() => deleteProfile(p.id)}
                              className="p-0.5 text-zinc-500 hover:text-red-300"
                            >
                              <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleAddProfile} className="pt-2.5 hairline-t space-y-2">
                  <span className="block px-1 text-[11px] font-medium text-zinc-400">新增人设</span>
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="新公众号名称"
                    className="studio-focus glass-input w-full px-3 py-1.5 rounded-xl text-xs text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="text"
                    value={newProfileCta}
                    onChange={(e) => setNewProfileCta(e.target.value)}
                    placeholder="文末关注引导语（可选）"
                    className="studio-focus glass-input w-full px-3 py-1.5 rounded-xl text-xs text-white placeholder:text-zinc-500"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={newProfileTheme}
                      onChange={(e) => setNewProfileTheme(e.target.value as ThemeKey)}
                      aria-label="默认排版主题"
                      className="studio-focus glass-input flex-1 px-2.5 py-1.5 rounded-xl text-xs text-zinc-100"
                    >
                      {THEME_KEYS.map((k) => (
                        <option key={k} value={k} className="bg-[#16171E]">
                          {WECHAT_THEMES[k].label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="studio-focus glass-cta-primary inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3 h-3" strokeWidth={2.2} />
                      <span>添加</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleDirectEdit}
            className={`studio-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              directEdit
                ? 'bg-[#F5A869]/18 border border-[#F5A869]/40 text-[#F8C291]'
                : 'glass-btn text-zinc-200'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{directEdit ? '完成编辑' : '直接编辑'}</span>
          </button>

          {/* 导出下拉 */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-label="导出稿件"
              className="studio-focus glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-zinc-200 transition-colors"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>导出</span>
            </button>

            {exportMenuOpen && (
              <div className="modal-enter glass-popover absolute right-0 mt-2.5 w-56 rounded-2xl p-1.5 z-40 space-y-1">
                <button
                  type="button"
                  onClick={handleExportBundleZip}
                  className="studio-focus w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#FAD0AA] font-medium hover:bg-white/[0.08] transition-colors text-left"
                >
                  <FolderArchive className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.8} />
                  <span>打包全套发布包 (.zip)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportLongImage}
                  className="studio-focus w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-zinc-100 hover:bg-white/[0.08] transition-colors text-left"
                >
                  <ImageDown className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
                  <span>导出长图海报 (.png)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportMd}
                  className="studio-focus w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-zinc-100 hover:bg-white/[0.08] transition-colors text-left"
                >
                  <FileText className="w-3.5 h-3.5 text-zinc-300" strokeWidth={1.75} />
                  <span>导出 Markdown (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportHtml}
                  className="studio-focus w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-zinc-100 hover:bg-white/[0.08] transition-colors text-left"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-zinc-300" strokeWidth={1.75} />
                  <span>导出网页 (.html)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportText}
                  className="studio-focus w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-zinc-100 hover:bg-white/[0.08] transition-colors text-left"
                >
                  <FileText className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                  <span>导出纯文本 (.txt)</span>
                </button>
              </div>
            )}
          </div>

          {spec.supportsWechatPush && (
            <button
              type="button"
              onClick={() => setPublishModalOpen(true)}
              className="studio-focus glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-zinc-200"
              title="推送至微信公众号草稿箱"
            >
              <Send className="w-3.5 h-3.5 text-zinc-300" strokeWidth={1.75} />
              <span>推草稿箱</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyWechatRich}
            className="studio-focus glass-cta-wechat inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-[transform,opacity] active:scale-[0.98]"
            title={`一键${spec.copyActionLabel} (Ctrl+Shift+C)`}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 pop-check" strokeWidth={2.2} />
            ) : (
              <Copy className="w-3.5 h-3.5" strokeWidth={1.9} />
            )}
            <span>{copied ? '已复制' : spec.copyActionLabel}</span>
          </button>
        </div>
      </div>

      {/* 抖音兴趣卡模式：真实可点击的「卡面 + 落地页」双屏互动模拟器；其余平台：白纸校样 */}
      {platform === 'douyin_card' ? (
        <div className="w-full flex-1 min-h-0 flex flex-col items-center">
          <DouyinCardSimulator
            card={douyinCard}
            accountName={displayAccount}
            coverImageUrl={draft.imagePrompts.find((p) => Boolean(p.imageUrl))?.imageUrl}
          />
        </div>
      ) : (
        <div
          className={`w-full flex-1 min-h-0 flex flex-col transition-[max-width,border-radius] duration-300 ease-out ${
            isPhone ? 'max-w-[408px] rounded-[44px] wechat-phone-bezel' : 'rounded-[26px] wechat-paper-bezel'
          }`}
        >
        <div
          className={`w-full flex-1 min-h-0 flex flex-col bg-white text-zinc-900 overflow-hidden ${
            isPhone ? 'rounded-[34px]' : 'rounded-[18px]'
          }`}
        >
          {/* 微信顶部栏（手机模式含灵动岛） */}
          {isPhone ? (
            <div className="bg-[#F3F3F5] border-b border-zinc-200/80 select-none">
              <div className="px-6 pt-3 pb-1.5 flex items-center justify-between text-[11px] font-mono font-semibold text-zinc-900">
                <span>09:41</span>
                <div className="w-24 h-5 rounded-full bg-[#090A0F] shadow-inner" aria-hidden="true" />
                <span className="text-[10px] tracking-tight text-zinc-700">5G · 100%</span>
              </div>
              <div className="px-3.5 pb-2.5 flex items-center justify-between text-zinc-800">
                <ChevronLeft className="w-4 h-4 text-zinc-700" strokeWidth={2} />
                <span className="text-[13px] font-semibold truncate max-w-[220px]">{displayAccount}</span>
                <MoreHorizontal className="w-4 h-4 text-zinc-700" strokeWidth={2} />
              </div>
            </div>
          ) : (
            <div className="px-6 py-3 bg-[#F7F7F9] border-b border-zinc-200/70 flex items-center justify-between gap-2 text-xs text-zinc-500">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-zinc-700 truncate">{displayAccount}</span>
                <span className="px-2 py-0.5 rounded-md bg-zinc-200/80 text-zinc-600 text-[11px] font-medium shrink-0">
                  {spec.name}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {readingStats.chars.toLocaleString()} 字 · 约 {readingStats.minutes} 分钟
                </span>
                {directEdit && (
                  <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-800 text-[11px] font-medium shrink-0">
                    编辑中（Esc 同步）
                  </span>
                )}
              </div>
            </div>
          )}

          {/* 正文阅读区 */}
          <div
            className={`${isPhone ? 'px-5 py-6' : 'px-7 py-8'} flex-1 min-h-0 overflow-y-auto`}
          >
            <article
              key={`${draft.id}-${themeKey}`}
              className="article-refresh"
              style={{
                fontFamily: "'Noto Sans SC',-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif",
                color: theme.text,
              }}
            >
              <h1
                ref={titleRef}
                contentEditable={directEdit}
                suppressContentEditableWarning
                onBlur={(e) => {
                  if (directEdit) updateTitle(draft.selectedTitleIdx, e.currentTarget.textContent || '');
                }}
                style={{
                  margin: '0 0 12px 0',
                  fontSize: isPhone ? 20 : 22,
                  fontWeight: 700,
                  lineHeight: 1.4,
                  color: '#111827',
                }}
              >
                {activeTitle}
              </h1>

              <div
                style={{
                  margin: '0 0 20px 0',
                  fontSize: 13,
                  color: '#8C8C8C',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    background: theme.tagBg,
                    color: theme.tagColor,
                    padding: '2px 7px',
                    borderRadius: 4,
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                >
                  原创
                </span>
                <span style={{ color: '#576B95', fontWeight: 500 }}>{displayAccount}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{dateStr}</span>
              </div>

              {spec.previewLayout !== 'article' &&
                draft.imagePrompts.some((p) => Boolean(p.imageUrl)) && (
                  <div className="mb-5 flex gap-2.5 overflow-x-auto pb-1">
                    {draft.imagePrompts
                      .filter((p) => Boolean(p.imageUrl))
                      .map((p, i) => (
                        <img
                          key={i}
                          src={p.imageUrl}
                          alt={p.label}
                          className={`rounded-xl border border-zinc-200 object-cover shrink-0 ${
                            spec.previewLayout === 'vertical_card' ? 'w-32 h-56' : 'w-40 h-52'
                          }`}
                        />
                      ))}
                  </div>
                )}

              {spec.supportsSummary && summaryHtml && (
                <div dangerouslySetInnerHTML={{ __html: summaryHtml }} />
              )}

              <div
                ref={bodyRef}
                contentEditable={directEdit}
                suppressContentEditableWarning
                onBlur={() => {
                  if (directEdit) syncBodyEditsToMarkdown();
                }}
              />

              <div dangerouslySetInnerHTML={{ __html: footerHtml }} />
            </article>
          </div>

          {/* 手机模式底部 Home 指示条 */}
          {isPhone && (
            <div className="py-2.5 bg-white flex justify-center select-none" aria-hidden="true">
              <div className="w-28 h-1 rounded-full bg-zinc-900/20" />
            </div>
          )}
        </div>
        </div>
      )}

      <WechatPublishModal open={publishModalOpen} onClose={() => setPublishModalOpen(false)} />
    </section>
  );
}
