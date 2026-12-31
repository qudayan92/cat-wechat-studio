import type { GeminiAspectRatio } from './lib/geminiImage';
import type { NarrativeArcId } from './lib/narrativeArcs';
import type { PlatformId } from './lib/platforms';

export type Tone = 'science' | 'story' | 'roast';
export type ThemeKey = 'minimal' | 'warm' | 'emerald' | 'apricot' | 'radio';
export type WordCount = number;

export interface ImagePrompt {
  label: string;
  text: string;
  /** 目标画幅比例（严格匹配 gemini-nano-banana-3 官方 14 种比例） */
  aspectRatio?: GeminiAspectRatio;
  /** 目标像素宽度（默认按平台推荐规格） */
  width?: number;
  /** 目标像素高度（默认按平台推荐规格） */
  height?: number;
  /** 是否已由用户手动自定义尺寸规格 */
  isCustomSize?: boolean;
  /** 生成后的图片地址（http(s) URL 或 data URL） */
  imageUrl?: string;
  /** 叠字成图前的无字底图备份，支持无损还原原图 */
  originalImageUrl?: string;
}

/** 一篇推文的核心内容（引擎产出） */
export interface DraftContent {
  titles: string[];
  summary: string;
  article: string;
  imagePrompts: ImagePrompt[];
}

/** 编辑器中的完整稿件 */
export interface Draft extends DraftContent {
  id: string;
  createdAt: number;
  topic: string;
  tone: Tone;
  platform?: PlatformId;
  source: string;
  selectedTitleIdx: number;
}

export interface CatProfile {
  id: string;
  name: string;
  breed: string;
  age: string;
  personality: string;
  /** 英文或中文视觉特征描述，用于配图提示词保持猫咪外观一致 */
  visualPrompt: string;
}

export interface StyleSample {
  id: string;
  title: string;
  excerpt: string;
  createdAt: number;
}

export interface SponsoredBrief {
  enabled: boolean;
  brand: string;
  sellingPoints: string;
  cta?: string;
}

export interface GenerateParams {
  platform?: PlatformId;
  topic: string;
  tone: Tone;
  /** 当前平台展示的细化调性名称（如：好物种草、反差反转、用户自定义调性） */
  toneLabel?: string;
  wordCount: WordCount;
  angle: string;
  /** 可选：出镜主角猫咪档案，自动注入正文细节与配图提示词 */
  catProfile?: CatProfile | null;
  /** 可选：多猫家庭同台搭档猫咪列表（F05 多猫关系剧场） */
  coCats?: CatProfile[];
  /** 可选：黄金爆款叙事骨架（F06） */
  narrativeArc?: NarrativeArcId;
  /** 可选：个人历史爆款基因摘要（F12 数据飞轮反哺） */
  winningFormulaNote?: string;
  /** 可选：创作者个人真实文风样本（从源头降低 AI 味） */
  styleSample?: StyleSample | null;
  /** 可选：商单/软广自然植入配置 */
  sponsoredBrief?: SponsoredBrief | null;
}

export interface PlatformToneOption {
  id: string;
  label: string;
  baseTone: Tone;
  angles: string[];
  isCustom?: boolean;
}

export interface ApiConfig {
  enabled: boolean;
  endpoint: string;
  key: string;
  model: string;
  imageModel: string;
  /** 是否通过本地 Node 服务的 /api/ai/proxy 转发请求，解决浏览器 CORS 跨域限制 */
  useProxy?: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface WechatTheme {
  label: string;
  accent: string;
  accentSoft: string;
  border: string;
  quoteBg: string;
  h2Bg: string;
  h2BorderLeft: string;
  text: string;
  muted: string;
  tagBg: string;
  tagColor: string;
}

export type ImageError =
  | { type: 'NO_KEY' }
  | { type: 'NO_IMAGE_MODEL'; message: string }
  | { type: 'MODEL_MISMATCH'; message: string; candidates: string[] }
  | { type: 'ERROR'; message: string };

export interface TextError {
  message: string;
  candidates?: string[];
}

export interface ModelCatalog {
  all: string[];
  text: string[];
  image: string[];
}

export interface AccountProfile {
  id: string;
  name: string;
  theme: ThemeKey;
  footerCta: string;
}

export interface SavedTopic {
  id: string;
  text: string;
  tone: Tone;
  createdAt: number;
}

export interface ArticleAuditResult {
  sensitiveHits: string[];
  longParagraphs: number;
  titleTooLong: boolean;
}

export type ScheduleStatus = 'todo' | 'drafted' | 'published';

export interface ScheduleMetrics {
  views: number;
  likes: number;
  collects: number;
  comments: number;
  followers: number;
  /** 可选：抖音兴趣卡卡面点击进入落地页次数 */
  landingClicks?: number;
  note?: string;
  updatedAt: number;
}

export interface ScheduleItem {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  topic: string;
  platform: PlatformId;
  tone: Tone;
  status: ScheduleStatus;
  draftId?: string;
  metrics?: ScheduleMetrics;
  createdAt: number;
}

export type SnippetCategory =
  | 'hook'
  | 'warm_quote'
  | 'roast_ammo'
  | 'cta'
  | 'quote'
  | 'profile'
  | 'disclaimer';

export interface SnippetItem {
  id: string;
  title: string;
  category: SnippetCategory;
  content: string;
}

export type DouyinPlayType = 'quiz' | 'vote' | 'calculator' | 'challenge' | 'fortune' | 'recommend';

export interface DouyinCardOption {
  id: string;
  label: string;
  tag?: string;
  isCorrect?: boolean;
  votes?: number;
  weightKg?: number;
  resultTitle: string;
  resultBody: string;
  tips: string[];
}

export interface DouyinLandingQuestion {
  id: string;
  question: string;
  options: string[];
  answerIdx: number;
  explanation: string;
}

/** 抖音官方「兴趣卡」必选双结构：卡面（轻量点击交互）+ 落地页（深度体验，不重复卡面信息） */
export interface DouyinCardSpec {
  playType: DouyinPlayType;
  cardFace: {
    hookTitle: string;
    subtitle: string;
    ctaLabel: string;
    options: DouyinCardOption[];
  };
  landingPage: {
    heading: string;
    intro: string;
    disclaimer: string;
    followCta: string;
    extraQuestions?: DouyinLandingQuestion[];
  };
}
