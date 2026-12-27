import type { GeminiAspectRatio, GeminiBackground } from './geminiImage';
import type { PlatformToneOption } from '../types';

export type PlatformId =
  | 'wechat'
  | 'zhihu'
  | 'xiaohongshu'
  | 'toutiao'
  | 'weitoutiao'
  | 'wechat_sticker'
  | 'xhs_card'
  | 'douyin_card'
  | 'douyin_sticker';

export type PlatformCategory = 'article' | 'social' | 'card';

export interface PlatformImageSizePreset {
  label: string;
  aspectRatio: GeminiAspectRatio;
  width: number;
  height: number;
  note?: string;
}

export interface PlatformImageSlot {
  label: string;
  aspectRatio: GeminiAspectRatio;
  width: number;
  height: number;
  sizeHint: string;
  styleHint: string;
  recommendedBackground?: GeminiBackground;
}

export interface PlatformSpec {
  id: PlatformId;
  name: string;
  shortName: string;
  category: PlatformCategory;
  workflowSummary: string;
  wordCounts: number[];
  defaultWordCount: number;
  titleMaxLen: number;
  supportsSummary: boolean;
  supportsWechatPush: boolean;
  copyActionLabel: string;
  copyFormat: 'wechat_html' | 'markdown' | 'plain_social';
  previewLayout: 'article' | 'social_card' | 'vertical_card';
  hashtags: string[];
  imageSlots: [PlatformImageSlot, PlatformImageSlot, PlatformImageSlot];
  imageSizePresets: PlatformImageSizePreset[];
  promptGuidance: string;
}

const RATIO_NUMERIC: Array<{ ratio: GeminiAspectRatio; value: number }> = [
  { ratio: '21:9', value: 21 / 9 },
  { ratio: '16:9', value: 16 / 9 },
  { ratio: '3:2', value: 3 / 2 },
  { ratio: '4:3', value: 4 / 3 },
  { ratio: '5:4', value: 5 / 4 },
  { ratio: '1:1', value: 1 },
  { ratio: '4:5', value: 4 / 5 },
  { ratio: '3:4', value: 3 / 4 },
  { ratio: '2:3', value: 2 / 3 },
  { ratio: '9:16', value: 9 / 16 },
];

/** 根据手动输入的像素宽高，匹配最接近的 Gemini 官方画幅比例 */
export function matchClosestAspectRatio(width: number, height: number): GeminiAspectRatio {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return '1:1';
  const target = width / height;
  let best = RATIO_NUMERIC[0];
  let minDiff = Math.abs(target - best.value);
  for (const item of RATIO_NUMERIC) {
    const diff = Math.abs(target - item.value);
    if (diff < minDiff) {
      minDiff = diff;
      best = item;
    }
  }
  return best.ratio;
}

/** 根据画幅比例返回默认推荐像素尺寸 */
export function defaultPixelsForRatio(ratio: GeminiAspectRatio): { width: number; height: number } {
  const map: Record<string, { width: number; height: number }> = {
    '21:9': { width: 900, height: 383 },
    '16:9': { width: 1280, height: 720 },
    '3:2': { width: 900, height: 600 },
    '4:3': { width: 1200, height: 900 },
    '5:4': { width: 1250, height: 1000 },
    '1:1': { width: 1080, height: 1080 },
    '4:5': { width: 1080, height: 1350 },
    '3:4': { width: 1080, height: 1440 },
    '2:3': { width: 1000, height: 1500 },
    '9:16': { width: 1080, height: 1920 },
  };
  return map[ratio] || { width: 1080, height: 1080 };
}

