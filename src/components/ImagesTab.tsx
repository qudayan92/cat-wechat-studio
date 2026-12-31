import { useRef, useState } from 'react';
import {
  Copy,
  Download,
  ImagePlus,
  Images,
  LayoutTemplate,
  Loader2,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Palette,
  Plus,
  PlusCircle,
  RotateCcw,
  SlidersHorizontal,
  SplitSquareHorizontal,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_IMAGE_MODEL, TONE_META, WECHAT_THEMES } from '../constants';
import { copyText, downloadImage } from '../lib/clipboard';
import {
  applyStickerOutlineDataUrl,
  composePhotoCardDataUrl,
  compressImageDataUrl,
  estimateDataUrlBytes,
  extractCarouselSlides,
  formatByteSize,
  OVERLAY_TEMPLATE_META,
  renderCarouselSlideDataUrl,
  renderEditorialCoverDataUrl,
  type OverlayTemplate,
} from '../lib/coverGenerator';
import {
  buildCoverAbVariants,
  type CoverAbVariant,
} from '../lib/coverAbTest';
import {
  extractEmotionStoryDeck,
  renderEmotionStoryCardDataUrl,
} from '../lib/emotionCardGenerator';
import {
  inferGeminiAspectRatio,
  isGeminiNanoBananaModel,
  type GeminiAspectRatio,
  type GeminiBackground,
  type GeminiImageSize,
  type GeminiThinkingLevel,
} from '../lib/geminiImage';
import {
  defaultPixelsForRatio,
  getPlatformSpec,
  matchClosestAspectRatio,
} from '../lib/platforms';
import { useStudioStore } from '../store/useStudioStore';

const RATIO_OPTIONS: GeminiAspectRatio[] = [
  '21:9',
  '16:9',
  '3:2',
  '4:3',
  '5:4',
  '1:1',
  '4:5',
  '3:4',
  '2:3',
  '9:16',
];

const VISUAL_STYLE_PRESETS: { id: string; label: string; suffix: string }[] = [
  { id: 'warm_film', label: '胶片暖橘风', suffix: 'warm Kodak Portra 400 film photography, soft amber sunlight, subtle film grain, cozy editorial aesthetic' },
  { id: 'jp_magazine', label: '日系杂志极简', suffix: 'minimalist Japanese lifestyle magazine photography, airy cream backdrop, clean natural soft light, Kinfolk style' },
  { id: 'watercolor', label: '手绘科普水彩', suffix: 'gentle editorial watercolor and gouache illustration, warm cream paper texture, clean charming cat linework' },
  { id: 'candid_home', label: '家居真实实拍', suffix: 'authentic candid home smartphone photography, natural window daylight, realistic fur texture, relatable pet life' },
];

