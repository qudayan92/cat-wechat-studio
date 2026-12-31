import { create } from 'zustand';
import { adaptDraftLocally, buildAdaptUserPrompt } from '../lib/adapt';
import {
  GeminiImageClientError,
  generateGeminiImage,
  inferGeminiAspectRatio,
  isGeminiNanoBananaModel,
  parseDataUrlToInlineData,
  type GeminiAspectRatio,
  type GeminiImageOptions,
  type GeminiImageSize,
} from '../lib/geminiImage';
import {
  DEFAULT_PLATFORM,
  DEFAULT_PLATFORM_TONES,
  getDefaultPlatformTones,
  getPlatformSpec,
  PLATFORMS,
  type PlatformId,
} from '../lib/platforms';
import { buildSeriesSchedulePlan, buildWeeklySchedulePlan, getWeekDates } from '../lib/hotspots';
import { AMMO_CATEGORY_META, insertAmmoIntoArticle } from '../lib/ammoLibrary';
import { injectEmotionBlock, type EmotionBoostKind } from '../lib/emotionScore';
import type { NarrativeArcId } from '../lib/narrativeArcs';
import { extractPersonalWinningFormula } from '../lib/winningFormula';
import type { ImportedReviewRow } from '../lib/analytics';
import { createDefaultDouyinCard } from '../lib/douyinCard';
import {
  estimateCredits,
  fetchGatewayQuota,
  parseGeminiUsageMetadata,
  type GatewayQuotaSnapshot,
  type UsageRecord,
} from '../lib/usage';
import type { WorkspaceSnapshot } from '../lib/workspaceApi';
import {
  ALL_TOPIC_TEMPLATES,
  CHAT_TIMEOUT_MS,
  DEFAULT_ACCOUNT,
  DEFAULT_API,
  DEFAULT_CAT_PROFILES,
  DEFAULT_CHECKLIST,
  DEFAULT_FOOTER_CTA,
  DEFAULT_IMAGE_MODEL,
  DEFAULT_PROFILES,
  DEFAULT_SNIPPETS,
  DEFAULT_TEXT_MODEL,
  HISTORY_LIMIT,
  IMAGE_TIMEOUT_MS,
  TONE_META,
  TOPIC_TEMPLATES,
} from '../constants';
import {
  ApiError,
  chatGenerate,
  chatGenerateDouyinCard,
  chatPolishArticle,
  chatRegenerateTitles,
  classifyModels,
  fetchModels,
  generateImage,
  isApiReady,
  isModelError,
} from '../lib/api';
import type { CustomAuditRules } from '../lib/audit';
import { DEAI_LLM_INSTRUCTION, detectAiFlavor, humanizeArticleLocally } from '../lib/deai';
import {
  desensitizeText,
  generateAltTitles,
  POLISH_META,
  polishArticleLocally,
  rewriteSingleParagraphInArticle,
  splitLongParagraphs,
  type ParagraphRewriteMode,
  type PolishMode,
} from '../lib/polish';
import { IMG_TOKEN_PREFIX } from '../lib/markdown';
import { applyCatVisualToPrompt, buildMasterPrompt, buildSystemPrompt } from '../lib/prompt';
import { loadStorage, saveStorage, STORAGE_KEYS } from '../lib/storage';
import { uid } from '../lib/text';
import { generateZeroKeyDraft } from '../lib/zeroKeyEngine';
import type {
  AccountProfile,
  ApiConfig,
  CatProfile,
  ChecklistItem,
  DouyinCardSpec,
  DouyinPlayType,
  Draft,
  DraftContent,
  ImageError,
  ModelCatalog,
  PlatformToneOption,
  SavedTopic,
  ScheduleItem,
  ScheduleMetrics,
  ScheduleStatus,
  SnippetCategory,
  SnippetItem,
  SponsoredBrief,
  StyleSample,
  TextError,
  ThemeKey,
  Tone,
  WordCount,
} from '../types';

export type SubTab = 'compose' | 'planner' | 'tools' | 'titles' | 'images' | 'checklist' | 'settings';
export type SettingsSection = 'api' | 'usage' | 'wechat' | 'prefs' | 'data';
export type MobileTab = 'editor' | 'preview';

export interface ToastState {
  id: number;
  message: string;
  isError: boolean;
}

function createDraftFromContent(
  content: DraftContent,
  meta: { topic: string; tone: Tone; platform?: PlatformId; source: string },
): Draft {
  return {
    id: uid('draft'),
    createdAt: Date.now(),
    topic: meta.topic,
    tone: meta.tone,
    platform: meta.platform ?? DEFAULT_PLATFORM,
    source: meta.source,
    selectedTitleIdx: 0,
    titles: content.titles.length ? content.titles : ['未命名爆款推文'],
    summary: content.summary,
    article: content.article,
    imagePrompts: content.imagePrompts,
  };
}

/** 持久化时去掉体积过大的 base64 图片，避免占满 localStorage 配额 */
function stripLargeDataUrls(draft: Draft): Draft {
  return {
    ...draft,
    imagePrompts: draft.imagePrompts.map((p) =>
      p.imageUrl && p.imageUrl.startsWith('data:') && p.imageUrl.length > 100_000
        ? { label: p.label, text: p.text }
        : p,
    ),
  };
}

function persistDraft(draft: Draft) {
  if (!saveStorage(STORAGE_KEYS.DRAFT, draft)) {
    saveStorage(STORAGE_KEYS.DRAFT, stripLargeDataUrls(draft));
  }
}

function persistHistory(history: Draft[]) {
  const trimmed = history.slice(0, HISTORY_LIMIT).map(stripLargeDataUrls);
  saveStorage(STORAGE_KEYS.HISTORY, trimmed);
}

function initInitialDraft(): Draft {
  const saved = loadStorage<Draft | null>(STORAGE_KEYS.DRAFT, null);
  if (saved && Array.isArray(saved.titles) && typeof saved.article === 'string') {
    return saved;
  }
  const topic = TOPIC_TEMPLATES.science[0];
  const tone: Tone = 'science';
  const content = generateZeroKeyDraft({
    topic,
    tone,
    wordCount: 1500,
    angle: TONE_META.science.defaultAngle,
  });
  return createDraftFromContent(content, { topic, tone, source: '零密钥即时引擎' });
}

let activeAbortController: AbortController | null = null;
let toastSeq = 0;

interface StudioState {
  // 创作参数
  platform: PlatformId;
  tone: Tone;
  activeToneOptionId: string;
  platformTones: Record<PlatformId, PlatformToneOption[]>;
  topic: string;
  wordCount: WordCount;
  angle: string;
  templateOffset: number;

  // 排版与账户人设
  theme: ThemeKey;
  accountName: string;
  footerCta: string;
  profiles: AccountProfile[];
  activeProfileId: string;
  directEdit: boolean;

  // 选题收藏库、内容排期与常用素材库
  savedTopics: SavedTopic[];
  schedule: ScheduleItem[];
  activeScheduleId: string | null;
  snippets: SnippetItem[];
  catProfiles: CatProfile[];
  activeCatId: string | null;
  coStarCatIds: string[];
  narrativeArc: NarrativeArcId;
  useWinningFormula: boolean;
  douyinCard: DouyinCardSpec;
  styleSamples: StyleSample[];
  activeStyleSampleId: string | null;
  sponsoredBrief: SponsoredBrief;

  // 当前稿件与历史记录
  draft: Draft;
  history: Draft[];

  // 发布清单
  checklist: ChecklistItem[];

  // API 与模型目录
  api: ApiConfig;
  models: ModelCatalog;
  geminiImageOpts: GeminiImageOptions;
  /** 主角猫咪参考图（data URLs，最多 4 张，用于 Nano Banana 3 图生图保持猫咪形象一致） */
  referenceImages: string[];

  // 模型实时消耗监控与自定义合规词库
  usageRecords: UsageRecord[];
  gatewayQuota: GatewayQuotaSnapshot | null;
  isRefreshingUsage: boolean;
  usageLastRefreshedAt: number | null;
  auditRules: CustomAuditRules;

  // 异步状态
  isGenerating: boolean;
  isGeneratingDouyinCard: boolean;
  isAdapting: boolean;
  isBatchGeneratingImages: boolean;
  isPolishing: boolean;
  isRefreshingTitles: boolean;
  titleSeed: number;
  previousDraftSnapshot: { titles: string[]; article: string } | null;
  optimizationStack: Array<{ titles: string[]; article: string }>;
  textError: TextError | null;
  imageLoading: Record<number, boolean>;
  imageErrors: Record<number, ImageError>;

  // 界面状态
  activeSubTab: SubTab;
  settingsSection: SettingsSection;
  mobileTab: MobileTab;
  apiModalOpen: boolean;
  historyDrawerOpen: boolean;
  toast: ToastState | null;

  // Actions
  setPlatform: (platform: PlatformId) => void;
  setTone: (tone: Tone) => void;
  selectPlatformTone: (optionId: string) => void;
  addPlatformTone: (label: string, baseTone: Tone) => void;
  deletePlatformTone: (optionId: string) => void;
  resetPlatformTones: () => void;
  setTopic: (topic: string) => void;
  shuffleTemplates: () => void;
  setWordCount: (wordCount: WordCount) => void;
  setAngle: (angle: string) => void;
  setTheme: (theme: ThemeKey) => void;
  setAccountName: (name: string) => void;
  selectProfile: (id: string) => void;
  addProfile: (name: string, theme: ThemeKey, footerCta: string) => void;
  deleteProfile: (id: string) => void;
  toggleSaveCurrentTopic: () => void;
  deleteSavedTopic: (id: string) => void;
  addScheduleItem: (input: { date: string; topic: string; platform: PlatformId; tone: Tone }) => ScheduleItem;
  updateScheduleStatus: (id: string, status: ScheduleStatus) => void;
  updateScheduleMetrics: (id: string, metrics: Omit<ScheduleMetrics, 'updatedAt'>) => void;
  importReviewMetricsBatch: (rows: ImportedReviewRow[]) => number;
  deleteScheduleItem: (id: string) => void;
  fillWeekSchedule: (anchorIso: string) => number;
  createSeriesSchedule: (input: {
    seriesTitle: string;
    episodes: 3 | 5 | 7;
    startDateIso: string;
    platform: PlatformId;
  }) => number;
  startWritingFromSchedule: (id: string) => void;
  markActiveSchedulePublished: () => void;
  addSnippet: (title: string, category: SnippetCategory, content: string) => void;
  deleteSnippet: (id: string) => void;
  insertSnippetToArticle: (id: string, placement?: 'opening' | 'closing') => void;
  selectCatProfile: (id: string | null) => void;
  toggleCoStarCat: (id: string) => void;
  setNarrativeArc: (arc: NarrativeArcId) => void;
  setUseWinningFormula: (enabled: boolean) => void;
  addCatProfile: (input: Omit<CatProfile, 'id'>) => void;
  deleteCatProfile: (id: string) => void;
  setDouyinPlayType: (playType: DouyinPlayType) => void;
  updateDouyinCard: (updater: (cur: DouyinCardSpec) => DouyinCardSpec) => void;
  resetDouyinCardForTopic: () => void;
  generateDouyinCardWithAi: () => Promise<void>;
  selectStyleSample: (id: string | null) => void;
  addStyleSample: (title: string, excerpt: string) => void;
  deleteStyleSample: (id: string) => void;
  setSponsoredBrief: (patch: Partial<SponsoredBrief>) => void;
  toggleDirectEdit: (force?: boolean) => void;

  setActiveSubTab: (tab: SubTab) => void;
  openSettingsSection: (section: SettingsSection) => void;
  setMobileTab: (tab: MobileTab) => void;
  setApiModalOpen: (open: boolean) => void;
  setHistoryDrawerOpen: (open: boolean) => void;
  showToast: (message: string, isError?: boolean) => void;
  clearToast: () => void;

