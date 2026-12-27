import type { GeminiAspectRatio } from './lib/geminiImage';
import type { PlatformId } from './lib/platforms';

export type Tone = 'science' | 'story' | 'roast';
export type ThemeKey = 'minimal' | 'warm' | 'emerald';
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

export interface GenerateParams {
  platform?: PlatformId;
  topic: string;
  tone: Tone;
  /** 当前平台展示的细化调性名称（如：好物种草、反差反转、用户自定义调性） */
  toneLabel?: string;
  wordCount: WordCount;
  angle: string;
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

export interface ScheduleItem {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  topic: string;
  platform: PlatformId;
  tone: Tone;
  status: ScheduleStatus;
  draftId?: string;
  createdAt: number;
}