export const PLATFORMS: PlatformSpec[] = [
  {
    id: 'wechat',
    name: '微信公众号',
    shortName: '公众号',
    category: 'article',
    workflowSummary: '深度长图文：爆款标题 + 导读摘要 + 章节正文 + 21:9 封面横图',
    wordCounts: [1200, 1500, 1800, 2000],
    defaultWordCount: 1500,
    titleMaxLen: 32,
    supportsSummary: true,
    supportsWechatPush: true,
    copyActionLabel: '复制富文本',
    copyFormat: 'wechat_html',
    previewLayout: 'article',
    hashtags: [],
    imageSlots: [
      { label: '封面横图 (21:9)', aspectRatio: '21:9', width: 900, height: 383, sizeHint: '900×383 · 2.35:1 头条封面', styleHint: 'wide cinematic editorial banner, 21:9 aspect ratio, text-free' },
      { label: '正文配图 (4:3)', aspectRatio: '4:3', width: 900, height: 675, sizeHint: '900×675 · 4:3 文中插图', styleHint: 'clean editorial illustration or photo, 4:3 aspect ratio' },
      { label: '文末次图 (1:1)', aspectRatio: '1:1', width: 500, height: 500, sizeHint: '500×500 · 1:1 次图/方图', styleHint: 'cozy square close-up portrait, 1:1 aspect ratio' },
    ],
    imageSizePresets: [
      { label: '头条封面', aspectRatio: '21:9', width: 900, height: 383, note: '2.35:1' },
      { label: '正文横图', aspectRatio: '4:3', width: 900, height: 675 },
      { label: '宽屏插图', aspectRatio: '16:9', width: 900, height: 506 },
      { label: '次图方图', aspectRatio: '1:1', width: 500, height: 500 },
      { label: '竖版插图', aspectRatio: '3:4', width: 900, height: 1200 },
    ],
    promptGuidance: '微信公众号深度长图文：含3个备选标题（≤32字）、40-60字导读摘要、分段清晰（每段≤4行）含 ## 小标题与 > 金句、文末互动引导。',
  },
  {
    id: 'zhihu',
    name: '知乎',
    shortName: '知乎',
    category: 'article',
    workflowSummary: '专业问答/专栏：先抛结论 + 证据拆解 + 16:9 专栏头图',
    wordCounts: [1200, 1500, 1800, 2000],
    defaultWordCount: 1800,
    titleMaxLen: 40,
    supportsSummary: true,
    supportsWechatPush: false,
    copyActionLabel: '复制 Markdown',
    copyFormat: 'markdown',
    previewLayout: 'article',
    hashtags: ['#科学养猫', '#猫咪健康', '#养猫经验'],
    imageSlots: [
      { label: '专栏头图 (16:9)', aspectRatio: '16:9', width: 1200, height: 675, sizeHint: '1200×675 · 16:9 专栏头图', styleHint: 'clean rational editorial header photography, 16:9 widescreen, high clarity' },
      { label: '实测配图 (4:3)', aspectRatio: '4:3', width: 1200, height: 900, sizeHint: '1200×900 · 4:3 论据插图', styleHint: 'informative flat-lay or structured visual diagram, 4:3 aspect ratio' },
      { label: '对比横图 (16:9)', aspectRatio: '16:9', width: 1200, height: 675, sizeHint: '1200×675 · 16:9 对比图', styleHint: 'clean minimalist comparison scene, 16:9 widescreen' },
    ],
    imageSizePresets: [
      { label: '专栏头图', aspectRatio: '16:9', width: 1200, height: 675 },
      { label: '正文配图', aspectRatio: '4:3', width: 1200, height: 900 },
      { label: '信息横图', aspectRatio: '3:2', width: 1200, height: 800 },
      { label: '方形配图', aspectRatio: '1:1', width: 1080, height: 1080 },
    ],
    promptGuidance: '知乎高赞回答/专栏体：开头「先说结论」直接给判断，中段用清晰小标题+要点列表拆解原理与实测避坑，语气客观克制、逻辑严密，避免过度营销口吻。',
  },
  {
    id: 'xiaohongshu',
    name: '小红书',
    shortName: '小红书',
    category: 'social',
    workflowSummary: '种草图文笔记：≤20字短标题 + 干货清单 + 3:4 竖图 + 垂类标签',
    wordCounts: [300, 500, 800, 1000],
    defaultWordCount: 500,
    titleMaxLen: 20,
    supportsSummary: false,
    supportsWechatPush: false,
    copyActionLabel: '复制小红书笔记',
    copyFormat: 'plain_social',
    previewLayout: 'social_card',
    hashtags: ['#科学养猫', '#新手养猫', '#猫咪日常', '#养猫攻略', '#养猫避坑'],
    imageSlots: [
      { label: '笔记首图 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 竖版封面', styleHint: 'bright aesthetic lifestyle vertical photo for Xiaohongshu cover, 3:4 portrait, warm sunlight' },
      { label: '干货内页 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 竖版内页', styleHint: 'clean vertical lifestyle flat-lay of cat essentials, 3:4 portrait, soft cream tones' },
      { label: '细节特写 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 竖版实拍', styleHint: 'adorable vertical close-up cat portrait, 3:4 aspect ratio, crisp natural lighting' },
    ],
    imageSizePresets: [
      { label: '推荐竖图', aspectRatio: '3:4', width: 1080, height: 1440 },
      { label: '经典方图', aspectRatio: '1:1', width: 1080, height: 1080 },
      { label: '微竖图', aspectRatio: '4:5', width: 1080, height: 1350 },
      { label: '横版实拍', aspectRatio: '4:3', width: 1440, height: 1080 },
    ],
    promptGuidance: '小红书图文笔记：标题严格控制在20字以内，正文节奏轻快、多用短句与分点清单，结尾带互动提问与5个猫宠垂类 #标签。',
  },
  {
    id: 'toutiao',
    name: '今日头条',
    shortName: '今日头条',
    category: 'article',
    workflowSummary: '头条长图文：强悬念标题 + 3秒钩子 + 16:9 / 3:2 横图',
    wordCounts: [1000, 1200, 1500, 1800],
    defaultWordCount: 1500,
    titleMaxLen: 30,
    supportsSummary: true,
    supportsWechatPush: false,
    copyActionLabel: '复制头条图文',
    copyFormat: 'wechat_html',
    previewLayout: 'article',
    hashtags: ['#养猫日常', '#萌宠', '#科学养宠'],
    imageSlots: [
      { label: '头条封面 (16:9)', aspectRatio: '16:9', width: 1280, height: 720, sizeHint: '1280×720 · 16:9 标准横图', styleHint: 'vivid journalistic photo of a cat with strong focal point, 16:9 widescreen' },
      { label: '文中横图 (3:2)', aspectRatio: '3:2', width: 900, height: 600, sizeHint: '900×600 · 3:2 头条经典图', styleHint: 'authentic everyday home photography of cat interaction, 3:2 landscape' },
      { label: '收尾配图 (16:9)', aspectRatio: '16:9', width: 1280, height: 720, sizeHint: '1280×720 · 16:9 宽幅配图', styleHint: 'warm expressive cat scene in natural daylight, 16:9 widescreen' },
    ],
    imageSizePresets: [
      { label: '头条单图', aspectRatio: '16:9', width: 1280, height: 720 },
      { label: '三图/插图', aspectRatio: '3:2', width: 900, height: 600 },
      { label: '标准横图', aspectRatio: '4:3', width: 1200, height: 900 },
      { label: '方形配图', aspectRatio: '1:1', width: 1080, height: 1080 },
    ],
    promptGuidance: '今日头条长图文：标题≤30字强冲突或悬念，首段直入真实场景引发共鸣，段落短小口语化，结尾抛观点引发评论区讨论。',
  },
  {
    id: 'weitoutiao',
    name: '今日头条微头条',
    shortName: '微头条',
    category: 'social',
    workflowSummary: '短动态锐评：首句即钩子 + 300字口语短评 + 1:1 / 4:3 实拍图',
    wordCounts: [150, 300, 500, 800],
    defaultWordCount: 300,
    titleMaxLen: 25,
    supportsSummary: false,
    supportsWechatPush: false,
    copyActionLabel: '复制微头条',
    copyFormat: 'plain_social',
    previewLayout: 'social_card',
    hashtags: ['#养猫日常', '#铲屎官', '#萌宠趣事'],
    imageSlots: [
      { label: '主动态图 (1:1)', aspectRatio: '1:1', width: 1080, height: 1080, sizeHint: '1080×1080 · 1:1 宫格主图', styleHint: 'candid authentic real-life cat photo, natural home lighting, 1:1 square' },
      { label: '补充横图 (4:3)', aspectRatio: '4:3', width: 1200, height: 900, sizeHint: '1200×900 · 4:3 实拍配图', styleHint: 'expressive real-life cat moment at home, 4:3 aspect ratio' },
      { label: '互动方图 (1:1)', aspectRatio: '1:1', width: 1080, height: 1080, sizeHint: '1080×1080 · 1:1 互动图', styleHint: 'cute cat reaction close-up, 1:1 square' },
    ],
    imageSizePresets: [
      { label: '宫格方图', aspectRatio: '1:1', width: 1080, height: 1080 },
      { label: '横版实拍', aspectRatio: '4:3', width: 1200, height: 900 },
      { label: '宽幅横图', aspectRatio: '16:9', width: 1280, height: 720 },
      { label: '竖版动态', aspectRatio: '3:4', width: 1080, height: 1440 },
    ],
    promptGuidance: '今日头条微头条：不写冗长章节，第一句话直接抛观点或故事爆点，全篇控制在300字左右、口语化短段，结尾用反问句激发评论。',
  },
  {
    id: 'wechat_sticker',
    name: '微信贴图',
    shortName: '微信贴图',
    category: 'social',
    workflowSummary: '公众号图片消息（小绿书）：多图滑动 + 轻盈短文 + 3:4 / 1:1 贴图',
    wordCounts: [150, 300, 500, 800],
    defaultWordCount: 300,
    titleMaxLen: 24,
    supportsSummary: false,
    supportsWechatPush: true,
    copyActionLabel: '复制贴图文案',
    copyFormat: 'plain_social',
    previewLayout: 'social_card',
    hashtags: ['#养猫日常', '#猫咪治愈瞬间', '#科学养猫'],
    imageSlots: [
      { label: '首屏贴图 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 小绿书竖图', styleHint: 'clean warm aesthetic cat photography for WeChat image post, 3:4 portrait' },
      { label: '滑动贴图 2 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 竖版续图', styleHint: 'cozy minimalist cat lifestyle scene, 3:4 portrait, warm editorial tone' },
      { label: '收尾贴图 (1:1)', aspectRatio: '1:1', width: 1080, height: 1080, sizeHint: '1080×1080 · 1:1 方形贴图', styleHint: 'charming square cat sticker-like illustration or close-up, 1:1 square' },
    ],
    imageSizePresets: [
      { label: '小绿书竖图', aspectRatio: '3:4', width: 1080, height: 1440 },
      { label: '方形贴图', aspectRatio: '1:1', width: 1080, height: 1080 },
      { label: '微竖贴图', aspectRatio: '4:5', width: 1080, height: 1350 },
      { label: '横版贴图', aspectRatio: '4:3', width: 1440, height: 1080 },
    ],
    promptGuidance: '微信公众号图片消息（小绿书/微信贴图）：短标题+300字以内轻盈配文，像朋友分享日常一样自然，配合3张高颜值竖图/方图滑屏阅读。',
  },
  {
    id: 'xhs_card',
    name: '小红书兴趣卡',
    shortName: '小红书兴趣卡',
    category: 'card',
    workflowSummary: '视觉干货兴趣卡：强封面大字感 + 3张 3:4 杂志信息卡 + 极简配文',
    wordCounts: [150, 300, 500, 600],
    defaultWordCount: 300,
    titleMaxLen: 20,
    supportsSummary: false,
    supportsWechatPush: false,
    copyActionLabel: '复制兴趣卡文案',
    copyFormat: 'plain_social',
    previewLayout: 'social_card',
    hashtags: ['#养猫干货卡', '#猫咪科普', '#新手养猫必看', '#小红书兴趣卡'],
    imageSlots: [
      { label: '主兴趣卡 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 竖版兴趣卡', styleHint: 'clean magazine-style vertical interest card featuring an adorable cat with spacious minimalist layout, 3:4 portrait, high aesthetic' },
      { label: '干货卡 2 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 要点信息卡', styleHint: 'minimalist editorial infographic-style cat visual card, warm cream and amber palette, 3:4 portrait' },
      { label: '总结清单卡 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 清单卡片', styleHint: 'cozy vertical illustration card of cat care routine, clean borders, 3:4 portrait' },
    ],
    imageSizePresets: [
      { label: '兴趣卡标准', aspectRatio: '3:4', width: 1080, height: 1440 },
      { label: '微竖信息卡', aspectRatio: '4:5', width: 1080, height: 1350 },
      { label: '方形干货卡', aspectRatio: '1:1', width: 1080, height: 1080 },
      { label: '长竖屏卡片', aspectRatio: '9:16', width: 1080, height: 1920 },
    ],
    promptGuidance: '小红书兴趣卡：主打“图为主、文为辅”，输出简明3张卡片核心信息点（每点精炼≤30字），正文配200-300字补充说明与垂类标签。',
  },
  {
    id: 'douyin_card',
    name: '抖音兴趣卡',
    shortName: '抖音兴趣卡',
    category: 'card',
    workflowSummary: 'AI 可交互兴趣卡：必选「卡面点击轻互动 + 落地页深度承接」双结构，支持双屏模拟与 H5/AI工坊导出',
    wordCounts: [150, 250, 400, 600],
    defaultWordCount: 250,
    titleMaxLen: 22,
    supportsSummary: false,
    supportsWechatPush: false,
    copyActionLabel: '复制 AI 工坊指令',
    copyFormat: 'plain_social',
    previewLayout: 'vertical_card',
    hashtags: ['#抖in萌宠计划', '#养猫人的日常', '#科学养猫', '#抖音图文'],
    imageSlots: [
      { label: '首屏兴趣卡 (9:16)', aspectRatio: '9:16', width: 1080, height: 1920, sizeHint: '1080×1920 · 9:16 全屏竖卡', styleHint: 'high-impact vertical 9:16 smartphone poster featuring a charismatic cat, bold clean focal composition, crisp studio lighting' },
      { label: '轮播干货卡 (9:16)', aspectRatio: '9:16', width: 1080, height: 1920, sizeHint: '1080×1920 · 9:16 竖屏轮播卡', styleHint: 'modern vertical 9:16 editorial visual card showing cat care tip, clean uncluttered background' },
      { label: '互动结尾卡 (9:16)', aspectRatio: '9:16', width: 1080, height: 1920, sizeHint: '1080×1920 · 9:16 结尾互动卡', styleHint: 'playful vertical 9:16 portrait of a curious cat looking at camera, vibrant warm atmosphere' },
    ],
    imageSizePresets: [
      { label: '全屏竖卡', aspectRatio: '9:16', width: 1080, height: 1920 },
      { label: '竖版图文卡', aspectRatio: '3:4', width: 1080, height: 1440 },
      { label: '居中方卡', aspectRatio: '1:1', width: 1080, height: 1080 },
    ],
    promptGuidance: '抖音图文轮播兴趣卡：每句短促有力、适配配乐翻页节奏，给出3屏轮播核心文案+简短发布描述和抖音热门 #话题。',
  },
  {
    id: 'douyin_sticker',
    name: '抖音贴图',
    shortName: '抖音贴图',
    category: 'card',
    workflowSummary: '抖音轻晒图/贴纸动态：强情绪金句 + 3:4 主图 & 1:1 透明贴纸 & 9:16 竖图',
    wordCounts: [100, 200, 300, 500],
    defaultWordCount: 200,
    titleMaxLen: 20,
    supportsSummary: false,
    supportsWechatPush: false,
    copyActionLabel: '复制抖音贴图',
    copyFormat: 'plain_social',
    previewLayout: 'vertical_card',
    hashtags: ['#猫咪贴纸', '#萌宠日常', '#养猫快乐', '#抖音图文'],
    imageSlots: [
      { label: '主贴图 (3:4)', aspectRatio: '3:4', width: 1080, height: 1440, sizeHint: '1080×1440 · 3:4 高点击竖图', styleHint: 'cute high-contrast cat portrait with playful sticker aesthetic, 3:4 portrait, crisp edges' },
      { label: '透明贴纸图 (1:1)', aspectRatio: '1:1', width: 1080, height: 1080, sizeHint: '1080×1080 · 1:1 透明 PNG 贴纸', styleHint: 'die-cut cute cat sticker illustration with white sticker border, isolated subject, 1:1 square', recommendedBackground: 'TRANSPARENT' },
      { label: '全屏竖图 (9:16)', aspectRatio: '9:16', width: 1080, height: 1920, sizeHint: '1080×1920 · 9:16 全屏晒图', styleHint: 'aesthetic vertical 9:16 smartphone photo of a cute cat, bright lively mood' },
    ],
    imageSizePresets: [
      { label: '高点击竖图', aspectRatio: '3:4', width: 1080, height: 1440 },
      { label: '透明贴纸', aspectRatio: '1:1', width: 1080, height: 1080 },
      { label: '全屏竖图', aspectRatio: '9:16', width: 1080, height: 1920 },
      { label: '横版贴图', aspectRatio: '16:9', width: 1280, height: 720 },
    ],
    promptGuidance: '抖音贴图动态：超短强网感文案（100-250字），1句情绪金句+2句轻松吐槽或治愈感言，适合搭配实拍图与透明贴纸发布。',
  },
];