  selectTitle: (idx: number) => void;
  updateTitle: (idx: number, value: string) => void;
  updateSummary: (value: string) => void;
  updateArticle: (value: string) => void;

  generateDraft: () => Promise<void>;
  applyGeneratedContentAsDraft: (
    content: DraftContent,
    meta: { topic: string; tone?: Tone; source: string },
  ) => void;
  adaptCurrentDraftToPlatform: (targetPlatform: PlatformId) => Promise<void>;
  batchAdaptDraftToPlatforms: (targetPlatforms: PlatformId[]) => number;
  cancelGenerate: () => void;
  switchTextModelAndRetry: (model: string) => Promise<void>;

  regenerateTitles: () => Promise<void>;
  polishArticle: (mode: PolishMode) => Promise<void>;
  rewriteParagraph: (paragraphIndex: number, mode: ParagraphRewriteMode) => void;
  deaiArticle: () => Promise<void>;
  injectEmotionBoost: (kind: EmotionBoostKind) => void;
  autoSplitParagraphs: () => void;
  autoDesensitize: () => void;
  undoStepOptimization: () => void;
  undoLastOptimization: () => void;

  discoverModels: (overrideApi?: Pick<ApiConfig, 'endpoint' | 'key'>) => Promise<ModelCatalog | null>;
  setGeminiImageOpts: (patch: Partial<GeminiImageOptions>) => void;
  addReferenceImage: (dataUrl: string) => void;
  removeReferenceImage: (idx: number) => void;
  clearReferenceImages: () => void;
  generateImageForPrompt: (idx: number) => Promise<void>;
  upscaleImageForPrompt: (idx: number, targetSize?: Extract<GeminiImageSize, '2K' | '4K'>) => Promise<void>;
  generateAllMissingImages: () => Promise<void>;
  switchImageModelAndRetry: (idx: number, model: string) => Promise<void>;
  setLocalImageForPrompt: (idx: number, dataUrl: string, toastText?: string) => void;
  applyImageOverlay: (idx: number, composedDataUrl: string) => void;
  restoreOriginalImage: (idx: number) => void;
  updateImagePrompt: (idx: number, text: string) => void;
  updateImageAspectRatio: (idx: number, aspectRatio: GeminiAspectRatio) => void;
  updateImageSizeSpec: (
    idx: number,
    spec: { aspectRatio: GeminiAspectRatio; width: number; height: number; isCustomSize?: boolean },
  ) => void;
  resetImageSizeSpecs: (idx?: number) => void;
  removeImageForPrompt: (idx: number) => void;
  insertImageToArticle: (idx: number) => void;
  insertAllImagesToArticle: () => void;

  loadFromHistory: (id: string) => void;
  deleteFromHistory: (id: string) => void;
  clearHistory: () => void;
  getWorkspaceSnapshot: () => WorkspaceSnapshot;
  applyWorkspaceSnapshot: (snapshot: WorkspaceSnapshot, sourceLabel?: string) => void;

  toggleChecklistItem: (id: string) => void;
  addChecklistItem: (text: string) => void;
  deleteChecklistItem: (id: string) => void;
  resetChecklist: () => void;

  saveApiConfig: (cfg: ApiConfig) => void;
  clearApiKey: () => void;
  resetApiConfig: () => void;

  recordModelUsage: (entry: Omit<UsageRecord, 'id' | 'timestamp' | 'estimatedCredits'>) => void;
  refreshModelUsage: (silent?: boolean) => Promise<void>;
  clearUsageRecords: () => void;
  addCustomBlockedTerm: (term: string) => void;
  removeCustomBlockedTerm: (term: string) => void;
  addAllowListTerm: (term: string) => void;
  removeAllowListTerm: (term: string) => void;
}

const initialDraft = initInitialDraft();
const initialProfiles = (() => {
  const saved = loadStorage<AccountProfile[]>(STORAGE_KEYS.PROFILES, DEFAULT_PROFILES);
  return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_PROFILES;
})();
const initialActiveProfileId = loadStorage<string>(STORAGE_KEYS.ACTIVE_PROFILE, initialProfiles[0].id);
const initialProfile = initialProfiles.find((p) => p.id === initialActiveProfileId) ?? initialProfiles[0];

const initialPlatform = loadStorage<PlatformId>(STORAGE_KEYS.PLATFORM, DEFAULT_PLATFORM);
const initialPlatformTones: Record<PlatformId, PlatformToneOption[]> = (() => {
  const saved = loadStorage<Partial<Record<PlatformId, PlatformToneOption[]>>>(STORAGE_KEYS.PLATFORM_TONES, {});
  const merged = {} as Record<PlatformId, PlatformToneOption[]>;
  for (const p of PLATFORMS) {
    const list = saved[p.id];
    merged[p.id] = Array.isArray(list) && list.length > 0 ? list : getDefaultPlatformTones(p.id);
  }
  return merged;
})();
const initialToneOption =
  initialPlatformTones[initialPlatform].find((t) => t.baseTone === initialDraft.tone) ||
  initialPlatformTones[initialPlatform][0];