export function ImagesTab() {
  const platform = useStudioStore((s) => s.platform);
  const draft = useStudioStore((s) => s.draft);
  const theme = useStudioStore((s) => s.theme);
  const accountName = useStudioStore((s) => s.accountName);
  const catProfiles = useStudioStore((s) => s.catProfiles);
  const activeCatId = useStudioStore((s) => s.activeCatId);
  const api = useStudioStore((s) => s.api);
  const geminiImageOpts = useStudioStore((s) => s.geminiImageOpts);
  const referenceImages = useStudioStore((s) => s.referenceImages);
  const imagePrompts = draft.imagePrompts;
  const imageLoading = useStudioStore((s) => s.imageLoading);
  const imageErrors = useStudioStore((s) => s.imageErrors);
  const isBatchGeneratingImages = useStudioStore((s) => s.isBatchGeneratingImages);

  const setGeminiImageOpts = useStudioStore((s) => s.setGeminiImageOpts);
  const addReferenceImage = useStudioStore((s) => s.addReferenceImage);
  const removeReferenceImage = useStudioStore((s) => s.removeReferenceImage);
  const clearReferenceImages = useStudioStore((s) => s.clearReferenceImages);
  const generateImageForPrompt = useStudioStore((s) => s.generateImageForPrompt);
  const upscaleImageForPrompt = useStudioStore((s) => s.upscaleImageForPrompt);
  const generateAllMissingImages = useStudioStore((s) => s.generateAllMissingImages);
  const switchImageModelAndRetry = useStudioStore((s) => s.switchImageModelAndRetry);
  const setLocalImageForPrompt = useStudioStore((s) => s.setLocalImageForPrompt);
  const applyImageOverlay = useStudioStore((s) => s.applyImageOverlay);
  const restoreOriginalImage = useStudioStore((s) => s.restoreOriginalImage);
  const updateImagePrompt = useStudioStore((s) => s.updateImagePrompt);
  const updateImageSizeSpec = useStudioStore((s) => s.updateImageSizeSpec);
  const resetImageSizeSpecs = useStudioStore((s) => s.resetImageSizeSpecs);
  const removeImageForPrompt = useStudioStore((s) => s.removeImageForPrompt);
  const insertImageToArticle = useStudioStore((s) => s.insertImageToArticle);
  const insertAllImagesToArticle = useStudioStore((s) => s.insertAllImagesToArticle);
  const setApiModalOpen = useStudioStore((s) => s.setApiModalOpen);
  const showToast = useStudioStore((s) => s.showToast);

  const fileInputsRef = useRef<Record<number, HTMLInputElement | null>>({});
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const [editingSizeIdx, setEditingSizeIdx] = useState<number | null>(null);
  const [overlayIdx, setOverlayIdx] = useState<number | null>(null);
  const [overlayTemplate, setOverlayTemplate] = useState<OverlayTemplate>('bottom_cinema');
  const [overlayTitle, setOverlayTitle] = useState('');
  const [overlayBadge, setOverlayBadge] = useState('');
  const [overlayOwnerCaption, setOverlayOwnerCaption] = useState('');
  const [composingOverlay, setComposingOverlay] = useState(false);
  const [abVariants, setAbVariants] = useState<CoverAbVariant[] | null>(null);
  const [activeVisualStyle, setActiveVisualStyle] = useState<string>('');

  const spec = getPlatformSpec(platform);
  const activeImageModel = api.imageModel.trim() || DEFAULT_IMAGE_MODEL;
  const isGeminiMode = isGeminiNanoBananaModel(activeImageModel);
  const hasAnyCustomSize = imagePrompts.some((p) => Boolean(p.isCustomSize));
  const readyImageCount = imagePrompts.filter((p) => Boolean(p.imageUrl)).length;
  const missingImageCount = imagePrompts.length - readyImageCount;

  const handleCopyPrompt = async (label: string, text: string, guide = false) => {
    const ok = await copyText(text);
    showToast(
      ok ? (guide ? '已复制提示词，可直接粘贴至对话生成图片' : `已复制「${label}」提示词`) : '复制失败',
      !ok,
    );
  };

  const handleDownload = async (idx: number, url: string, width?: number, height?: number) => {
    const dimTag = width && height ? `-${width}x${height}` : '';
    const filename = `cat-${platform}-${idx === 0 ? 'cover' : `img-${idx + 1}`}${dimTag}.png`;
    const result = await downloadImage(url, filename);
    showToast(result === 'downloaded' ? `已开始下载 ${filename}` : '已在新标签页打开图片，可右键另存为');
  };

  const handleDownloadAll = async () => {
    const ready = imagePrompts
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => Boolean(item.imageUrl));
    if (ready.length === 0) return;
    for (const { item, idx } of ready) {
      const slot = spec.imageSlots[idx] || spec.imageSlots[0];
      const w = item.width || slot?.width;
      const h = item.height || slot?.height;
      await downloadImage(item.imageUrl!, `cat-${platform}-${idx === 0 ? 'cover' : `img-${idx + 1}`}-${w}x${h}.png`);
    }
    showToast(`已开始批量下载 ${ready.length} 张配图`);
  };

  const handleFileChange = (idx: number, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('请选择图片文件（PNG / JPG / WebP）', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLocalImageForPrompt(idx, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRefFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('请选择图片文件（PNG / JPG / WebP）', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        addReferenceImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleOpenOverlayEditor = (idx: number) => {
    if (overlayIdx === idx) {
      setOverlayIdx(null);
      return;
    }
    const activeTitle = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic;
    setOverlayTitle(activeTitle);
    setOverlayBadge(`${spec.shortName} · ${TONE_META[draft.tone]?.label ?? '养猫'}`);
    setOverlayOwnerCaption('铲屎官画外音：表面一脸无辜，背地里心眼比谁都多');
    setOverlayIdx(idx);
  };

  const handleSelectOverlayTemplate = (tpl: OverlayTemplate) => {
    setOverlayTemplate(tpl);
    if (tpl === 'cat_os_bubble') {
      const deck = extractEmotionStoryDeck({
        title: draft.titles[draft.selectedTitleIdx] || draft.topic,
        summary: draft.summary,
        article: draft.article,
        catProfile: activeCat,
        count: 2,
      });
      const osCard = deck[1];
      if (osCard?.catBubble) setOverlayTitle(osCard.catBubble);
      if (osCard?.humanBubble) setOverlayOwnerCaption(`铲屎官吐槽：${osCard.humanBubble}`);
      setOverlayBadge(activeCat ? `${activeCat.name}的内心 OS` : '小猫真实内心 OS');
    }
  };

  const handleApplyOverlay = async (idx: number, sourceUrl: string, width: number, height: number) => {
    if (!overlayTitle.trim()) {
      showToast('请输入要叠加的标题或内心OS文字', true);
      return;
    }
    setComposingOverlay(true);
    try {
      const themeAccent = WECHAT_THEMES[theme]?.accent || '#F08A3C';
      const composed = await composePhotoCardDataUrl({
        sourceUrl,
        title: overlayTitle.trim(),
        badge: overlayBadge.trim(),
        ownerCaption: overlayOwnerCaption.trim(),
        footer: accountName.trim() || undefined,
        template: overlayTemplate,
        accentColor: themeAccent === '#18181B' ? '#F08A3C' : themeAccent,
        targetWidth: width,
        targetHeight: height,
      });
      applyImageOverlay(idx, composed);
      setOverlayIdx(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '叠字成图失败', true);
    } finally {
      setComposingOverlay(false);
    }
  };

  const handleToggleCoverAb = (ratio: GeminiAspectRatio, width: number, height: number) => {
    if (abVariants) {
      setAbVariants(null);
      return;
    }
    try {
      const variants = buildCoverAbVariants({
        draft,
        accountName,
        theme,
        aspectRatio: ratio,
        width,
        height,
        platformName: spec.shortName,
        catProfile: activeCat,
      });
      setAbVariants(variants);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'A/B 封面对比生成失败', true);
    }
  };

  const handleGenerateLocalCover = (idx: number, ratio: GeminiAspectRatio, width: number, height: number) => {
    try {
      const activeTitle = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic;
      const dataUrl = renderEditorialCoverDataUrl({
        title: activeTitle,
        accountName,
        tone: draft.tone,
        theme,
        subtitle: draft.summary,
        aspectRatio: ratio,
        width,
        height,
        platformName: spec.name,
      });
      setLocalImageForPrompt(idx, dataUrl, `已生成 ${spec.name} ${width}×${height} (${ratio}) 封面/兴趣卡`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '封面图生成失败', true);
    }
  };

  const handleGenerateOfflineCarousel = () => {
    if (imagePrompts.length === 0) return;
    try {
      const activeTitle = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic;
      const slides = extractCarouselSlides({
        title: activeTitle,
        summary: draft.summary,
        article: draft.article,
        count: imagePrompts.length,
      });
      slides.forEach((slide, idx) => {
        const slot = spec.imageSlots[idx] || spec.imageSlots[0];
        const ratio = imagePrompts[idx]?.aspectRatio || slot?.aspectRatio || '3:4';
        const w = imagePrompts[idx]?.width || slot?.width || 900;
        const h = imagePrompts[idx]?.height || slot?.height || 1200;
        const dataUrl = renderCarouselSlideDataUrl(slide, {
          accountName,
          theme,
          aspectRatio: ratio,
          width: w,
          height: h,
          platformName: spec.shortName,
        });
        setLocalImageForPrompt(idx, dataUrl);
      });
      showToast(`已离线生成全套 ${slides.length} 张「${spec.shortName}」轮播干货卡（0 积分消耗）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '离线轮播卡生成失败', true);
    }
  };

  const activeCat = activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null;

  const handleGenerateEmotionStoryDeck = () => {
    if (imagePrompts.length === 0) return;
    try {
      const activeTitle = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic;
      const cards = extractEmotionStoryDeck({
        title: activeTitle,
        summary: draft.summary,
        article: draft.article,
        catProfile: activeCat,
        count: imagePrompts.length,
      });
      cards.forEach((card, idx) => {
        const slot = spec.imageSlots[idx] || spec.imageSlots[0];
        const ratio = imagePrompts[idx]?.aspectRatio || slot?.aspectRatio || '3:4';
        const w = imagePrompts[idx]?.width || slot?.width || 900;
        const h = imagePrompts[idx]?.height || slot?.height || 1200;
        const dataUrl = renderEmotionStoryCardDataUrl(card, {
          accountName,
          theme,
          aspectRatio: ratio,
          width: w,
          height: h,
          platformName: spec.shortName,
        });
        setLocalImageForPrompt(idx, dataUrl);
      });
      showToast(`已离线生成全套 ${cards.length} 张「人猫内心OS与治愈金句套卡」（0 积分消耗）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '情绪故事套卡生成失败', true);
    }
  };

  const handleGenerateSingleEmotionCard = (
    idx: number,
    ratio: GeminiAspectRatio,
    width: number,
    height: number,
  ) => {
    try {
      const activeTitle = draft.titles[draft.selectedTitleIdx] || draft.titles[0] || draft.topic;
      const cards = extractEmotionStoryDeck({
        title: activeTitle,
        summary: draft.summary,
        article: draft.article,
        catProfile: activeCat,
        count: Math.max(3, imagePrompts.length),
      });
      const targetCard = cards[idx] || cards[1] || cards[0];
      const dataUrl = renderEmotionStoryCardDataUrl(targetCard, {
        accountName,
        theme,
        aspectRatio: ratio,
        width,
        height,
        platformName: spec.shortName,
      });
      const kindLabel =
        targetCard.kind === 'dialogue_os'
          ? '人猫双气泡内心OS卡'
          : targetCard.kind === 'healing_quote'
            ? '猫宠治愈金句签'
            : '情绪反差封面卡';
      setLocalImageForPrompt(idx, dataUrl, `已离线生成 ${width}×${height}「${kindLabel}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '人猫金句卡生成失败', true);
    }
  };

  const handleApplyStickerOutline = async (idx: number, sourceUrl: string) => {
    try {
      const outlined = await applyStickerOutlineDataUrl(sourceUrl, {
        borderPx: 14,
        label: spec.id.includes('sticker') ? accountName.trim() : undefined,
      });
      applyImageOverlay(idx, outlined);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '贴纸描边处理失败', true);
    }
  };

  const handleCompressImage = async (idx: number, sourceUrl: string) => {
    try {
      const beforeBytes = estimateDataUrlBytes(sourceUrl);
      const compressed = await compressImageDataUrl(sourceUrl, { maxEdge: 1440, quality: 0.85 });
      const afterBytes = estimateDataUrlBytes(compressed);
      applyImageOverlay(idx, compressed);
      showToast(`配图已瘦身：${formatByteSize(beforeBytes)} → ${formatByteSize(afterBytes)}（可还原原图）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '图片压缩失败', true);
    }
  };

  const handleApplyVisualStyle = (presetId: string) => {
    const preset = VISUAL_STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActiveVisualStyle(preset.id);
    imagePrompts.forEach((p, idx) => {
      let cleaned = p.text;
      for (const item of VISUAL_STYLE_PRESETS) {
        cleaned = cleaned.replace(`, ${item.suffix}`, '').replace(item.suffix, '');
      }
      cleaned = cleaned.trim().replace(/,\s*$/, '');
      updateImagePrompt(idx, `${cleaned}, ${preset.suffix}`);
    });
    showToast(`已将全篇 ${imagePrompts.length} 组提示词统一锁定为「${preset.label}」`);
  };

  return (
    <div className="p-5 space-y-3.5">
      {/* 引擎参数条 */}
      {isGeminiMode && (
        <div className="p-3 rounded-2xl glass-subcard flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-white/[0.08] text-zinc-200 text-[11px] font-medium">
              {spec.name}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#F08A3C]/15 text-[#FAD0AA] font-mono text-[11px]">
              gemini-nano-banana-3
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="分辨率档位"
              value={geminiImageOpts.imageSize}
              onChange={(e) => setGeminiImageOpts({ imageSize: e.target.value as GeminiImageSize })}
              className="studio-focus glass-input px-2.5 py-1 rounded-lg text-[11px] font-mono text-zinc-200"
            >
              <option value="1K" className="bg-[#16171E]">1K</option>
              <option value="2K" className="bg-[#16171E]">2K</option>
              <option value="4K" className="bg-[#16171E]">4K</option>
            </select>
            <select
              aria-label="背景透明度"
              value={geminiImageOpts.background}
              onChange={(e) => setGeminiImageOpts({ background: e.target.value as GeminiBackground })}
              className="studio-focus glass-input px-2.5 py-1 rounded-lg text-[11px] text-zinc-200"
            >
              <option value="AUTO" className="bg-[#16171E]">自动背景</option>
              <option value="OPAQUE" className="bg-[#16171E]">不透明背景</option>
              <option value="TRANSPARENT" className="bg-[#16171E]">透明 PNG</option>
            </select>
            <select
              aria-label="视觉思考深度"
              value={geminiImageOpts.thinkingLevel}
              onChange={(e) => setGeminiImageOpts({ thinkingLevel: e.target.value as GeminiThinkingLevel })}
              className="studio-focus glass-input px-2.5 py-1 rounded-lg text-[11px] text-zinc-200"
            >
              <option value="MINIMAL" className="bg-[#16171E]">轻量思考</option>
              <option value="MEDIUM" className="bg-[#16171E]">标准思考</option>
              <option value="HIGH" className="bg-[#16171E]">深度思考</option>
            </select>
          </div>
        </div>
      )}

      {/* 主角猫咪参考图垫图栏（仅 Gemini Nano Banana 3 支持多图参考保持角色一致） */}
      {isGeminiMode && (
        <div className="p-3 rounded-2xl bg-white/[0.025] border border-white/[0.07] space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 font-medium">主角猫咪参考图（垫图一致）</span>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">{referenceImages.length}/4</span>
            </div>
            <div className="flex items-center gap-1.5">
              {referenceImages.length > 0 && (
                <button
                  type="button"
                  onClick={clearReferenceImages}
                  className="studio-focus px-2 py-0.5 rounded-lg text-[11px] text-zinc-400 hover:text-red-300 transition-colors"
                >
                  清空
                </button>
              )}
              <button
                type="button"
                disabled={referenceImages.length >= 4}
                onClick={() => refInputRef.current?.click()}
                className="studio-focus micro-press whitespace-nowrap glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-zinc-200 hover:text-white disabled:opacity-40"
              >
                <Plus className="w-3 h-3 text-[#F08A3C]" strokeWidth={1.8} />
                <span>上传猫咪参考图</span>
              </button>
            </div>
          </div>

          <input
            ref={refInputRef}
            type="file"
            accept="image/*"
            aria-label="上传主角猫咪参考图"
            className="hidden"
            onChange={(e) => {
              handleRefFileChange(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {referenceImages.length === 0 ? (
            <p className="text-[11px] text-zinc-500">
              上传自家猫咪实拍图（最多 4 张），AI 生图时自动参考外貌特征保持连载角色一致。
            </p>
          ) : (
            <div className="flex items-center gap-2 pt-0.5 overflow-x-auto">
              {referenceImages.map((src, i) => (
                <div key={i} className="relative w-14 h-14 rounded-xl overflow-hidden border border-white/15 shrink-0 group">
                  <img src={src} alt={`参考图 ${i + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    aria-label={`移除参考图 ${i + 1}`}
                    onClick={() => removeReferenceImage(i)}
                    className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/70 text-zinc-200 hover:text-red-300"
                  >
                    <X className="w-3 h-3" strokeWidth={2} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 平台默认推荐配图尺寸规格一览 + 批量出图/插图操作 */}
      <div className="p-3 rounded-2xl bg-white/[0.025] border border-white/[0.07] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-zinc-300 font-medium">{spec.name} · 默认推荐配图规格</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {hasAnyCustomSize && (
              <button
                type="button"
                onClick={() => resetImageSizeSpecs()}
                className="studio-focus whitespace-nowrap inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[#FAD0AA] hover:bg-white/[0.06] transition-colors"
              >
                <RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span>全部恢复推荐</span>
              </button>
            )}
            {readyImageCount > 0 && (
              <button
                type="button"
                onClick={insertAllImagesToArticle}
                className="studio-focus micro-press whitespace-nowrap glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-emerald-300 hover:text-emerald-200"
              >
                <PlusCircle className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span>全部插入正文</span>
              </button>
            )}
            {readyImageCount >= 2 && (
              <button
                type="button"
                onClick={() => void handleDownloadAll()}
                className="studio-focus micro-press whitespace-nowrap glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-zinc-200 hover:text-white"
              >
                <Download className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span>下载全部</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleGenerateEmotionStoryDeck}
              title="0 积分消耗，离线生成封面反差钩子 + 人猫内心OS双气泡 + 治愈金句互动尾卡"
              className="studio-focus micro-press whitespace-nowrap glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-emerald-200 hover:text-white"
            >
              <MessageSquareQuote className="w-3 h-3 shrink-0 text-emerald-400" strokeWidth={1.75} />
              <span>情绪故事套卡 ({imagePrompts.length})</span>
            </button>
            <button
              type="button"
              onClick={handleGenerateOfflineCarousel}
              title="0 积分消耗，离线批量生成整套轮播干货卡"
              className="studio-focus micro-press whitespace-nowrap glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-[#FAD0AA] hover:text-white"
            >
              <LayoutTemplate className="w-3 h-3 shrink-0 text-[#F08A3C]" strokeWidth={1.75} />
              <span>离线轮播卡 ({imagePrompts.length})</span>
            </button>
            {missingImageCount > 0 && (
              <button
                type="button"
                disabled={isBatchGeneratingImages}
                onClick={() => void generateAllMissingImages()}
                className="studio-focus micro-press whitespace-nowrap glass-cta-primary inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium disabled:opacity-50"
              >
                {isBatchGeneratingImages ? (
                  <Loader2 className="w-3 h-3 shrink-0 animate-spin" strokeWidth={1.8} />
                ) : (
                  <Images className="w-3 h-3 shrink-0" strokeWidth={1.8} />
                )}
                <span>{isBatchGeneratingImages ? '批量生成中…' : `一键生成全部 (${missingImageCount})`}</span>
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {spec.imageSlots.map((slot, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] text-[11px] text-zinc-300"
            >
              <span className="text-zinc-400">图{i + 1}</span>
              <span className="font-mono text-zinc-100 tabular-nums">
                {slot.width}×{slot.height}
              </span>
              <span className="font-mono text-zinc-500">({slot.aspectRatio})</span>
            </span>
          ))}
        </div>

        {/* 统一视觉画风预设（一键锁定全篇画风与色调一致） */}
        <div className="pt-2 hairline-t flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 mr-1">
            <Palette className="w-3 h-3 text-[#F08A3C]" strokeWidth={1.75} />
            <span>统一画风：</span>
          </span>
          {VISUAL_STYLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyVisualStyle(preset.id)}
              className={`studio-focus micro-press px-2.5 py-0.5 rounded-lg text-[11px] border transition-colors whitespace-nowrap ${
                activeVisualStyle === preset.id
                  ? 'accent-chip-active font-medium'
                  : 'glass-subcard text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {imagePrompts.length === 0 && (
        <p className="text-xs text-zinc-500 py-8 text-center">暂无配图提示词</p>
      )}

      <div className="space-y-3">
        {imagePrompts.map((item, idx) => {
          const loading = !!imageLoading[idx];
          const err = imageErrors[idx];
          const slot = spec.imageSlots[idx] || spec.imageSlots[0];
          const ratio: GeminiAspectRatio =
            item.aspectRatio || slot?.aspectRatio || inferGeminiAspectRatio(item.label, idx);
          const fallbackPx = slot && slot.aspectRatio === ratio ? { width: slot.width, height: slot.height } : defaultPixelsForRatio(ratio);
          const curWidth = item.width || fallbackPx.width;
          const curHeight = item.height || fallbackPx.height;
          const isCustom = Boolean(item.isCustomSize);
          const isEditingSize = editingSizeIdx === idx;
          const canOfflineCard = idx === 0 || spec.category === 'card';

          return (
            <div key={idx} className="p-4 rounded-2xl glass-subcard space-y-3">
              {/* 卡片头部：标签 + 推荐/自定义尺寸规格 + 手动调整开关 */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium text-zinc-100 truncate">{item.label}</span>
                  {slot?.recommendedBackground === 'TRANSPARENT' && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">
                      透明贴纸
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-mono tabular-nums border ${
                      isCustom
                        ? 'bg-[#F08A3C]/12 border-[#F08A3C]/30 text-[#FAD0AA]'
                        : 'bg-white/[0.05] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    <span className="font-sans text-[10px] opacity-80">{isCustom ? '自定义' : '推荐'}</span>
                    <span>
                      {curWidth}×{curHeight}
                    </span>
                    <span className="opacity-70">({ratio})</span>
                  </span>

                  <button
                    type="button"
                    aria-expanded={isEditingSize}
                    onClick={() => setEditingSizeIdx(isEditingSize ? null : idx)}
                    className={`studio-focus micro-press inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] border transition-colors ${
                      isEditingSize
                        ? 'accent-chip-active'
                        : 'glass-btn text-zinc-300 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" strokeWidth={1.75} />
                    <span>调整尺寸</span>
                  </button>
                </div>
              </div>

              {/* 手动尺寸规格调整面板 */}
              {isEditingSize && (
                <div className="p-3 rounded-xl bg-black/25 border border-white/[0.08] space-y-2.5 text-xs panel-enter">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-400">{spec.name} 常用规格快捷选择</span>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => resetImageSizeSpecs(idx)}
                        className="studio-focus inline-flex items-center gap-1 text-[11px] text-[#FAD0AA] hover:text-white"
                      >
                        <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                        <span>恢复推荐 ({slot.width}×{slot.height})</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {spec.imageSizePresets.map((preset) => {
                      const active = curWidth === preset.width && curHeight === preset.height && ratio === preset.aspectRatio;
                      const isSlotDefault =
                        preset.width === slot.width && preset.height === slot.height && preset.aspectRatio === slot.aspectRatio;
                      return (
                        <button
                          key={`${preset.label}-${preset.width}x${preset.height}`}
                          type="button"
                          onClick={() =>
                            updateImageSizeSpec(idx, {
                              aspectRatio: preset.aspectRatio,
                              width: preset.width,
                              height: preset.height,
                              isCustomSize: !isSlotDefault,
                            })
                          }
                          className={`studio-focus micro-press px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                            active
                              ? 'accent-chip-active'
                              : 'glass-subcard text-zinc-300 hover:text-white hover:bg-white/[0.08]'
                          }`}
                        >
                          <span>{preset.label}</span>
                          <span className="ml-1 font-mono text-[10px] opacity-80">
                            {preset.width}×{preset.height}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1.5 hairline-t">
                    <div>
                      <label htmlFor={`ratio-select-${idx}`} className="block text-[10px] text-zinc-400 mb-1">
                        画幅比例
                      </label>
                      <select
                        id={`ratio-select-${idx}`}
                        aria-label={`${item.label}画幅比例`}
                        value={ratio}
                        onChange={(e) => {
                          const nextRatio = e.target.value as GeminiAspectRatio;
                          const px = defaultPixelsForRatio(nextRatio);
                          updateImageSizeSpec(idx, {
                            aspectRatio: nextRatio,
                            width: px.width,
                            height: px.height,
                            isCustomSize: true,
                          });
                        }}
                        className="studio-focus glass-input w-full px-2 py-1.5 rounded-lg text-[11px] font-mono text-zinc-100"
                      >
                        {RATIO_OPTIONS.map((r) => (
                          <option key={r} value={r} className="bg-[#16171E]">
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor={`width-input-${idx}`} className="block text-[10px] text-zinc-400 mb-1">
                        宽度 (px)
                      </label>
                      <input
                        id={`width-input-${idx}`}
                        type="number"
                        min={240}
                        max={4096}
                        step={10}
                        value={curWidth}
                        onChange={(e) => {
                          const w = Number(e.target.value);
                          if (!Number.isFinite(w) || w <= 0) return;
                          updateImageSizeSpec(idx, {
                            aspectRatio: matchClosestAspectRatio(w, curHeight),
                            width: w,
                            height: curHeight,
                            isCustomSize: true,
                          });
                        }}
                        className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-white tabular-nums"
                      />
                    </div>

                    <div>
                      <label htmlFor={`height-input-${idx}`} className="block text-[10px] text-zinc-400 mb-1">
                        高度 (px)
                      </label>
                      <input
                        id={`height-input-${idx}`}
                        type="number"
                        min={240}
                        max={4096}
                        step={10}
                        value={curHeight}
                        onChange={(e) => {
                          const h = Number(e.target.value);
                          if (!Number.isFinite(h) || h <= 0) return;
                          updateImageSizeSpec(idx, {
                            aspectRatio: matchClosestAspectRatio(curWidth, h),
                            width: curWidth,
                            height: h,
                            isCustomSize: true,
                          });
                        }}
                        className="studio-focus glass-input w-full px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-white tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              )}

              <textarea
                aria-label={`${item.label}提示词`}
                rows={2}
                value={item.text}
                onChange={(e) => updateImagePrompt(idx, e.target.value)}
                className="studio-focus glass-input w-full px-3 py-2 rounded-xl text-xs text-zinc-300 leading-relaxed resize-none transition-colors"
              />

              <input
                ref={(el) => {
                  fileInputsRef.current[idx] = el;
                }}
                type="file"
                accept="image/*"
                aria-label={`上传${item.label}`}
                className="hidden"
                onChange={(e) => {
                  handleFileChange(idx, e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              {loading && (
                <div className="w-full h-24 rounded-xl glass-input flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-[#F08A3C] border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs text-zinc-300">正在生成图片</span>
                </div>
              )}

              {!loading && item.imageUrl && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <img
                      src={item.imageUrl}
                      alt={item.label}
                      className="w-full h-40 object-cover rounded-xl border border-white/15 bg-black/30"
                    />
                    {item.imageUrl.startsWith('data:') && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm border border-white/15 font-mono text-[10px] text-zinc-200 tabular-nums">
                        {formatByteSize(estimateDataUrlBytes(item.imageUrl))}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => insertImageToArticle(idx)}
                      className="studio-focus glass-cta-wechat flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
                    >
                      <PlusCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>插入正文</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenOverlayEditor(idx)}
                      title="给当前图片叠加杂志大字标题与角标"
                      className={`studio-focus micro-press inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border ${
                        overlayIdx === idx
                          ? 'accent-chip-active'
                          : 'glass-btn text-zinc-200 hover:text-white border-transparent'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5 shrink-0 text-[#F08A3C]" strokeWidth={1.75} />
                      <span>叠字成图</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleApplyStickerOutline(idx, item.originalImageUrl || item.imageUrl!)}
                      title="一键加贴纸白边描边与柔光阴影（支持还原原图）"
                      className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-zinc-200 hover:text-white text-xs font-medium whitespace-nowrap"
                    >
                      <Sticker className="w-3.5 h-3.5 shrink-0 text-emerald-300" strokeWidth={1.75} />
                      <span>贴纸描边</span>
                    </button>
                    {item.imageUrl.startsWith('data:') && estimateDataUrlBytes(item.imageUrl) > 120 * 1024 && (
                      <button
                        type="button"
                        onClick={() => void handleCompressImage(idx, item.imageUrl!)}
                        title="智能压缩图片体积以适配公众号/小红书上传限制（支持还原原图）"
                        className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-sky-300 hover:text-white text-xs font-medium whitespace-nowrap"
                      >
                        <Minimize2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span>瘦身压缩</span>
                      </button>
                    )}
                    {item.originalImageUrl && (
                      <button
                        type="button"
                        onClick={() => restoreOriginalImage(idx)}
                        title="还原无字底图"
                        className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-zinc-300 hover:text-white text-xs whitespace-nowrap"
                      >
                        <Undo2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span>还原原图</span>
                      </button>
                    )}
                    {isGeminiMode && item.imageUrl.startsWith('data:') && (
                      <button
                        type="button"
                        onClick={() => void upscaleImageForPrompt(idx, '2K')}
                        title="使用 Nano Banana 3 无损超分至 2K 高清"
                        className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[#FAD0AA] hover:text-white text-xs font-medium whitespace-nowrap"
                      >
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span>2K 超分</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownload(idx, item.imageUrl!, curWidth, curHeight)}
                      className="studio-focus glass-btn inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-zinc-200 text-xs font-medium whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>下载</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`移除${item.label}`}
                      onClick={() => removeImageForPrompt(idx)}
                      className="studio-focus glass-btn inline-flex items-center justify-center p-1.5 rounded-lg text-zinc-400 hover:text-red-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>

                  {overlayIdx === idx && (
                    <div className="p-3 rounded-xl bg-black/25 border border-white/[0.08] space-y-2.5 text-xs panel-enter">
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(OVERLAY_TEMPLATE_META) as OverlayTemplate[]).map((tpl) => (
                          <button
                            key={tpl}
                            type="button"
                            onClick={() => handleSelectOverlayTemplate(tpl)}
                            className={`studio-focus micro-press px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                              overlayTemplate === tpl
                                ? 'accent-chip-active'
                                : 'glass-subcard text-zinc-300 hover:text-white'
                            }`}
                          >
                            {OVERLAY_TEMPLATE_META[tpl].label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        aria-label="叠字大标题"
                        value={overlayTitle}
                        onChange={(e) => setOverlayTitle(e.target.value)}
                        placeholder={
                          overlayTemplate === 'cat_os_bubble'
                            ? '输入头顶小猫内心 OS 台词…'
                            : '输入封面/卡片大字标题…'
                        }
                        className="studio-focus glass-input w-full px-3 py-1.5 rounded-lg text-xs text-white placeholder:text-zinc-500"
                      />

                      {overlayTemplate === 'cat_os_bubble' && (
                        <input
                          type="text"
                          aria-label="底部铲屎官画外音字幕"
                          value={overlayOwnerCaption}
                          onChange={(e) => setOverlayOwnerCaption(e.target.value)}
                          placeholder="底部铲屎官吐槽字幕（如：表面无辜，背地里心眼贼多）…"
                          className="studio-focus glass-input w-full px-3 py-1.5 rounded-lg text-xs text-amber-100 placeholder:text-zinc-500"
                        />
                      )}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          aria-label="角标标签"
                          value={overlayBadge}
                          onChange={(e) => setOverlayBadge(e.target.value)}
                          placeholder="角标文字（可选）"
                          className="studio-focus glass-input flex-1 px-3 py-1.5 rounded-lg text-xs text-zinc-200 placeholder:text-zinc-500"
                        />
                        <button
                          type="button"
                          disabled={composingOverlay}
                          onClick={() =>
                            void handleApplyOverlay(idx, item.originalImageUrl || item.imageUrl!, curWidth, curHeight)
                          }
                          className="studio-focus micro-press glass-cta-primary px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap disabled:opacity-50"
                        >
                          {composingOverlay ? '合成中…' : '应用叠字成图'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!loading && !item.imageUrl && err?.type === 'NO_KEY' && (
                <div className="p-3 rounded-xl bg-[#F08A3C]/12 border border-[#F08A3C]/25 text-xs text-orange-100 space-y-2">
                  <p className="leading-relaxed">尚未配置 API Key，可直接生成本地封面图、上传本地图或填写密钥：</p>
                  <div className="flex flex-wrap gap-2">
                    {canOfflineCard && (
                      <button
                        type="button"
                        onClick={() => handleGenerateLocalCover(idx, ratio, curWidth, curHeight)}
                        className="studio-focus px-3 py-1 rounded-lg bg-[#F08A3C] text-[#14100C] font-medium hover:bg-[#F79A52] transition-colors"
                      >
                        {spec.category === 'card' ? '生成兴趣卡' : '生成封面图'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setApiModalOpen(true)}
                      className="studio-focus px-3 py-1 rounded-lg glass-btn text-orange-100"
                    >
                      去填写 API Key
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(item.label, item.text, true)}
                      className="studio-focus px-3 py-1 rounded-lg glass-btn text-orange-100"
                    >
                      复制提示词
                    </button>
                  </div>
                </div>
              )}

              {!loading && !item.imageUrl && err?.type === 'NO_IMAGE_MODEL' && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-100 space-y-2">
                  <p className="leading-relaxed">{err.message}</p>
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(item.label, item.text, true)}
                    className="studio-focus px-3 py-1 rounded-lg glass-btn text-amber-100"
                  >
                    复制提示词
                  </button>
                </div>
              )}

              {!loading && !item.imageUrl && err?.type === 'MODEL_MISMATCH' && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-400/25 text-xs text-red-100 space-y-2">
                  <p className="leading-relaxed">{err.message}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {err.candidates.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => switchImageModelAndRetry(idx, m)}
                        className="studio-focus px-2.5 py-0.5 rounded-lg glass-btn hover:bg-white hover:text-zinc-950 text-red-100 font-mono text-[11px]"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!loading && !item.imageUrl && err?.type === 'ERROR' && (
                <p className="text-xs text-red-200 bg-red-500/10 border border-red-400/25 rounded-xl p-2.5 break-words">
                  {err.message}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 hairline-t">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(item.label, item.text)}
                    className="studio-focus inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.65} />
                    <span>复制提示词</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputsRef.current[idx]?.click()}
                    className="studio-focus inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" strokeWidth={1.65} />
                    <span>上传本地图</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {idx === 0 && (
                    <button
                      type="button"
                      onClick={() => handleToggleCoverAb(ratio, curWidth, curHeight)}
                      className={`studio-focus micro-press inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                        abVariants
                          ? 'accent-chip-active font-medium'
                          : 'glass-btn text-[#FAD0AA] hover:text-white'
                      }`}
                    >
                      <SplitSquareHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{abVariants ? '收起A/B' : '首图A/B'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleGenerateSingleEmotionCard(idx, ratio, curWidth, curHeight)}
                    className="studio-focus micro-press glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-emerald-200 hover:text-white"
                  >
                    <MessageSquareQuote className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
                    <span>{idx === 1 ? '人猫OS卡' : idx >= 2 ? '金句签' : '情绪封面'}</span>
                  </button>
                  {canOfflineCard && (
                    <button
                      type="button"
                      onClick={() => handleGenerateLocalCover(idx, ratio, curWidth, curHeight)}
                      className="studio-focus micro-press glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-zinc-200 hover:text-white"
                    >
                      <LayoutTemplate className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
                      <span>{spec.category === 'card' ? '生成兴趣卡' : '杂志封面'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => generateImageForPrompt(idx)}
                    className="studio-focus micro-press glass-cta-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg disabled:opacity-50 text-xs font-medium"
                  >
                    <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.8} />
                    <span>{item.imageUrl ? '重新生成' : 'AI 生图'}</span>
                  </button>
                </div>
              </div>

              {/* F08：首图 A/B 双版本视觉对比与点击率可读性预检 */}
              {idx === 0 && abVariants && (
                <div className="p-3 rounded-xl bg-black/30 border border-white/[0.08] space-y-2.5 panel-enter">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-zinc-200">首图 A/B 视觉对比与可读性预检</span>
                    <button
                      type="button"
                      onClick={() => setAbVariants(null)}
                      className="studio-focus text-[11px] text-zinc-400 hover:text-white"
                    >
                      关闭对比
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {abVariants.map((v) => (
                      <div
                        key={v.id}
                        className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2 flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1 text-[11px]">
                            <span className="font-medium text-zinc-100">{v.label}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                                v.readability.score >= 85
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-[#F08A3C]/18 text-[#FAD0AA]'
                              }`}
                            >
                              {v.readability.score}分 · {v.readability.grade}
                            </span>
                          </div>
                          <img
                            src={v.dataUrl}
                            alt={v.label}
                            className="w-full h-28 object-cover rounded-lg border border-white/10 bg-black/25"
                          />
                          <p className="text-[10px] text-zinc-400 leading-snug">{v.readability.tip}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setLocalImageForPrompt(0, v.dataUrl, `已选用「${v.label}」作为首图`);
                            setAbVariants(null);
                          }}
                          className="studio-focus micro-press glass-cta-primary w-full py-1.5 rounded-lg text-[11px] font-medium"
                        >
                          选用此版作为首图
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
