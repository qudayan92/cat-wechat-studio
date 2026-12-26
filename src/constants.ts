import type { ApiConfig, ChecklistItem, ThemeKey, Tone, WechatTheme, WordCount } from './types';

export const TONE_META: Record<Tone, { label: string; name: string; angles: string[]; defaultAngle: string }> = {
  science: {
    label: '科普干货',
    name: '科学养猫与健康科普干货',
    angles: ['避坑指南', '兽医视角实测', '成分党拆解'],
    defaultAngle: '避坑指南',
  },
  story: {
    label: '暖心故事',
    name: '暖心宠物故事与情绪共鸣',
    angles: ['双向奔赴治愈', '都市独居陪伴', '流浪逆袭泪点'],
    defaultAngle: '双向奔赴治愈',
  },
  roast: {
    label: '热点吐槽',
    name: '热点吃瓜与搞笑段子吐槽',
    angles: ['铲屎官卑微实录', '反套路神反转', '热搜吃瓜锐评'],
    defaultAngle: '铲屎官卑微实录',
  },
};

export const TONES: Tone[] = ['science', 'story', 'roast'];

export const TOPIC_TEMPLATES: Record<Tone, string[]> = {
  science: [
    '猫咪不爱喝水怎么办？泌尿道闭塞预警与骗水实操',
    '9.9元低价冻干猫粮翻车：教你看懂配料表前5位',
    '猫咪半夜跑酷拆家，其实是精力与狩猎本能没释放',
    '猫藓反复发作治不好？90%铲屎官踩过的消毒误区',
    '换季猫咪软便呕吐，益生菌和布拉迪酵母怎么选',
  ],
  story: [
    '加班凌晨两点回家，门口那双亮晶晶的眼睛治好了我的内耗',
    '雨夜捡回来的三花流浪猫，用三年时间教会我如何去爱',
    '老猫听力退化后，依然每天准时在玄关等下班的脚步声',
    '社恐女生养猫一年后：它是我和这个世界温柔连接的桥梁',
  ],
  roast: [
    '花3000块买的豪华猫爬架，猫主子却睡在2块钱的快递纸箱里',
    '当代年轻人养猫图鉴：猫吃进口罐头，我吃拼好饭',
    '全网都在晒“别人家的天使猫”，我家的每天都在上演电锯惊魂',
    '千万别在猫面前拆快递！它以为全屋都是朕的御用纸箱厂',
  ],
};

export const ALL_TOPIC_TEMPLATES = Object.values(TOPIC_TEMPLATES).flat();

export const WORD_COUNTS: WordCount[] = [1200, 1500, 1800, 2000];

export const WECHAT_THEMES: Record<ThemeKey, WechatTheme> = {
  minimal: {
    label: '奶白极简',
    accent: '#18181B',
    accentSoft: '#F8F8F8',
    border: '#E4E4E7',
    quoteBg: '#FAFAFA',
    h2Bg: 'transparent',
    h2BorderLeft: '3px solid #18181B',
    text: '#27272A',
    muted: '#71717A',
    tagBg: '#F4F4F5',
    tagColor: '#3F3F46',
  },
  warm: {
    label: '暖橘刊物',
    accent: '#D95D24',
    accentSoft: '#FFF7F2',
    border: '#FAD7BE',
    quoteBg: '#FFF9F5',
    h2Bg: 'linear-gradient(90deg, #FFF2E8 0%, rgba(255,242,232,0) 100%)',
    h2BorderLeft: '4px solid #D95D24',
    text: '#2C2623',
    muted: '#7D7068',
    tagBg: '#FFE8D6',
    tagColor: '#B84310',
  },
  emerald: {
    label: '墨绿科普',
    accent: '#0F6E52',
    accentSoft: '#F2FBF7',
    border: '#BCE3D5',
    quoteBg: '#F4FBF8',
    h2Bg: 'linear-gradient(90deg, #E8F7F1 0%, rgba(232,247,241,0) 100%)',
    h2BorderLeft: '4px solid #0F6E52',
    text: '#1E2925',
    muted: '#5B7068',
    tagBg: '#DCF3EA',
    tagColor: '#0C5942',
  },
};

export const THEME_KEYS: ThemeKey[] = ['minimal', 'warm', 'emerald'];

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: 'c1', text: '标题核对：前13字含核心痛点/情绪词，无违禁极限词', done: false },
  { id: 'c2', text: '封面图检查：头条 2.35:1 横图清晰无水印，次图 1:1 居中', done: false },
  { id: 'c3', text: '原创声明：确认已勾选「原创」标签与「赞赏」功能', done: false },
  { id: 'c4', text: '排版预览：手机端段落不超4行，重点句已加粗高亮', done: false },
  { id: 'c5', text: '文末互动：已放置点赞/在看/评论区晒猫引导语', done: false },
  { id: 'c6', text: '定时发布：锁定黄金阅读时段（如 18:30 / 21:00）', done: false },
  { id: 'c7', text: '跨平台分发：同步提取金句与配图至小红书/视频号', done: false },
  { id: 'c8', text: '错别字通读：全篇二次校对完毕', done: false },
];

export const DEFAULT_ENDPOINT = 'https://api.apiz.ai/v1';
export const DEFAULT_TEXT_MODEL = 'gpt-4o-mini';
export const DEFAULT_IMAGE_MODEL = 'gemini-nano-banana-3';

export interface ApiPreset {
  id: string;
  label: string;
  endpoint: string;
  model: string;
  imageModel: string;
}

export const API_PRESETS: ApiPreset[] = [
  { id: 'deepseek', label: 'DeepSeek', endpoint: 'https://api.deepseek.com/v1', model: 'deepseek-chat', imageModel: '' },
  { id: 'moonshot', label: 'Kimi', endpoint: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', imageModel: '' },
  { id: 'qwen', label: '通义千问', endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', imageModel: '' },
  { id: 'openai', label: 'OpenAI', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', imageModel: 'dall-e-3' },
  { id: 'apiz', label: 'apiz.ai', endpoint: 'https://api.apiz.ai/v1', model: 'gpt-4o-mini', imageModel: 'gemini-nano-banana-3' },
];

/** 默认不内置任何密钥：密钥只由使用者在本地填写并保存在本机浏览器 */
export const DEFAULT_API: ApiConfig = {
  enabled: false,
  endpoint: DEFAULT_ENDPOINT,
  key: '',
  model: DEFAULT_TEXT_MODEL,
  imageModel: DEFAULT_IMAGE_MODEL,
  useProxy: false,
};

export const DEFAULT_ACCOUNT = '橘座科学养猫局';
export const DEFAULT_FOOTER_CTA = '每天陪你科学快乐养猫';

export const DEFAULT_PROFILES: import('./types').AccountProfile[] = [
  { id: 'prof_science', name: '橘座科学养猫局', theme: 'emerald', footerCta: '每天陪你科学快乐养猫' },
  { id: 'prof_story', name: '深夜猫咖治愈馆', theme: 'warm', footerCta: '记录城市里每一份毛茸茸的温柔' },
  { id: 'prof_roast', name: '逆子观察研究所', theme: 'minimal', footerCta: '每天围观全网铲屎官受难现场' },
];

export const HISTORY_LIMIT = 20;
export const CHAT_TIMEOUT_MS = 120_000;
export const IMAGE_TIMEOUT_MS = 320_000;