export const useStudioStore = create<StudioState>((set, get) => ({
  platform: initialPlatform,
  tone: initialToneOption?.baseTone ?? initialDraft.tone,
  activeToneOptionId: initialToneOption?.id ?? DEFAULT_PLATFORM_TONES[DEFAULT_PLATFORM][0].id,
  platformTones: initialPlatformTones,
  topic: initialDraft.topic,
  wordCount: getPlatformSpec(initialPlatform).defaultWordCount,
  angle: initialToneOption?.angles[0] ?? TONE_META[initialDraft.tone].defaultAngle,
  templateOffset: 0,

  theme: loadStorage<ThemeKey>(STORAGE_KEYS.THEME, initialProfile.theme),
  accountName: loadStorage<string>(STORAGE_KEYS.ACCOUNT, initialProfile.name || DEFAULT_ACCOUNT),
  footerCta: initialProfile.footerCta || DEFAULT_FOOTER_CTA,
  profiles: initialProfiles,
  activeProfileId: initialProfile.id,
  directEdit: false,

  savedTopics: loadStorage<SavedTopic[]>(STORAGE_KEYS.SAVED_TOPICS, []),
  schedule: loadStorage<ScheduleItem[]>(STORAGE_KEYS.SCHEDULE, []),
  activeScheduleId: null,
  snippets: loadStorage<SnippetItem[]>(STORAGE_KEYS.SNIPPETS, DEFAULT_SNIPPETS),
  catProfiles: (() => {
    const saved = loadStorage<CatProfile[]>(STORAGE_KEYS.CAT_PROFILES, DEFAULT_CAT_PROFILES);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_CAT_PROFILES;
  })(),
  activeCatId: loadStorage<string | null>(STORAGE_KEYS.ACTIVE_CAT, null),
  coStarCatIds: [],
  narrativeArc: 'default',
  useWinningFormula: false,
  douyinCard: loadStorage<DouyinCardSpec>(STORAGE_KEYS.DOUYIN_CARD, createDefaultDouyinCard('quiz')),
  styleSamples: loadStorage<StyleSample[]>(STORAGE_KEYS.STYLE_SAMPLES, []),
  activeStyleSampleId: loadStorage<string | null>(STORAGE_KEYS.ACTIVE_STYLE_SAMPLE, null),
  sponsoredBrief: { enabled: false, brand: '', sellingPoints: '', cta: '' },

  draft: initialDraft,
  history: loadStorage<Draft[]>(STORAGE_KEYS.HISTORY, []),

  checklist: loadStorage<ChecklistItem[]>(STORAGE_KEYS.CHECKLIST, DEFAULT_CHECKLIST),

  api: (() => {
    const merged = { ...DEFAULT_API, ...loadStorage<Partial<ApiConfig>>(STORAGE_KEYS.API, {}) };
    if (merged.imageModel === 'apiz/gpt-image-2.5-flare') {
      merged.imageModel = DEFAULT_IMAGE_MODEL;
    }
    return merged;
  })(),
  models: { all: [], text: [], image: [] },
  geminiImageOpts: { imageSize: '1K', background: 'AUTO', thinkingLevel: 'MEDIUM' },
  referenceImages: [],

  usageRecords: loadStorage<UsageRecord[]>(STORAGE_KEYS.USAGE, []),
  gatewayQuota: null,
  isRefreshingUsage: false,
  usageLastRefreshedAt: null,
  auditRules: loadStorage<CustomAuditRules>(STORAGE_KEYS.AUDIT_RULES, { extraBlocked: [], allowList: [] }),

  isGenerating: false,
  isGeneratingDouyinCard: false,
  isAdapting: false,
  isBatchGeneratingImages: false,
  isPolishing: false,
  isRefreshingTitles: false,
  titleSeed: 0,
  previousDraftSnapshot: null,
  optimizationStack: [],
  textError: null,
  imageLoading: {},
  imageErrors: {},

  activeSubTab: 'compose',
  settingsSection: 'api',
  mobileTab: 'editor',
  apiModalOpen: false,
  historyDrawerOpen: false,
  toast: null,

  setPlatform: (platform) => {
    const spec = getPlatformSpec(platform);
    const { draft, geminiImageOpts } = get();
    saveStorage(STORAGE_KEYS.PLATFORM, platform);

    const remappedPrompts = spec.imageSlots.map((slot, idx) => {
      const prev = draft.imagePrompts[idx];
      const baseText = (prev?.text || `Editorial cat visual for ${spec.name}`)
        .replace(/--ar\s+\d+:\d+/gi, '')
        .trim();
      return {
        label: slot.label,
        aspectRatio: slot.aspectRatio,
        width: slot.width,
        height: slot.height,
        isCustomSize: false,
        text: baseText,
        imageUrl: prev?.imageUrl,
      };
    });

    const nextDraft: Draft = {
      ...draft,
      platform,
      imagePrompts: remappedPrompts,
    };
    persistDraft(nextDraft);

    const hasTransparentSlot = spec.imageSlots.some((s) => s.recommendedBackground === 'TRANSPARENT');
    const nextTones = get().platformTones[platform] || getDefaultPlatformTones(platform);
    const firstTone = nextTones[0];
    set({
      platform,
      wordCount: spec.defaultWordCount,
      activeToneOptionId: firstTone.id,
      tone: firstTone.baseTone,
      angle: firstTone.angles[0] || TONE_META[firstTone.baseTone].defaultAngle,
      draft: nextDraft,
      geminiImageOpts: {
        ...geminiImageOpts,
        background: hasTransparentSlot
          ? 'TRANSPARENT'
          : geminiImageOpts.background === 'TRANSPARENT'
            ? 'AUTO'
            : geminiImageOpts.background,
      },
    });
    get().showToast(`已切换至「${spec.name}」创作流程（调性与配图规格已同步）`);
  },

  setTone: (tone) => {
    const { topic, platform, platformTones } = get();
    const list = platformTones[platform] || getDefaultPlatformTones(platform);
    const matched = list.find((item) => item.baseTone === tone) || list[0];
    const shouldReplaceTopic = !topic.trim() || ALL_TOPIC_TEMPLATES.includes(topic);
    set({
      tone,
      activeToneOptionId: matched?.id ?? get().activeToneOptionId,
      templateOffset: 0,
      topic: shouldReplaceTopic ? TOPIC_TEMPLATES[tone][0] : topic,
      angle: matched?.angles[0] || TONE_META[tone].defaultAngle,
    });
  },

  selectPlatformTone: (optionId) => {
    const { platform, platformTones, topic } = get();
    const list = platformTones[platform] || getDefaultPlatformTones(platform);
    const found = list.find((item) => item.id === optionId);
    if (!found) return;
    const shouldReplaceTopic = !topic.trim() || ALL_TOPIC_TEMPLATES.includes(topic);
    set({
      activeToneOptionId: found.id,
      tone: found.baseTone,
      templateOffset: 0,
      topic: shouldReplaceTopic ? TOPIC_TEMPLATES[found.baseTone][0] : topic,
      angle: found.angles[0] || TONE_META[found.baseTone].defaultAngle,
    });
  },

  addPlatformTone: (label, baseTone) => {
    const clean = label.trim();
    if (!clean) {
      get().showToast('请输入调性名称', true);
      return;
    }
    const { platform, platformTones } = get();
    const curList = platformTones[platform] || getDefaultPlatformTones(platform);
    if (curList.some((item) => item.label === clean)) {
      get().showToast(`当前平台已存在「${clean}」调性`, true);
      return;
    }
    const created: PlatformToneOption = {
      id: uid('tone'),
      label: clean,
      baseTone,
      angles: [...TONE_META[baseTone].angles],
      isCustom: true,
    };
    const nextMap = { ...platformTones, [platform]: [...curList, created] };
    saveStorage(STORAGE_KEYS.PLATFORM_TONES, nextMap);
    set({
      platformTones: nextMap,
      activeToneOptionId: created.id,
      tone: created.baseTone,
      angle: created.angles[0] || TONE_META[baseTone].defaultAngle,
    });
    get().showToast(`已为「${getPlatformSpec(platform).shortName}」新增调性「${clean}」`);
  },

  deletePlatformTone: (optionId) => {
    const { platform, platformTones, activeToneOptionId } = get();
    const curList = platformTones[platform] || getDefaultPlatformTones(platform);
    if (curList.length <= 1) {
      get().showToast('每个平台至少保留 1 个内容调性', true);
      return;
    }
    const nextList = curList.filter((item) => item.id !== optionId);
    const nextMap = { ...platformTones, [platform]: nextList };
    saveStorage(STORAGE_KEYS.PLATFORM_TONES, nextMap);
    if (activeToneOptionId === optionId) {
      const fallback = nextList[0];
      set({
        platformTones: nextMap,
        activeToneOptionId: fallback.id,
        tone: fallback.baseTone,
        angle: fallback.angles[0] || TONE_META[fallback.baseTone].defaultAngle,
      });
    } else {
      set({ platformTones: nextMap });
    }
    get().showToast('已删除该内容调性');
  },

  resetPlatformTones: () => {
    const { platform, platformTones } = get();
    const defaults = getDefaultPlatformTones(platform);
    const nextMap = { ...platformTones, [platform]: defaults };
    saveStorage(STORAGE_KEYS.PLATFORM_TONES, nextMap);
    set({
      platformTones: nextMap,
      activeToneOptionId: defaults[0].id,
      tone: defaults[0].baseTone,
      angle: defaults[0].angles[0] || TONE_META[defaults[0].baseTone].defaultAngle,
    });
    get().showToast(`已恢复「${getPlatformSpec(platform).shortName}」默认内容调性`);
  },

  setTopic: (topic) => set({ topic }),

  shuffleTemplates: () => set((s) => ({ templateOffset: s.templateOffset + 2 })),

  setWordCount: (wordCount) => set({ wordCount }),

  setAngle: (angle) => set({ angle }),

  setTheme: (theme) => {
    saveStorage(STORAGE_KEYS.THEME, theme);
    set({ theme });
  },

  setAccountName: (accountName) => {
    saveStorage(STORAGE_KEYS.ACCOUNT, accountName);
    const { profiles, activeProfileId } = get();
    const nextProfiles = profiles.map((p) => (p.id === activeProfileId ? { ...p, name: accountName } : p));
    saveStorage(STORAGE_KEYS.PROFILES, nextProfiles);
    set({ accountName, profiles: nextProfiles });
  },

  selectProfile: (id) => {
    const found = get().profiles.find((p) => p.id === id);
    if (!found) return;
    saveStorage(STORAGE_KEYS.ACTIVE_PROFILE, found.id);
    saveStorage(STORAGE_KEYS.ACCOUNT, found.name);
    saveStorage(STORAGE_KEYS.THEME, found.theme);
    set({
      activeProfileId: found.id,
      accountName: found.name,
      theme: found.theme,
      footerCta: found.footerCta || DEFAULT_FOOTER_CTA,
    });
    get().showToast(`已切换账号人设「${found.name}」`);
  },

  addProfile: (name, theme, footerCta) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const item: AccountProfile = {
      id: uid('prof'),
      name: cleanName,
      theme,
      footerCta: footerCta.trim() || DEFAULT_FOOTER_CTA,
    };
    const next = [...get().profiles, item];
    saveStorage(STORAGE_KEYS.PROFILES, next);
    saveStorage(STORAGE_KEYS.ACTIVE_PROFILE, item.id);
    saveStorage(STORAGE_KEYS.ACCOUNT, item.name);
    saveStorage(STORAGE_KEYS.THEME, item.theme);
    set({
      profiles: next,
      activeProfileId: item.id,
      accountName: item.name,
      theme: item.theme,
      footerCta: item.footerCta,
    });
    get().showToast(`已新增账号人设「${item.name}」`);
  },

  deleteProfile: (id) => {
    const { profiles, activeProfileId } = get();
    if (profiles.length <= 1) {
      get().showToast('至少保留一个账号人设', true);
      return;
    }
    const next = profiles.filter((p) => p.id !== id);
    saveStorage(STORAGE_KEYS.PROFILES, next);
    if (activeProfileId === id) {
      const fallback = next[0];
      saveStorage(STORAGE_KEYS.ACTIVE_PROFILE, fallback.id);
      saveStorage(STORAGE_KEYS.ACCOUNT, fallback.name);
      saveStorage(STORAGE_KEYS.THEME, fallback.theme);
      set({
        profiles: next,
        activeProfileId: fallback.id,
        accountName: fallback.name,
        theme: fallback.theme,
        footerCta: fallback.footerCta,
      });
    } else {
      set({ profiles: next });
    }
  },

  toggleSaveCurrentTopic: () => {
    const { topic, tone, savedTopics } = get();
    const clean = topic.trim();
    if (!clean) {
      get().showToast('请先输入选题再收藏', true);
      return;
    }
    const existing = savedTopics.find((t) => t.text === clean);
    if (existing) {
      const next = savedTopics.filter((t) => t.id !== existing.id);
      saveStorage(STORAGE_KEYS.SAVED_TOPICS, next);
      set({ savedTopics: next });
      get().showToast('已从选题库移除');
    } else {
      const next: SavedTopic[] = [{ id: uid('topic'), text: clean, tone, createdAt: Date.now() }, ...savedTopics];
      saveStorage(STORAGE_KEYS.SAVED_TOPICS, next);
      set({ savedTopics: next });
      get().showToast('已收藏到我的选题库');
    }
  },

  deleteSavedTopic: (id) => {
    const next = get().savedTopics.filter((t) => t.id !== id);
    saveStorage(STORAGE_KEYS.SAVED_TOPICS, next);
    set({ savedTopics: next });
  },

  addScheduleItem: ({ date, topic, platform, tone }) => {
    const item: ScheduleItem = {
      id: uid('sch'),
      date,
      topic: topic.trim() || '科学养猫日常避坑',
      platform,
      tone,
      status: 'todo',
      createdAt: Date.now(),
    };
    const next = [...get().schedule, item].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set({ schedule: next });
    get().showToast(`已加入 ${date} 排期（${getPlatformSpec(platform).shortName}）`);
    return item;
  },

  updateScheduleStatus: (id, status) => {
    const next = get().schedule.map((item) => (item.id === id ? { ...item, status } : item));
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set({ schedule: next });
  },

  updateScheduleMetrics: (id, metrics) => {
    const clean: ScheduleMetrics = {
      views: Math.max(0, Math.round(Number(metrics.views) || 0)),
      likes: Math.max(0, Math.round(Number(metrics.likes) || 0)),
      collects: Math.max(0, Math.round(Number(metrics.collects) || 0)),
      comments: Math.max(0, Math.round(Number(metrics.comments) || 0)),
      followers: Math.max(0, Math.round(Number(metrics.followers) || 0)),
      landingClicks:
        typeof metrics.landingClicks === 'number' && metrics.landingClicks >= 0
          ? Math.round(metrics.landingClicks)
          : undefined,
      note: metrics.note?.trim() || undefined,
      updatedAt: Date.now(),
    };
    const next = get().schedule.map((item) =>
      item.id === id
        ? {
            ...item,
            status: 'published' as ScheduleStatus,
            metrics: clean,
          }
        : item,
    );
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set({ schedule: next });
    get().showToast('已保存发布数据复盘');
  },

  importReviewMetricsBatch: (rows) => {
    if (!rows.length) return 0;
    const now = Date.now();
    const next = [...get().schedule];
    rows.forEach((row, idx) => {
      const existingIdx = next.findIndex((it) => it.date === row.date && it.topic === row.topic);
      const metrics: ScheduleMetrics = {
        views: row.views,
        likes: row.likes,
        collects: row.collects,
        comments: row.comments,
        followers: row.followers,
        landingClicks: row.landingClicks,
        note: row.note,
        updatedAt: now + idx,
      };
      if (existingIdx >= 0) {
        next[existingIdx] = { ...next[existingIdx], status: 'published', metrics };
      } else {
        next.push({
          id: uid(`csv${idx}`),
          date: row.date,
          topic: row.topic,
          platform: row.platform,
          tone: row.tone,
          status: 'published',
          metrics,
          createdAt: now + idx,
        });
      }
    });
    next.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set({ schedule: next });
    get().showToast(`已成功导入 ${rows.length} 条复盘表现数据`);
    return rows.length;
  },

  deleteScheduleItem: (id) => {
    const next = get().schedule.filter((item) => item.id !== id);
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set((s) => ({
      schedule: next,
      activeScheduleId: s.activeScheduleId === id ? null : s.activeScheduleId,
    }));
  },

  fillWeekSchedule: (anchorIso) => {
    const { schedule, platform } = get();
    const weekDates = getWeekDates(anchorIso);
    const occupied = new Set(schedule.map((s) => s.date));
    const planned = buildWeeklySchedulePlan(weekDates, occupied, platform);
    if (planned.length === 0) {
      get().showToast('本周 7 天均已有排期，无需重复填充');
      return 0;
    }
    const created: ScheduleItem[] = planned.map((p, idx) => ({
      id: uid(`sch${idx}`),
      date: p.date,
      topic: p.topic,
      platform: p.platform,
      tone: p.tone,
      status: 'todo',
      createdAt: Date.now() + idx,
    }));
    const next = [...schedule, ...created].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set({ schedule: next });
    get().showToast(`已为本周自动排满 ${created.length} 天不重样选题`);
    return created.length;
  },

  createSeriesSchedule: ({ seriesTitle, episodes, startDateIso, platform }) => {
    const clean = seriesTitle.trim();
    if (!clean) {
      get().showToast('请输入专题连载名称', true);
      return 0;
    }
    const planned = buildSeriesSchedulePlan({
      seriesTitle: clean,
      episodes,
      startDateIso,
      platform,
    });
    const now = Date.now();
    const created: ScheduleItem[] = planned.map((p, idx) => ({
      id: uid(`ser${idx}`),
      date: p.date,
      topic: p.topic,
      platform: p.platform,
      tone: p.tone,
      status: 'todo',
      createdAt: now + idx,
    }));
    const next = [...get().schedule, ...created].sort(
      (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt,
    );
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set({ schedule: next });
    get().showToast(`已生成「${clean}」共 ${created.length} 期连载排期`);
    return created.length;
  },

  startWritingFromSchedule: (id) => {
    const found = get().schedule.find((item) => item.id === id);
    if (!found) return;
    if (found.draftId) {
      const existing =
        get().draft.id === found.draftId
          ? get().draft
          : get().history.find((h) => h.id === found.draftId);
      if (existing) {
        get().loadFromHistory(existing.id);
        set({ activeScheduleId: id, activeSubTab: 'titles' });
        return;
      }
    }
    const spec = getPlatformSpec(found.platform);
    saveStorage(STORAGE_KEYS.PLATFORM, found.platform);
    set({
      platform: found.platform,
      wordCount: spec.defaultWordCount,
      tone: found.tone,
      topic: found.topic,
      angle: TONE_META[found.tone].defaultAngle,
      activeScheduleId: id,
      activeSubTab: 'compose',
    });
    get().showToast(`已带入「${found.date} · ${spec.shortName}」排期，点击生成即可成稿`);
  },

  markActiveSchedulePublished: () => {
    const { activeScheduleId, draft, schedule } = get();
    const targetId =
      activeScheduleId || schedule.find((item) => item.draftId === draft.id)?.id || null;
    if (!targetId) return;
    const next = schedule.map((item) =>
      item.id === targetId ? { ...item, status: 'published' as ScheduleStatus, draftId: draft.id } : item,
    );
    saveStorage(STORAGE_KEYS.SCHEDULE, next);
    set({ schedule: next });
  },

  addSnippet: (title, category, content) => {
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle || !cleanContent) {
      get().showToast('请填写素材名称与正文内容', true);
      return;
    }
    const item: SnippetItem = {
      id: uid('snp'),
      title: cleanTitle,
      category,
      content: cleanContent,
    };
    const next = [item, ...get().snippets];
    saveStorage(STORAGE_KEYS.SNIPPETS, next);
    set({ snippets: next });
    get().showToast(`已保存素材「${cleanTitle}」`);
  },

  deleteSnippet: (id) => {
    const next = get().snippets.filter((s) => s.id !== id);
    saveStorage(STORAGE_KEYS.SNIPPETS, next);
    set({ snippets: next });
    get().showToast('已删除该素材');
  },

  insertSnippetToArticle: (id, placement) => {
    const found = get().snippets.find((s) => s.id === id);
    if (!found) return;
    const { draft, optimizationStack } = get();
    const targetPlacement = placement || AMMO_CATEGORY_META[found.category]?.defaultPlacement || 'closing';
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextStack = [...optimizationStack, snapshot].slice(-12);
    const nextArticle = insertAmmoIntoArticle(draft.article, found.content, targetPlacement);
    const nextDraft = { ...draft, article: nextArticle };
    persistDraft(nextDraft);
    set({
      draft: nextDraft,
      optimizationStack: nextStack,
      previousDraftSnapshot: nextStack[0],
      directEdit: false,
    });
    get().showToast(`已将「${found.title}」插入正文${targetPlacement === 'opening' ? '开篇' : '文末'}（可撤销）`);
  },

  selectCatProfile: (id) => {
    saveStorage(STORAGE_KEYS.ACTIVE_CAT, id);
    const filteredCo = id ? get().coStarCatIds.filter((cid) => cid !== id) : [];
    set({ activeCatId: id, coStarCatIds: filteredCo });
    if (id) {
      const cat = get().catProfiles.find((c) => c.id === id);
      if (cat) get().showToast(`已选定出镜主角「${cat.name}」，生成文案与配图将自动带入`);
    } else {
      get().showToast('已取消指定出镜猫咪');
    }
  },

  toggleCoStarCat: (id) => {
    const { activeCatId, coStarCatIds, catProfiles } = get();
    if (!activeCatId || id === activeCatId) return;
    const exists = coStarCatIds.includes(id);
    const next = exists ? coStarCatIds.filter((cid) => cid !== id) : [...coStarCatIds, id].slice(0, 2);
    set({ coStarCatIds: next });
    const target = catProfiles.find((c) => c.id === id);
    if (target) {
      get().showToast(exists ? `已移出同台搭档「${target.name}」` : `已加入多猫剧场搭档「${target.name}」`);
    }
  },

  setNarrativeArc: (arc) => {
    set({ narrativeArc: arc });
  },

  setUseWinningFormula: (enabled) => {
    set({ useWinningFormula: enabled });
  },

  addCatProfile: (input) => {
    const name = input.name.trim();
    if (!name) {
      get().showToast('请输入猫咪名字', true);
      return;
    }
    const created: CatProfile = {
      id: uid('cat'),
      name,
      breed: input.breed.trim() || '中华田园猫',
      age: input.age.trim() || '2岁',
      personality: input.personality.trim() || '粘人、贪吃',
      visualPrompt: input.visualPrompt.trim() || `a cute domestic cat named ${name}`,
    };
    const next = [...get().catProfiles, created];
    saveStorage(STORAGE_KEYS.CAT_PROFILES, next);
    saveStorage(STORAGE_KEYS.ACTIVE_CAT, created.id);
    set({ catProfiles: next, activeCatId: created.id });
    get().showToast(`已新增并选定主角猫咪「${created.name}」`);
  },

  deleteCatProfile: (id) => {
    const next = get().catProfiles.filter((c) => c.id !== id);
    const nextActive = get().activeCatId === id ? null : get().activeCatId;
    saveStorage(STORAGE_KEYS.CAT_PROFILES, next);
    saveStorage(STORAGE_KEYS.ACTIVE_CAT, nextActive);
    set({ catProfiles: next, activeCatId: nextActive });
    get().showToast('已删除该猫咪档案');
  },

  setDouyinPlayType: (playType) => {
    const { topic, catProfiles, activeCatId } = get();
    const activeCat = activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null;
    const next = createDefaultDouyinCard(playType, topic, activeCat);
    saveStorage(STORAGE_KEYS.DOUYIN_CARD, next);
    set({ douyinCard: next });
    get().showToast('已切换抖音兴趣卡玩法模板（卡面与落地页已同步）');
  },

  updateDouyinCard: (updater) => {
    const next = updater(get().douyinCard);
    saveStorage(STORAGE_KEYS.DOUYIN_CARD, next);
    set({ douyinCard: next });
  },

  resetDouyinCardForTopic: () => {
    const { douyinCard, topic, catProfiles, activeCatId } = get();
    const activeCat = activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null;
    const next = createDefaultDouyinCard(douyinCard.playType, topic, activeCat);
    saveStorage(STORAGE_KEYS.DOUYIN_CARD, next);
    set({ douyinCard: next });
    get().showToast('已按当前选题与主角猫咪重建兴趣卡方案');
  },

  generateDouyinCardWithAi: async () => {
    const { api, douyinCard, topic, catProfiles, activeCatId, isGeneratingDouyinCard } = get();
    if (isGeneratingDouyinCard) return;
    const activeCat = activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null;

    if (!isApiReady(api)) {
      const next = createDefaultDouyinCard(douyinCard.playType, topic, activeCat);
      saveStorage(STORAGE_KEYS.DOUYIN_CARD, next);
      set({ douyinCard: next });
      get().showToast('已按当前选题本地生成抖音兴趣卡方案（配置文本 API 后支持 AI 深度定制）');
      return;
    }

    set({ isGeneratingDouyinCard: true });
    try {
      const next = await chatGenerateDouyinCard(
        api,
        { topic, playType: douyinCard.playType, catProfile: activeCat },
        {
          timeoutMs: CHAT_TIMEOUT_MS,
          onUsage: (u) =>
            get().recordModelUsage({
              model: u.model,
              kind: 'text',
              promptTokens: u.promptTokens,
              completionTokens: u.completionTokens,
              imageTokens: 0,
              totalTokens: u.totalTokens,
              detail: 'AI 定制抖音兴趣卡',
            }),
        },
      );
      saveStorage(STORAGE_KEYS.DOUYIN_CARD, next);
      set({ douyinCard: next });
      get().showToast('AI 已为你定制生成「卡面 + 落地页」双结构兴趣卡');
    } catch (err) {
      const fallback = createDefaultDouyinCard(douyinCard.playType, topic, activeCat);
      saveStorage(STORAGE_KEYS.DOUYIN_CARD, fallback);
      set({ douyinCard: fallback });
      get().showToast(
        `AI 定制失败，已回退本地模板：${err instanceof Error ? err.message : String(err)}`,
        true,
      );
    } finally {
      set({ isGeneratingDouyinCard: false });
    }
  },

  selectStyleSample: (id) => {
    saveStorage(STORAGE_KEYS.ACTIVE_STYLE_SAMPLE, id);
    set({ activeStyleSampleId: id });
    if (id) {
      const s = get().styleSamples.find((item) => item.id === id);
      if (s) get().showToast(`已启用个人文风样本「${s.title}」`);
    } else {
      get().showToast('已关闭个人文风样本锚定');
    }
  },

  addStyleSample: (title, excerpt) => {
    const cleanTitle = title.trim();
    const cleanExcerpt = excerpt.trim();
    if (!cleanTitle || cleanExcerpt.length < 20) {
      get().showToast('请填写样本名称并粘贴至少 20 字的真实原文片段', true);
      return;
    }
    const created: StyleSample = {
      id: uid('style'),
      title: cleanTitle,
      excerpt: cleanExcerpt.slice(0, 800),
      createdAt: Date.now(),
    };
    const next = [created, ...get().styleSamples];
    saveStorage(STORAGE_KEYS.STYLE_SAMPLES, next);
    saveStorage(STORAGE_KEYS.ACTIVE_STYLE_SAMPLE, created.id);
    set({ styleSamples: next, activeStyleSampleId: created.id });
    get().showToast(`已保存并启用文风样本「${created.title}」`);
  },

  deleteStyleSample: (id) => {
    const next = get().styleSamples.filter((s) => s.id !== id);
    const nextActive = get().activeStyleSampleId === id ? null : get().activeStyleSampleId;
    saveStorage(STORAGE_KEYS.STYLE_SAMPLES, next);
    saveStorage(STORAGE_KEYS.ACTIVE_STYLE_SAMPLE, nextActive);
    set({ styleSamples: next, activeStyleSampleId: nextActive });
    get().showToast('已删除该文风样本');
  },

  setSponsoredBrief: (patch) => {
    set((s) => ({ sponsoredBrief: { ...s.sponsoredBrief, ...patch } }));
  },

  toggleDirectEdit: (force) => {
    const next = typeof force === 'boolean' ? force : !get().directEdit;
    set({ directEdit: next });
    if (next) {
      get().showToast('已开启纸面直接编辑，点击右侧标题或正文即可修改');
    }
  },

  setActiveSubTab: (activeSubTab) => set({ activeSubTab }),
  openSettingsSection: (settingsSection) => set({ activeSubTab: 'settings', settingsSection }),
  setMobileTab: (mobileTab) => set({ mobileTab }),
  setApiModalOpen: (apiModalOpen) =>
    set((s) => ({
      apiModalOpen: false,
      activeSubTab: apiModalOpen ? 'settings' : s.activeSubTab,
      settingsSection: apiModalOpen ? 'api' : s.settingsSection,
    })),
  setHistoryDrawerOpen: (historyDrawerOpen) => set({ historyDrawerOpen }),

  showToast: (message, isError = false) => {
    toastSeq += 1;
    set({ toast: { id: toastSeq, message, isError } });
  },

  clearToast: () => set({ toast: null }),

  selectTitle: (idx) => {
    const next = { ...get().draft, selectedTitleIdx: idx };
    persistDraft(next);
    set({ draft: next });
  },

  updateTitle: (idx, value) => {
    const draft = get().draft;
    const titles = [...draft.titles];
    titles[idx] = value;
    const next = { ...draft, titles };
    persistDraft(next);
    set({ draft: next });
  },

  updateSummary: (value) => {
    const next = { ...get().draft, summary: value };
    persistDraft(next);
    set({ draft: next });
  },

  updateArticle: (value) => {
    const next = { ...get().draft, article: value };
    persistDraft(next);
    set({ draft: next });
  },

  batchAdaptDraftToPlatforms: (targetPlatforms) => {
    const { draft, platform, history } = get();
    const targets = [...new Set(targetPlatforms)].filter((p) => p !== platform);
    if (targets.length === 0) {
      get().showToast('请至少选择 1 个其他目标平台', true);
      return 0;
    }

    const generated: Draft[] = targets.map((pid, idx) => {
      const targetSpec = getPlatformSpec(pid);
      const adapted = adaptDraftLocally(draft, pid);
      const normalizedPrompts = targetSpec.imageSlots.map((slot, sIdx) => {
        const src = adapted.imagePrompts[sIdx];
        return {
          label: src?.label || slot.label,
          aspectRatio: src?.aspectRatio || slot.aspectRatio,
          width: src?.width || slot.width,
          height: src?.height || slot.height,
          isCustomSize: false,
          text: src?.text || `Editorial cat visual for ${targetSpec.name}, ${slot.styleHint}`,
          imageUrl: draft.imagePrompts[sIdx]?.imageUrl,
        };
      });
      return {
        ...createDraftFromContent(
          { ...adapted, imagePrompts: normalizedPrompts },
          {
            topic: draft.topic,
            tone: draft.tone,
            platform: pid,
            source: `矩阵批量转写（${getPlatformSpec(platform).shortName} → ${targetSpec.shortName}）`,
          },
        ),
        id: uid(`mtx${idx}`),
        createdAt: Date.now() + idx,
      };
    });

    const nextHistory = [
      ...generated,
      draft,
      ...history.filter((h) => h.id !== draft.id && !generated.some((g) => g.id === h.id)),
    ].slice(0, HISTORY_LIMIT);
    persistHistory(nextHistory);
    set({ history: nextHistory, historyDrawerOpen: true });
    get().showToast(`已一键生成 ${generated.length} 个平台矩阵版本并归档至历史稿件`);
    return generated.length;
  },

  cancelGenerate: () => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    set({ isGenerating: false });
    get().showToast('已取消本次生成');
  },

  generateDraft: async () => {
    const {
      api,
      platform,
      topic,
      tone,
      activeToneOptionId,
      platformTones,
      wordCount,
      angle,
      history,
      catProfiles,
      activeCatId,
      coStarCatIds,
      narrativeArc,
      useWinningFormula,
      schedule,
      styleSamples,
      activeStyleSampleId,
      sponsoredBrief,
    } = get();
    const spec = getPlatformSpec(platform);
    const activeToneOpt = (platformTones[platform] || []).find((t) => t.id === activeToneOptionId);
    const activeCat = activeCatId ? catProfiles.find((c) => c.id === activeCatId) || null : null;
    const coCats = activeCat
      ? catProfiles.filter((c) => c.id !== activeCat.id && coStarCatIds.includes(c.id))
      : [];
    const activeStyle = activeStyleSampleId ? styleSamples.find((s) => s.id === activeStyleSampleId) || null : null;
    const winningFormulaNote = useWinningFormula
      ? extractPersonalWinningFormula(schedule).promptNote
      : undefined;
    const params = {
      platform,
      topic,
      tone,
      toneLabel: activeToneOpt?.label,
      wordCount,
      angle,
      catProfile: activeCat,
      coCats,
      narrativeArc,
      winningFormulaNote,
      styleSample: activeStyle,
      sponsoredBrief: sponsoredBrief.enabled ? sponsoredBrief : null,
    };

    const commitDraft = (content: DraftContent, source: string) => {
      const normalizedPrompts = spec.imageSlots.map((slot, idx) => {
        const src = content.imagePrompts[idx];
        const baseText = src?.text || `Editorial cat visual for ${spec.name}, ${slot.styleHint}`;
        const promptText = applyCatVisualToPrompt(baseText, activeCat?.visualPrompt);
        return {
          label: src?.label || slot.label,
          aspectRatio: src?.aspectRatio || slot.aspectRatio,
          width: src?.width || slot.width,
          height: src?.height || slot.height,
          isCustomSize: false,
          text: promptText,
          imageUrl: src?.imageUrl,
        };
      });
      const nextDraft = createDraftFromContent(
        { ...content, imagePrompts: normalizedPrompts },
        { topic: topic.trim() || '科学养猫日常避坑', tone, platform, source },
      );
      const nextHistory = [nextDraft, ...history.filter((h) => h.id !== nextDraft.id)].slice(0, HISTORY_LIMIT);
      persistDraft(nextDraft);
      persistHistory(nextHistory);

      const curScheduleId = get().activeScheduleId;
      let nextSchedule = get().schedule;
      if (curScheduleId) {
        nextSchedule = nextSchedule.map((item) =>
          item.id === curScheduleId
            ? {
                ...item,
                status: item.status === 'published' ? 'published' : ('drafted' as ScheduleStatus),
                draftId: nextDraft.id,
                platform,
                tone,
                topic: nextDraft.topic,
              }
            : item,
        );
        saveStorage(STORAGE_KEYS.SCHEDULE, nextSchedule);
      }

      set({
        draft: nextDraft,
        history: nextHistory,
        schedule: nextSchedule,
        optimizationStack: [],
        previousDraftSnapshot: null,
        imageLoading: {},
        imageErrors: {},
        directEdit: false,
      });
    };

    if (!isApiReady(api)) {
      const content = generateZeroKeyDraft(params);
      commitDraft(content, '零密钥即时引擎');
      set({ textError: null });
      get().showToast(`已生成【${spec.name}】全案与配图提示词`);
      return;
    }

    if (activeAbortController) activeAbortController.abort();
    const ctrl = new AbortController();
    activeAbortController = ctrl;
    set({ isGenerating: true, textError: null });

    try {
      const content = await chatGenerate(api, buildSystemPrompt(platform), buildMasterPrompt(params), {
        signal: ctrl.signal,
        timeoutMs: CHAT_TIMEOUT_MS,
        onUsage: (u) =>
          get().recordModelUsage({
            model: u.model,
            kind: 'text',
            promptTokens: u.promptTokens,
            completionTokens: u.completionTokens,
            imageTokens: 0,
            totalTokens: u.totalTokens,
            detail: `生成${spec.shortName}内容`,
          }),
      });
      commitDraft(content, `${api.model || DEFAULT_TEXT_MODEL} 实时生成`);
      get().showToast(`【${spec.name}】全案生成成功`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const fallback = generateZeroKeyDraft(params);
      commitDraft(fallback, '已自动回退至零密钥引擎');

      const curModel = api.model.trim() || DEFAULT_TEXT_MODEL;
      const errMsg = err instanceof Error ? err.message : String(err);

      let candidates: string[] | undefined;
      if (isModelError(err)) {
        const catalog = await get().discoverModels();
        if (catalog && !catalog.all.includes(curModel) && catalog.text.length) {
          candidates = catalog.text.slice(0, 8);
        }
      }

      set({
        textError: {
          message: candidates
            ? `文本模型「${curModel}」不可用（${errMsg}）`
            : `自定义 API 请求失败：${errMsg}`,
          candidates,
        },
      });
      get().showToast('API 请求失败，已回退零密钥引擎', true);
    } finally {
      if (activeAbortController === ctrl) activeAbortController = null;
      set({ isGenerating: false });
    }
  },

  switchTextModelAndRetry: async (model) => {
    const nextApi = { ...get().api, model };
    saveStorage(STORAGE_KEYS.API, nextApi);
    set({ api: nextApi, textError: null });
    await get().generateDraft();
  },

  applyGeneratedContentAsDraft: (content, meta) => {
    const { platform, tone, history } = get();
    const spec = getPlatformSpec(platform);
    const nextDraft = createDraftFromContent(content, {
      topic: meta.topic.trim() || '猫宠垂类专题',
      tone: meta.tone ?? tone,
      platform,
      source: meta.source,
    });
    const nextHistory = [nextDraft, ...history.filter((h) => h.id !== nextDraft.id)].slice(0, HISTORY_LIMIT);
    persistDraft(nextDraft);
    persistHistory(nextHistory);
    set({
      draft: nextDraft,
      topic: nextDraft.topic,
      tone: nextDraft.tone,
      history: nextHistory,
      optimizationStack: [],
      previousDraftSnapshot: null,
      directEdit: false,
      imageLoading: {},
      imageErrors: {},
    });
    get().showToast(`已生成【${spec.name}】稿件并同步至右侧预览`);
  },

  adaptCurrentDraftToPlatform: async (targetPlatform) => {
    const { draft, api, history, geminiImageOpts } = get();
    const spec = getPlatformSpec(targetPlatform);
    saveStorage(STORAGE_KEYS.PLATFORM, targetPlatform);

    const hasTransparentSlot = spec.imageSlots.some((s) => s.recommendedBackground === 'TRANSPARENT');
    const nextBg = hasTransparentSlot
      ? 'TRANSPARENT'
      : geminiImageOpts.background === 'TRANSPARENT'
        ? 'AUTO'
        : geminiImageOpts.background;

    const commitAdapted = (content: DraftContent, source: string) => {
      const normalizedPrompts = spec.imageSlots.map((slot, idx) => {
        const src = content.imagePrompts[idx];
        return {
          label: src?.label || slot.label,
          aspectRatio: src?.aspectRatio || slot.aspectRatio,
          width: src?.width || slot.width,
          height: src?.height || slot.height,
          isCustomSize: false,
          text: src?.text || `Editorial cat visual for ${spec.name}, ${slot.styleHint}`,
        };
      });
      const nextDraft = createDraftFromContent(
        { ...content, imagePrompts: normalizedPrompts },
        { topic: draft.topic, tone: draft.tone, platform: targetPlatform, source },
      );
      const baseHistory = history.some((h) => h.id === draft.id) ? history : [draft, ...history];
      const nextHistory = [nextDraft, ...baseHistory.filter((h) => h.id !== nextDraft.id)].slice(0, HISTORY_LIMIT);
      persistDraft(nextDraft);
      persistHistory(nextHistory);
      set({
        platform: targetPlatform,
        wordCount: spec.defaultWordCount,
        draft: nextDraft,
        history: nextHistory,
        geminiImageOpts: { ...geminiImageOpts, background: nextBg },
        directEdit: false,
        imageLoading: {},
        imageErrors: {},
      });
    };

    if (!isApiReady(api)) {
      const adapted = adaptDraftLocally(draft, targetPlatform);
      commitAdapted(adapted, `一稿多发 · 转写为${spec.name}`);
      get().showToast(`已将当前稿件转写为「${spec.name}」版本（原稿已留存历史）`);
      return;
    }

    set({ isAdapting: true });
    try {
      const adapted = await chatGenerate(api, buildSystemPrompt(targetPlatform), buildAdaptUserPrompt(draft, targetPlatform), {
        timeoutMs: CHAT_TIMEOUT_MS,
      });
      commitAdapted(adapted, `${api.model || DEFAULT_TEXT_MODEL} 转写为${spec.name}`);
      get().showToast(`已通过 AI 将稿件转写为「${spec.name}」版本`);
    } catch {
      const adapted = adaptDraftLocally(draft, targetPlatform);
      commitAdapted(adapted, `本地回退 · 转写为${spec.name}`);
      get().showToast(`AI 转写失败，已自动使用本地引擎转写为「${spec.name}」`);
    } finally {
      set({ isAdapting: false });
    }
  },

  regenerateTitles: async () => {
    const { api, draft, topic, tone, titleSeed, optimizationStack } = get();
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextStack = [...optimizationStack, snapshot].slice(-12);

    if (!isApiReady(api)) {
      const nextTitles = generateAltTitles(topic || draft.topic, tone, titleSeed);
      const nextDraft = { ...draft, titles: nextTitles, selectedTitleIdx: 0 };
      persistDraft(nextDraft);
      set({
        draft: nextDraft,
        titleSeed: titleSeed + 1,
        optimizationStack: nextStack,
        previousDraftSnapshot: nextStack[0],
      });
      get().showToast('已换一批爆款标题');
      return;
    }

    set({ isRefreshingTitles: true });
    try {
      const nextTitles = await chatRegenerateTitles(api, topic || draft.topic, draft.summary, {
        timeoutMs: CHAT_TIMEOUT_MS,
      });
      const nextDraft = { ...draft, titles: nextTitles, selectedTitleIdx: 0 };
      persistDraft(nextDraft);
      set({ draft: nextDraft, optimizationStack: nextStack, previousDraftSnapshot: nextStack[0] });
      get().showToast('AI 已重新生成 3 个备选标题');
    } catch {
      const nextTitles = generateAltTitles(topic || draft.topic, tone, titleSeed);
      const nextDraft = { ...draft, titles: nextTitles, selectedTitleIdx: 0 };
      persistDraft(nextDraft);
      set({
        draft: nextDraft,
        titleSeed: titleSeed + 1,
        optimizationStack: nextStack,
        previousDraftSnapshot: nextStack[0],
      });
      get().showToast('接口异常，已用本地引擎换一批标题', true);
    } finally {
      set({ isRefreshingTitles: false });
    }
  },

  polishArticle: async (mode) => {
    const { api, draft, optimizationStack } = get();
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextStack = [...optimizationStack, snapshot].slice(-12);
    const meta = POLISH_META[mode];

    if (!isApiReady(api)) {
      const nextArticle = polishArticleLocally(draft.article, mode);
      const nextDraft = { ...draft, article: nextArticle };
      persistDraft(nextDraft);
      set({
        draft: nextDraft,
        optimizationStack: nextStack,
        previousDraftSnapshot: nextStack[0],
        directEdit: false,
      });
      get().showToast(`已按「${meta.label}」完成本地润色`);
      return;
    }

    set({ isPolishing: true });
    try {
      const rewritten = await chatPolishArticle(api, draft.article, meta.instruction, {
        timeoutMs: CHAT_TIMEOUT_MS,
      });
      const nextDraft = { ...draft, article: rewritten };
      persistDraft(nextDraft);
      set({
        draft: nextDraft,
        optimizationStack: nextStack,
        previousDraftSnapshot: nextStack[0],
        directEdit: false,
      });
      get().showToast(`AI 已按「${meta.label}」润色正文`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      get().showToast(`润色失败：${msg}`, true);
    } finally {
      set({ isPolishing: false });
    }
  },

  rewriteParagraph: (paragraphIndex, mode) => {
    const { draft, optimizationStack } = get();
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextArticle = rewriteSingleParagraphInArticle(draft.article, paragraphIndex, mode);
    if (nextArticle === draft.article) {
      get().showToast('该段落已是紧凑表达，无需重复改写');
      return;
    }
    const nextStack = [...optimizationStack, snapshot].slice(-12);
    const nextDraft = { ...draft, article: nextArticle };
    persistDraft(nextDraft);
    set({
      draft: nextDraft,
      optimizationStack: nextStack,
      previousDraftSnapshot: nextStack[0],
      directEdit: false,
    });
    const modeLabel = mode === 'roast' ? '加点槽点' : mode === 'warm' ? '加点温度' : '精简短句';
    get().showToast(`已完成第 ${paragraphIndex + 1} 段「${modeLabel}」局部精修（可撤销）`);
  },

  deaiArticle: async () => {
    const { api, draft, snippets, optimizationStack } = get();
    const beforeScore = detectAiFlavor(draft.article).riskScore;
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextStack = [...optimizationStack, snapshot].slice(-12);
    const catProfile = snippets.find((s) => s.category === 'profile')?.content;

    if (!isApiReady(api)) {
      const { result, changesCount } = humanizeArticleLocally(draft.article, catProfile);
      const afterScore = detectAiFlavor(result).riskScore;
      const nextDraft = { ...draft, article: result };
      persistDraft(nextDraft);
      set({
        draft: nextDraft,
        optimizationStack: nextStack,
        previousDraftSnapshot: nextStack[0],
        directEdit: false,
      });
      get().showToast(
        changesCount > 0
          ? `已去 AI 味（风险指数 ${beforeScore} → ${afterScore}，可撤销）`
          : `当前正文已较自然（风险指数 ${afterScore}）`,
      );
      return;
    }

    set({ isPolishing: true });
    try {
      const profileHint = catProfile ? `\n5. 如契合语境，可自然融入自家猫咪信息：${catProfile}` : '';
      const rewritten = await chatPolishArticle(api, draft.article, `${DEAI_LLM_INSTRUCTION}${profileHint}`, {
        timeoutMs: CHAT_TIMEOUT_MS,
        onUsage: (u) =>
          get().recordModelUsage({
            model: u.model,
            kind: 'text',
            promptTokens: u.promptTokens,
            completionTokens: u.completionTokens,
            imageTokens: 0,
            totalTokens: u.totalTokens,
            detail: '一键去 AI 味改写',
          }),
      });
      const afterScore = detectAiFlavor(rewritten).riskScore;
      const nextDraft = { ...draft, article: rewritten };
      persistDraft(nextDraft);
      set({
        draft: nextDraft,
        optimizationStack: nextStack,
        previousDraftSnapshot: nextStack[0],
        directEdit: false,
      });
      get().showToast(`AI 去味完成（风险指数 ${beforeScore} → ${afterScore}，可撤销）`);
    } catch {
      const { result } = humanizeArticleLocally(draft.article, catProfile);
      const afterScore = detectAiFlavor(result).riskScore;
      const nextDraft = { ...draft, article: result };
      persistDraft(nextDraft);
      set({
        draft: nextDraft,
        optimizationStack: nextStack,
        previousDraftSnapshot: nextStack[0],
        directEdit: false,
      });
      get().showToast(`API 失败，已使用本地引擎去 AI 味（${beforeScore} → ${afterScore}）`);
    } finally {
      set({ isPolishing: false });
    }
  },

  autoSplitParagraphs: () => {
    const { draft, optimizationStack } = get();
    const { result, splitCount } = splitLongParagraphs(draft.article, 120);
    if (splitCount === 0) {
      get().showToast('当前段落长度均已适合手机阅读，无需拆分');
      return;
    }
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextStack = [...optimizationStack, snapshot].slice(-12);
    const nextDraft = { ...draft, article: result };
    persistDraft(nextDraft);
    set({
      draft: nextDraft,
      optimizationStack: nextStack,
      previousDraftSnapshot: nextStack[0],
      directEdit: false,
    });
    get().showToast(`已自动拆分 ${splitCount} 个长段落`);
  },

  injectEmotionBoost: (kind) => {
    const { draft, topic, optimizationStack } = get();
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextStack = [...optimizationStack, snapshot].slice(-12);
    const nextArticle = injectEmotionBlock(draft.article, kind, topic || draft.titles[draft.selectedTitleIdx] || '');
    const nextDraft = { ...draft, article: nextArticle };
    persistDraft(nextDraft);
    set({
      draft: nextDraft,
      optimizationStack: nextStack,
      previousDraftSnapshot: nextStack[0],
      directEdit: false,
    });
    const labelMap: Record<EmotionBoostKind, string> = {
      warm: '治愈温度段落',
      roast: '真实槽点反差段',
      comment: '评论区互动问句',
    };
    get().showToast(`已注入${labelMap[kind]}（可在改动对比中查看或撤销）`);
  },

  autoDesensitize: () => {
    const { draft, optimizationStack } = get();
    let total = 0;
    const nextTitles = draft.titles.map((t) => {
      const r = desensitizeText(t);
      total += r.replacedCount;
      return r.result;
    });
    const artRes = desensitizeText(draft.article);
    total += artRes.replacedCount;

    if (total === 0) {
      get().showToast('未检测到广告法极限词');
      return;
    }
    const snapshot = { titles: [...draft.titles], article: draft.article };
    const nextStack = [...optimizationStack, snapshot].slice(-12);
    const nextDraft = { ...draft, titles: nextTitles, article: artRes.result };
    persistDraft(nextDraft);
    set({
      draft: nextDraft,
      optimizationStack: nextStack,
      previousDraftSnapshot: nextStack[0],
      directEdit: false,
    });
    get().showToast(`已合规替换 ${total} 处敏感极限词`);
  },

  undoStepOptimization: () => {
    const { optimizationStack, previousDraftSnapshot, draft } = get();
    if (optimizationStack.length === 0) {
      if (previousDraftSnapshot) get().undoLastOptimization();
      return;
    }
    const target = optimizationStack[optimizationStack.length - 1];
    const remaining = optimizationStack.slice(0, -1);
    const nextDraft = { ...draft, titles: target.titles, article: target.article };
    persistDraft(nextDraft);
    set({
      draft: nextDraft,
      optimizationStack: remaining,
      previousDraftSnapshot: remaining[0] ?? null,
      directEdit: false,
    });
    get().showToast(
      remaining.length > 0 ? `已撤销上一步优化（还可继续撤销 ${remaining.length} 步）` : '已撤销至初始原稿',
    );
  },

  undoLastOptimization: () => {
    const { optimizationStack, previousDraftSnapshot, draft } = get();
    const baseline = optimizationStack[0] || previousDraftSnapshot;
    if (!baseline) return;
    const nextDraft = {
      ...draft,
      titles: baseline.titles,
      article: baseline.article,
    };
    persistDraft(nextDraft);
    set({
      draft: nextDraft,
      optimizationStack: [],
      previousDraftSnapshot: null,
      directEdit: false,
    });
    get().showToast(optimizationStack.length > 1 ? `已一次性还原 ${optimizationStack.length} 步优化至初稿` : '已撤销上一次优化');
  },

  discoverModels: async (overrideApi) => {
    const target = overrideApi ?? get().api;
    if (!target.key.trim()) return null;
    try {
      const ids = await fetchModels(target);
      const catalog = classifyModels(ids);
      set({ models: catalog });
      return catalog;
    } catch {
      return null;
    }
  },

  setGeminiImageOpts: (patch) =>
    set((s) => ({ geminiImageOpts: { ...s.geminiImageOpts, ...patch } })),

  addReferenceImage: (dataUrl) => {
    const cur = get().referenceImages;
    if (cur.length >= 4) {
      get().showToast('最多添加 4 张主角参考图，可先移除旧图', true);
      return;
    }
    set({ referenceImages: [...cur, dataUrl] });
    get().showToast(`已添加主角参考图（${cur.length + 1}/4），生图时将自动保持猫咪外观一致`);
  },

  removeReferenceImage: (idx) => {
    set((s) => ({ referenceImages: s.referenceImages.filter((_, i) => i !== idx) }));
  },

  clearReferenceImages: () => {
    set({ referenceImages: [] });
    get().showToast('已清空主角参考图');
  },

  generateImageForPrompt: async (idx) => {
    const { draft, api, geminiImageOpts, referenceImages } = get();
    const item = draft.imagePrompts[idx];
    if (!item) return;

    const model = api.imageModel.trim() || DEFAULT_IMAGE_MODEL;
    const useGeminiNative = isGeminiNanoBananaModel(model);

    if (!useGeminiNative && !api.key.trim()) {
      set((s) => ({ imageErrors: { ...s.imageErrors, [idx]: { type: 'NO_KEY' } } }));
      get().showToast('请先在设置中配置 API Key，或点击「杂志封面」离线出图', true);
      return;
    }

    set((s) => {
      const nextErr = { ...s.imageErrors };
      delete nextErr[idx];
      return { imageLoading: { ...s.imageLoading, [idx]: true }, imageErrors: nextErr };
    });

    const isCover = idx === 0 || item.label.includes('封面');
    const size = isCover ? '1792x1024' : '1024x1024';

    try {
      let imageUrl: string;
      if (useGeminiNative) {
        const spec = getPlatformSpec(get().platform);
        const slot = spec.imageSlots[idx];
        const aspectRatio = item.aspectRatio || slot?.aspectRatio || inferGeminiAspectRatio(item.label, idx);
        const background =
          geminiImageOpts.background === 'AUTO' && slot?.recommendedBackground
            ? slot.recommendedBackground
            : geminiImageOpts.background;
        const parsedRefs = referenceImages
          .map(parseDataUrlToInlineData)
          .filter((x): x is NonNullable<typeof x> => Boolean(x));
        const res = await generateGeminiImage({
          prompt: item.text,
          aspectRatio,
          imageSize: geminiImageOpts.imageSize,
          background,
          thinkingLevel: geminiImageOpts.thinkingLevel,
          referenceImages: parsedRefs.length ? parsedRefs : undefined,
          apiKey: api.key.trim() || undefined,
          baseUrl: api.endpoint.includes('apiz.ai') ? api.endpoint : undefined,
          timeoutMs: IMAGE_TIMEOUT_MS,
        });
        imageUrl = res.imageUrl;
        const parsed = parseGeminiUsageMetadata(res.usageMetadata, geminiImageOpts.imageSize);
        get().recordModelUsage({
          model,
          kind: 'image',
          promptTokens: parsed.promptTokens,
          completionTokens: parsed.completionTokens,
          imageTokens: parsed.imageTokens,
          totalTokens: parsed.totalTokens,
          detail: `${item.label} · ${aspectRatio} · ${geminiImageOpts.imageSize}`,
        });
      } else {
        imageUrl = await generateImage(api, item.text, size, { timeoutMs: IMAGE_TIMEOUT_MS });
        get().recordModelUsage({
          model,
          kind: 'image',
          promptTokens: 0,
          completionTokens: 0,
          imageTokens: 1120,
          totalTokens: 1120,
          detail: `${item.label} · ${size}`,
        });
      }
      const curDraft = get().draft;
      const prompts = curDraft.imagePrompts.map((p, i) => (i === idx ? { ...p, imageUrl } : p));
      const nextDraft = { ...curDraft, imagePrompts: prompts };
      persistDraft(nextDraft);
      set({ draft: nextDraft });
      get().showToast(`「${item.label}」生成成功`);
    } catch (err) {
      if (err instanceof GeminiImageClientError && err.code === 'MISSING_API_KEY') {
        set((s) => ({ imageErrors: { ...s.imageErrors, [idx]: { type: 'NO_KEY' } } }));
        get().showToast('未检测到 APIZ_API_KEY，请在 .env 或设置页配置', true);
        return;
      }
      const errMsg = err instanceof Error ? err.message : String(err);
      let imgErr: ImageError = { type: 'ERROR', message: `生成失败 (${errMsg})` };
      if (err instanceof ApiError && isModelError(err)) {
        const catalog = await get().discoverModels();
        if (catalog && catalog.all.length) {
          if (catalog.image.length === 0) {
            const preview = catalog.all.slice(0, 6).join(', ') + (catalog.all.length > 6 ? ' 等' : '');
            imgErr = {
              type: 'NO_IMAGE_MODEL',
              message: `当前令牌分组暂未开通生图模型（可用模型：${preview}），可点击「复制提示词」发给对话助手直接出图。`,
            };
          } else if (!catalog.all.includes(model)) {
            imgErr = {
              type: 'MODEL_MISMATCH',
              message: `当前生图模型「${model}」不可用，点击下方模型一键切换并重试：`,
              candidates: catalog.image.slice(0, 6),
            };
          }
        }
      }
      set((s) => ({ imageErrors: { ...s.imageErrors, [idx]: imgErr } }));
      get().showToast(`图片生成失败：${errMsg}`, true);
    } finally {
      set((s) => ({ imageLoading: { ...s.imageLoading, [idx]: false } }));
    }
  },

  upscaleImageForPrompt: async (idx, targetSize = '2K') => {
    const { draft, api } = get();
    const item = draft.imagePrompts[idx];
    if (!item?.imageUrl) return;
    const inline = parseDataUrlToInlineData(item.imageUrl);
    if (!inline) {
      get().showToast('仅支持对本地/AI 生成的 Data URL 图片执行超分放大', true);
      return;
    }

    set((s) => {
      const nextErr = { ...s.imageErrors };
      delete nextErr[idx];
      return { imageLoading: { ...s.imageLoading, [idx]: true }, imageErrors: nextErr };
    });

    try {
      const res = await generateGeminiImage({
        task: 'UPSCALE',
        imageSize: targetSize,
        referenceImages: [inline],
        apiKey: api.key.trim() || undefined,
        baseUrl: api.endpoint.includes('apiz.ai') ? api.endpoint : undefined,
        timeoutMs: IMAGE_TIMEOUT_MS,
      });
      const parsed = parseGeminiUsageMetadata(res.usageMetadata, targetSize);
      get().recordModelUsage({
        model: DEFAULT_IMAGE_MODEL,
        kind: 'image',
        promptTokens: parsed.promptTokens,
        completionTokens: parsed.completionTokens,
        imageTokens: parsed.imageTokens,
        totalTokens: parsed.totalTokens,
        detail: `超分放大 · ${targetSize}`,
      });
      const curDraft = get().draft;
      const prompts = curDraft.imagePrompts.map((p, i) => (i === idx ? { ...p, imageUrl: res.imageUrl } : p));
      const nextDraft = { ...curDraft, imagePrompts: prompts };
      persistDraft(nextDraft);
      set({ draft: nextDraft });
      get().showToast(`「${item.label}」已完成 ${targetSize} 高清超分`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set((s) => ({ imageErrors: { ...s.imageErrors, [idx]: { type: 'ERROR', message: `超分失败 (${msg})` } } }));
      get().showToast(`超分失败：${msg}`, true);
    } finally {
      set((s) => ({ imageLoading: { ...s.imageLoading, [idx]: false } }));
    }
  },

  generateAllMissingImages: async () => {
    if (get().isBatchGeneratingImages) return;
    const missingIdxs = get()
      .draft.imagePrompts.map((p, idx) => (p.imageUrl ? -1 : idx))
      .filter((idx) => idx >= 0);

    if (missingIdxs.length === 0) {
      get().showToast('当前全部配图均已生成');
      return;
    }

    set({ isBatchGeneratingImages: true });
    let okCount = 0;
    try {
      for (const idx of missingIdxs) {
        await get().generateImageForPrompt(idx);
        if (get().draft.imagePrompts[idx]?.imageUrl) okCount += 1;
        if (get().imageErrors[idx]?.type === 'NO_KEY') break;
      }
      if (okCount > 0) {
        get().showToast(`批量出图完成（成功 ${okCount}/${missingIdxs.length} 张）`);
      }
    } finally {
      set({ isBatchGeneratingImages: false });
    }
  },

  switchImageModelAndRetry: async (idx, model) => {
    const nextApi = { ...get().api, imageModel: model };
    saveStorage(STORAGE_KEYS.API, nextApi);
    set({ api: nextApi });
    await get().generateImageForPrompt(idx);
  },

  setLocalImageForPrompt: (idx, dataUrl, toastText) => {
    const curDraft = get().draft;
    if (!curDraft.imagePrompts[idx]) return;
    const prompts = curDraft.imagePrompts.map((p, i) =>
      i === idx ? { ...p, imageUrl: dataUrl, originalImageUrl: undefined } : p,
    );
    const nextDraft = { ...curDraft, imagePrompts: prompts };
    persistDraft(nextDraft);
    set((s) => {
      const nextErrors = { ...s.imageErrors };
      delete nextErrors[idx];
      return { draft: nextDraft, imageErrors: nextErrors };
    });
    get().showToast(toastText || `已上传「${curDraft.imagePrompts[idx].label}」`);
  },

  applyImageOverlay: (idx, composedDataUrl) => {
    const curDraft = get().draft;
    const target = curDraft.imagePrompts[idx];
    if (!target?.imageUrl) return;
    const originalImageUrl = target.originalImageUrl || target.imageUrl;
    const prompts = curDraft.imagePrompts.map((p, i) =>
      i === idx ? { ...p, originalImageUrl, imageUrl: composedDataUrl } : p,
    );
    const nextDraft = { ...curDraft, imagePrompts: prompts };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
    get().showToast(`已为「${target.label}」叠加杂志大字成品图（可随时还原原图）`);
  },

  restoreOriginalImage: (idx) => {
    const curDraft = get().draft;
    const target = curDraft.imagePrompts[idx];
    if (!target?.originalImageUrl) return;
    const prompts = curDraft.imagePrompts.map((p, i) =>
      i === idx ? { ...p, imageUrl: p.originalImageUrl, originalImageUrl: undefined } : p,
    );
    const nextDraft = { ...curDraft, imagePrompts: prompts };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
    get().showToast('已还原无字原图');
  },

  updateImagePrompt: (idx, text) => {
    const curDraft = get().draft;
    if (!curDraft.imagePrompts[idx]) return;
    const prompts = curDraft.imagePrompts.map((p, i) => (i === idx ? { ...p, text } : p));
    const nextDraft = { ...curDraft, imagePrompts: prompts };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
  },

  updateImageAspectRatio: (idx, aspectRatio) => {
    const curDraft = get().draft;
    if (!curDraft.imagePrompts[idx]) return;
    const prompts = curDraft.imagePrompts.map((p, i) =>
      i === idx ? { ...p, aspectRatio, isCustomSize: true } : p,
    );
    const nextDraft = { ...curDraft, imagePrompts: prompts };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
  },

  updateImageSizeSpec: (idx, sizeSpec) => {
    const curDraft = get().draft;
    if (!curDraft.imagePrompts[idx]) return;
    const prompts = curDraft.imagePrompts.map((p, i) =>
      i === idx
        ? {
            ...p,
            aspectRatio: sizeSpec.aspectRatio,
            width: Math.max(240, Math.min(4096, Math.round(sizeSpec.width))),
            height: Math.max(240, Math.min(4096, Math.round(sizeSpec.height))),
            isCustomSize: sizeSpec.isCustomSize ?? true,
          }
        : p,
    );
    const nextDraft = { ...curDraft, imagePrompts: prompts };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
  },

  resetImageSizeSpecs: (idx) => {
    const { draft, platform } = get();
    const spec = getPlatformSpec(platform);
    const prompts = draft.imagePrompts.map((p, i) => {
      if (typeof idx === 'number' && i !== idx) return p;
      const slot = spec.imageSlots[i] || spec.imageSlots[0];
      return {
        ...p,
        aspectRatio: slot.aspectRatio,
        width: slot.width,
        height: slot.height,
        isCustomSize: false,
      };
    });
    const nextDraft = { ...draft, imagePrompts: prompts };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
    get().showToast(typeof idx === 'number' ? '已恢复该图平台推荐尺寸' : `已全部恢复「${spec.name}」推荐尺寸`);
  },

  removeImageForPrompt: (idx) => {
    const curDraft = get().draft;
    if (!curDraft.imagePrompts[idx]) return;
    const prompts = curDraft.imagePrompts.map((p, i) => (i === idx ? { label: p.label, text: p.text } : p));
    const tokenPattern = new RegExp(`\\n*!\\[[^\\]]*\\]\\(${IMG_TOKEN_PREFIX}${idx}\\)\\n*`, 'g');
    const cleanedArticle = curDraft.article.replace(tokenPattern, '\n\n').trim();
    const nextDraft = { ...curDraft, imagePrompts: prompts, article: cleanedArticle };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
    get().showToast('已移除图片');
  },

  insertImageToArticle: (idx) => {
    const { draft } = get();
    const item = draft.imagePrompts[idx];
    if (!item?.imageUrl) return;

    const tokenRef = `${IMG_TOKEN_PREFIX}${idx}`;
    if (draft.article.includes(tokenRef)) {
      get().showToast('该图片已在正文中');
      return;
    }

    const mdToken = `![${item.label}](${tokenRef})`;
    let nextArticle = draft.article;
    if (idx === 0) {
      nextArticle = `${mdToken}\n\n${nextArticle}`;
    } else {
      const headings = [...nextArticle.matchAll(/^## .+$/gm)];
      if (headings.length >= idx) {
        const target = headings[idx - 1];
        const pos = (target.index ?? 0) + target[0].length;
        nextArticle = `${nextArticle.slice(0, pos)}\n\n${mdToken}${nextArticle.slice(pos)}`;
      } else {
        nextArticle = `${nextArticle}\n\n${mdToken}`;
      }
    }

    const nextDraft = { ...draft, article: nextArticle };
    persistDraft(nextDraft);
    set({ draft: nextDraft });
    get().showToast('已插入正文并同步至右侧预览');
  },

  insertAllImagesToArticle: () => {
    const { draft } = get();
    const readyIdxs = draft.imagePrompts
      .map((p, idx) => (p.imageUrl && !draft.article.includes(`${IMG_TOKEN_PREFIX}${idx}`) ? idx : -1))
      .filter((idx) => idx >= 0);

    if (readyIdxs.length === 0) {
      get().showToast('所有已生成图片均已在正文中');
      return;
    }

    for (const idx of readyIdxs) {
      get().insertImageToArticle(idx);
    }
    get().showToast(`已将 ${readyIdxs.length} 张配图全部插入正文`);
  },

  loadFromHistory: (id) => {
    const found = get().history.find((h) => h.id === id);
    if (!found) return;
    const targetPlatform = found.platform ?? DEFAULT_PLATFORM;
    const spec = getPlatformSpec(targetPlatform);
    saveStorage(STORAGE_KEYS.PLATFORM, targetPlatform);
    persistDraft(found);
    set({
      platform: targetPlatform,
      wordCount: spec.defaultWordCount,
      draft: found,
      tone: found.tone,
      topic: found.topic,
      directEdit: false,
      historyDrawerOpen: false,
      imageLoading: {},
      imageErrors: {},
    });
    get().showToast(`已载入【${spec.name}】历史稿件`);
  },

  deleteFromHistory: (id) => {
    const next = get().history.filter((h) => h.id !== id);
    persistHistory(next);
    set({ history: next });
  },

  clearHistory: () => {
    persistHistory([]);
    set({ history: [] });
    get().showToast('已清空历史记录');
  },

  getWorkspaceSnapshot: () => {
    const s = get();
    return {
      version: 1,
      updatedAt: Date.now(),
      draft: s.draft,
      history: s.history,
      profiles: s.profiles,
      activeProfileId: s.activeProfileId,
      savedTopics: s.savedTopics,
      checklist: s.checklist,
      schedule: s.schedule,
      snippets: s.snippets,
      catProfiles: s.catProfiles,
      activeCatId: s.activeCatId,
      coStarCatIds: s.coStarCatIds,
      narrativeArc: s.narrativeArc,
      useWinningFormula: s.useWinningFormula,
      styleSamples: s.styleSamples,
      activeStyleSampleId: s.activeStyleSampleId,
      douyinCard: s.douyinCard,
    };
  },

  applyWorkspaceSnapshot: (snapshot, sourceLabel = '备份文件') => {
    const profiles = snapshot.profiles?.length ? snapshot.profiles : DEFAULT_PROFILES;
    const activeProfile = profiles.find((p) => p.id === snapshot.activeProfileId) || profiles[0];
    const checklist = snapshot.checklist?.length ? snapshot.checklist : DEFAULT_CHECKLIST;
    const savedTopics = Array.isArray(snapshot.savedTopics) ? snapshot.savedTopics : [];
    const history = Array.isArray(snapshot.history) ? snapshot.history : [];
    const schedule = Array.isArray(snapshot.schedule) ? snapshot.schedule : get().schedule;
    const snippets = Array.isArray(snapshot.snippets) && snapshot.snippets.length ? snapshot.snippets : get().snippets;
    const catProfiles =
      Array.isArray(snapshot.catProfiles) && snapshot.catProfiles.length ? snapshot.catProfiles : get().catProfiles;
    const activeCatId =
      snapshot.activeCatId !== undefined ? snapshot.activeCatId : get().activeCatId;
    const coStarCatIds = Array.isArray(snapshot.coStarCatIds) ? snapshot.coStarCatIds : get().coStarCatIds;
    const narrativeArc = snapshot.narrativeArc || get().narrativeArc;
    const useWinningFormula =
      typeof snapshot.useWinningFormula === 'boolean' ? snapshot.useWinningFormula : get().useWinningFormula;
    const styleSamples = Array.isArray(snapshot.styleSamples) ? snapshot.styleSamples : get().styleSamples;
    const activeStyleSampleId =
      snapshot.activeStyleSampleId !== undefined ? snapshot.activeStyleSampleId : get().activeStyleSampleId;
    const douyinCard = snapshot.douyinCard || get().douyinCard;

    persistDraft(snapshot.draft);
    persistHistory(history);
    saveStorage(STORAGE_KEYS.PROFILES, profiles);
    saveStorage(STORAGE_KEYS.ACTIVE_PROFILE, activeProfile.id);
    saveStorage(STORAGE_KEYS.ACCOUNT, activeProfile.name);
    saveStorage(STORAGE_KEYS.THEME, activeProfile.theme);
    saveStorage(STORAGE_KEYS.SAVED_TOPICS, savedTopics);
    saveStorage(STORAGE_KEYS.CHECKLIST, checklist);
    saveStorage(STORAGE_KEYS.SCHEDULE, schedule);
    saveStorage(STORAGE_KEYS.SNIPPETS, snippets);
    saveStorage(STORAGE_KEYS.CAT_PROFILES, catProfiles);
    saveStorage(STORAGE_KEYS.ACTIVE_CAT, activeCatId);
    saveStorage(STORAGE_KEYS.STYLE_SAMPLES, styleSamples);
    saveStorage(STORAGE_KEYS.ACTIVE_STYLE_SAMPLE, activeStyleSampleId);
    saveStorage(STORAGE_KEYS.DOUYIN_CARD, douyinCard);

    set({
      draft: snapshot.draft,
      tone: snapshot.draft.tone,
      topic: snapshot.draft.topic,
      history,
      profiles,
      activeProfileId: activeProfile.id,
      accountName: activeProfile.name,
      theme: activeProfile.theme,
      footerCta: activeProfile.footerCta,
      savedTopics,
      checklist,
      schedule,
      snippets,
      catProfiles,
      activeCatId,
      coStarCatIds,
      narrativeArc,
      useWinningFormula,
      styleSamples,
      activeStyleSampleId,
      douyinCard,
      directEdit: false,
      imageLoading: {},
      imageErrors: {},
    });
    get().showToast(`已从${sourceLabel}恢复工作台数据`);
  },

  toggleChecklistItem: (id) => {
    const next = get().checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
    saveStorage(STORAGE_KEYS.CHECKLIST, next);
    set({ checklist: next });
  },

  addChecklistItem: (text) => {
    const clean = text.trim();
    if (!clean) return;
    const next = [...get().checklist, { id: uid('chk'), text: clean, done: false }];
    saveStorage(STORAGE_KEYS.CHECKLIST, next);
    set({ checklist: next });
  },

  deleteChecklistItem: (id) => {
    const next = get().checklist.filter((c) => c.id !== id);
    saveStorage(STORAGE_KEYS.CHECKLIST, next);
    set({ checklist: next });
  },

  resetChecklist: () => {
    const next = get().checklist.map((c) => ({ ...c, done: false }));
    saveStorage(STORAGE_KEYS.CHECKLIST, next);
    set({ checklist: next });
    get().showToast('已重置发布清单');
  },

  saveApiConfig: (cfg) => {
    const normalized: ApiConfig = {
      enabled: cfg.enabled,
      endpoint: cfg.endpoint.trim() || DEFAULT_API.endpoint,
      key: cfg.key.trim(),
      model: cfg.model.trim() || DEFAULT_TEXT_MODEL,
      imageModel: cfg.imageModel.trim() || DEFAULT_IMAGE_MODEL,
      useProxy: Boolean(cfg.useProxy),
    };
    saveStorage(STORAGE_KEYS.API, normalized);
    set({ api: normalized, imageErrors: {}, textError: null, apiModalOpen: false });
    get().showToast('API 设置已保存');
  },

  clearApiKey: () => {
    const next = { ...get().api, key: '', enabled: false };
    saveStorage(STORAGE_KEYS.API, next);
    set({ api: next, imageErrors: {}, textError: null });
    get().showToast('已清空密钥，切换至零密钥模式');
  },

  resetApiConfig: () => {
    saveStorage(STORAGE_KEYS.API, DEFAULT_API);
    set({
      api: { ...DEFAULT_API },
      models: { all: [], text: [], image: [] },
      imageErrors: {},
      textError: null,
    });
    get().showToast('已恢复默认配置（零密钥模式）');
  },

  recordModelUsage: (entry) => {
    const rec: UsageRecord = {
      ...entry,
      id: uid('usg'),
      timestamp: Date.now(),
      estimatedCredits: estimateCredits({
        promptTokens: entry.promptTokens,
        completionTokens: entry.completionTokens,
        imageTokens: entry.imageTokens,
      }),
    };
    const next = [rec, ...get().usageRecords].slice(0, 100);
    saveStorage(STORAGE_KEYS.USAGE, next);
    set({ usageRecords: next, usageLastRefreshedAt: Date.now() });
  },

  refreshModelUsage: async (silent = false) => {
    if (get().isRefreshingUsage) return;
    set({ isRefreshingUsage: true });
    try {
      const latestRecords = loadStorage<UsageRecord[]>(STORAGE_KEYS.USAGE, get().usageRecords);
      const { api } = get();
      const quota = await fetchGatewayQuota({
        endpoint: api.endpoint || undefined,
        apiKey: api.key.trim() || undefined,
      });
      set({
        usageRecords: latestRecords,
        gatewayQuota: quota,
        usageLastRefreshedAt: quota.checkedAt,
      });
      if (!silent) {
        get().showToast(quota.supported ? '已实时刷新网关与本机模型消耗' : '已刷新本机模型消耗统计');
      }
    } catch (err) {
      const latestRecords = loadStorage<UsageRecord[]>(STORAGE_KEYS.USAGE, get().usageRecords);
      set({ usageRecords: latestRecords, usageLastRefreshedAt: Date.now() });
      if (!silent) {
        get().showToast(`刷新消耗失败：${err instanceof Error ? err.message : String(err)}`, true);
      }
    } finally {
      set({ isRefreshingUsage: false });
    }
  },

  clearUsageRecords: () => {
    saveStorage(STORAGE_KEYS.USAGE, []);
    set({ usageRecords: [], usageLastRefreshedAt: Date.now() });
    get().showToast('已清空本机模型消耗记录');
  },

  addCustomBlockedTerm: (term) => {
    const clean = term.trim();
    if (!clean) return;
    const { auditRules } = get();
    if (auditRules.extraBlocked.includes(clean)) {
      get().showToast(`拦截词「${clean}」已存在`, true);
      return;
    }
    const next: CustomAuditRules = {
      extraBlocked: [...auditRules.extraBlocked, clean],
      allowList: auditRules.allowList.filter((t) => t !== clean),
    };
    saveStorage(STORAGE_KEYS.AUDIT_RULES, next);
    set({ auditRules: next });
    get().showToast(`已添加自定义拦截词「${clean}」`);
  },

  removeCustomBlockedTerm: (term) => {
    const { auditRules } = get();
    const next: CustomAuditRules = {
      ...auditRules,
      extraBlocked: auditRules.extraBlocked.filter((t) => t !== term),
    };
    saveStorage(STORAGE_KEYS.AUDIT_RULES, next);
    set({ auditRules: next });
  },

  addAllowListTerm: (term) => {
    const clean = term.trim();
    if (!clean) return;
    const { auditRules } = get();
    if (auditRules.allowList.includes(clean)) {
      get().showToast(`白名单词「${clean}」已存在`, true);
      return;
    }
    const next: CustomAuditRules = {
      extraBlocked: auditRules.extraBlocked.filter((t) => t !== clean),
      allowList: [...auditRules.allowList, clean],
    };
    saveStorage(STORAGE_KEYS.AUDIT_RULES, next);
    set({ auditRules: next });
    get().showToast(`已将「${clean}」加入放行白名单`);
  },

  removeAllowListTerm: (term) => {
    const { auditRules } = get();
    const next: CustomAuditRules = {
      ...auditRules,
      allowList: auditRules.allowList.filter((t) => t !== term),
    };
    saveStorage(STORAGE_KEYS.AUDIT_RULES, next);
    set({ auditRules: next });
  },
}));