export const PLATFORM_MAP: Record<PlatformId, PlatformSpec> = Object.fromEntries(
  PLATFORMS.map((p) => [p.id, p]),
) as Record<PlatformId, PlatformSpec>;

export const DEFAULT_PLATFORM: PlatformId = 'wechat';

export function getPlatformSpec(id: PlatformId | undefined): PlatformSpec {
  return (id && PLATFORM_MAP[id]) || PLATFORM_MAP[DEFAULT_PLATFORM];
}

/** 各平台与产品定位强绑定的默认内容调性列表（支持用户手动增删与恢复默认） */
export const DEFAULT_PLATFORM_TONES: Record<PlatformId, PlatformToneOption[]> = {
  wechat: [
    { id: 'wc_science', label: '深度科普', baseTone: 'science', angles: ['避坑指南', '兽医视角实测', '成分党拆解'] },
    { id: 'wc_story', label: '暖心故事', baseTone: 'story', angles: ['双向奔赴治愈', '都市独居陪伴', '流浪逆袭泪点'] },
    { id: 'wc_roast', label: '热点吐槽', baseTone: 'roast', angles: ['铲屎官卑微实录', '反套路神反转', '热搜吃瓜锐评'] },
  ],
  zhihu: [
    { id: 'zh_science', label: '专业科普', baseTone: 'science', angles: ['临床机制拆解', '论文与数据对照', '新手避坑清单'] },
    { id: 'zh_review', label: '实测评测', baseTone: 'science', angles: ['横向成分对比', '长期实测复盘', '性价比红黑榜'] },
    { id: 'zh_opinion', label: '理性观点', baseTone: 'roast', angles: ['反常识纠偏', '行业乱象锐评', '多猫家庭经验'] },
  ],
  xiaohongshu: [
    { id: 'xhs_guide', label: '干货攻略', baseTone: 'science', angles: ['新手抄作业', '一图看懂避坑', '低成本实操'] },
    { id: 'xhs_seed', label: '好物种草', baseTone: 'science', angles: ['自用空瓶推荐', '平替测评', '配料表排雷'] },
    { id: 'xhs_heal', label: '治愈日常', baseTone: 'story', angles: ['独居小猫陪伴', '氛围感晒猫', '高甜互动瞬间'] },
    { id: 'xhs_fun', label: '搞笑晒猫', baseTone: 'roast', angles: ['逆子迷惑行为', '反差萌实录', '铲屎官崩溃瞬间'] },
  ],
  toutiao: [
    { id: 'tt_science', label: '实用科普', baseTone: 'science', angles: ['中老年/全家通俗科普', '省钱避坑指南', '健康预警排查'] },
    { id: 'tt_story', label: '暖心纪实', baseTone: 'story', angles: ['真实救助故事', '相伴十年泪点', '感人忠犬/暖猫瞬间'] },
    { id: 'tt_hot', label: '热点锐评', baseTone: 'roast', angles: ['热搜话题讨论', '养宠争议观点', '真实经历吐槽'] },
  ],
  weitoutiao: [
    { id: 'wtt_hot', label: '热点锐评', baseTone: 'roast', angles: ['一句话抛观点', '热搜吃瓜短评', '反转神吐槽'] },
    { id: 'wtt_tip', label: '避坑提醒', baseTone: 'science', angles: ['3条速看避坑', '紧急安全提醒', '省钱小妙招'] },
    { id: 'wtt_fun', label: '萌宠趣事', baseTone: 'story', angles: ['今日晒猫瞬间', '评论区互动提问', '治愈小片段'] },
  ],
  wechat_sticker: [
    { id: 'ws_heal', label: '治愈图文', baseTone: 'story', angles: ['温柔碎碎念', '慢生活晒猫', '晚安治愈卡片'] },
    { id: 'ws_tip', label: '轻科普卡', baseTone: 'science', angles: ['30秒速懂养猫', '一图避坑指南', '季节护理小贴士'] },
    { id: 'ws_fun', label: '搞笑日常', baseTone: 'roast', angles: ['表情包配文', '猫主子拆家实录', '卑微铲屎官日记'] },
  ],
  xhs_card: [
    { id: 'xc_info', label: '干货信息卡', baseTone: 'science', angles: ['3张卡讲透痛点', '清单式速查表', '成分党避坑卡'] },
    { id: 'xc_quote', label: '情绪金句卡', baseTone: 'story', angles: ['治愈系大字金句', '独居养猫共鸣', '高级感杂志语录'] },
    { id: 'xc_roast', label: '吐槽反转卡', baseTone: 'roast', angles: ['理想vs现实对比', '铲屎官图鉴', '养猫前后反差'] },
  ],
  douyin_card: [
    { id: 'dc_twist', label: '反差反转', baseTone: 'roast', angles: ['三秒神反转', '养猫前后对比', '离谱行为盘点'] },
    { id: 'dc_fast', label: '干货快卡', baseTone: 'science', angles: ['一屏一个干货', '新手必看避坑', '高赞速记口诀'] },
    { id: 'dc_emo', label: '情绪共鸣', baseTone: 'story', angles: ['深夜破防文案', '配乐治愈金句', '毛孩子双向奔赴'] },
  ],
  douyin_sticker: [
    { id: 'ds_meme', label: '玩梗贴纸', baseTone: 'roast', angles: ['热门网感热梗', '猫咪内心OS', '搞笑透明贴纸'] },
    { id: 'ds_cute', label: '可爱晒图', baseTone: 'story', angles: ['高颜值特写晒猫', '软萌治愈瞬间', '吸猫日常打卡'] },
    { id: 'ds_tip', label: '养猫小贴士', baseTone: 'science', angles: ['一句话实用科普', '新手避坑速记', '季节护理提醒'] },
  ],
};

export function getDefaultPlatformTones(platformId: PlatformId): PlatformToneOption[] {
  const list = DEFAULT_PLATFORM_TONES[platformId] || DEFAULT_PLATFORM_TONES[DEFAULT_PLATFORM];
  return list.map((item) => ({ ...item, angles: [...item.angles] }));
}
