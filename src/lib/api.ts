import { DEFAULT_ENDPOINT, DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL } from '../constants';
import type { ApiConfig, CatProfile, DouyinCardSpec, DouyinPlayType, DraftContent, ImagePrompt, ModelCatalog } from '../types';
import { createDefaultDouyinCard, getDouyinPlayTypeMeta } from './douyinCard';

export class ApiError extends Error {
  status?: number;
  body?: string;
  url?: string;
  constructor(message: string, opts: { status?: number; body?: string; url?: string } = {}) {
    super(message);
    this.name = 'ApiError';
    Object.assign(this, opts);
  }
}

type Resource = 'chat/completions' | 'images/generations' | 'models';
const KNOWN_SUFFIXES: Resource[] = ['chat/completions', 'images/generations', 'models'];

/** 将用户填写的 Base URL（可带或不带 /v1、可直接是某个具体接口）规范化为目标接口地址 */
export function joinApiEndpoint(endpoint: string | undefined, resource: Resource): string {
  let base = (endpoint || DEFAULT_ENDPOINT).trim().replace(/\/+$/, '');
  for (const suffix of KNOWN_SUFFIXES) {
    if (base.endsWith('/' + suffix)) {
      base = base.slice(0, -(suffix.length + 1));
      break;
    }
  }
  if (/\/v\d+(beta)?$/i.test(base)) return `${base}/${resource}`;
  return `${base}/v1/${resource}`;
}

export const isApiReady = (api: ApiConfig) => api.enabled && !!api.key.trim() && !!api.endpoint.trim();

const IMG_MODEL_REGEX =
  /image|flux|dall-?e|imagen|midjourney|\bmj\b|ideogram|recraft|kolors|\bsd\b|sdxl|stable-diffusion|cogview|wanx|seedream|jimeng|kling/i;

export function classifyModels(ids: string[]): ModelCatalog {
  const all = [...new Set(ids)].sort();
  const image = all.filter((id) => IMG_MODEL_REGEX.test(id));
  const text = all.filter((id) => !IMG_MODEL_REGEX.test(id));
  return { all, image, text: text.length ? text : all };
}

/** 判断报错是否与模型不可用相关 */
export function isModelError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.status === 404) return true;
  const text = `${err.body || ''} ${err.message}`;
  return /model_not_found|model[^a-z]*(not|does not|is not)[^a-z]*(found|exist|available|support)|invalid model|无可用渠道|模型不存在|不支持该模型/i.test(
    text,
  );
}

function withTimeout(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; cleanup: () => void } {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('请求超时', 'TimeoutError')), ms);
  const onAbort = () => ctrl.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) ctrl.abort(signal.reason);
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: ctrl.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

async function requestJson<T>(
  url: string,
  init: RequestInit & { timeoutMs: number; useProxy?: boolean },
): Promise<T> {
  const { timeoutMs, signal, useProxy, ...rest } = init;
  const t = withTimeout(signal ?? undefined, timeoutMs);
  let res: Response;
  const actualUrl = useProxy ? '/api/ai/proxy' : url;
  const actualInit: RequestInit = useProxy
    ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: t.signal,
        body: JSON.stringify({
          targetUrl: url,
          method: rest.method || 'GET',
          headers: rest.headers || {},
          payload: typeof rest.body === 'string' ? JSON.parse(rest.body) : undefined,
        }),
      }
    : { ...rest, signal: t.signal };

  try {
    res = await fetch(actualUrl, actualInit);
  } catch (e) {
    t.cleanup();
    if (t.signal.aborted) {
      const reason = t.signal.reason;
      if (reason instanceof DOMException && reason.name === 'TimeoutError') {
        throw new ApiError(`请求超时（${Math.round(timeoutMs / 1000)}s）`, { url });
      }
      throw new DOMException('已取消', 'AbortError');
    }
    throw new ApiError(
      useProxy
        ? `本地代理请求失败，请确认已运行 npm run server：${(e as Error).message}`
        : `网络请求失败，可能是跨域（CORS）限制或地址不可达：${(e as Error).message}`,
      { url },
    );
  }
  try {
    if (!res.ok) {
      const body = (await res.text().catch(() => '')).trim().slice(0, 300);
      throw new ApiError(`HTTP ${res.status}${body ? ' | ' + body.slice(0, 160) : ''}`, { status: res.status, body, url });
    }
    return (await res.json()) as T;
  } finally {
    t.cleanup();
  }
}

const authHeaders = (key: string) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${key.trim()}`,
});

export async function fetchModels(
  api: Pick<ApiConfig, 'endpoint' | 'key' | 'useProxy'>,
  signal?: AbortSignal,
): Promise<string[]> {
  if (!api.key.trim()) throw new ApiError('请先填写 API Key');
  const url = joinApiEndpoint(api.endpoint, 'models');
  const json = await requestJson<{ data?: Array<{ id?: string }> }>(url, {
    method: 'GET',
    headers: authHeaders(api.key),
    signal,
    timeoutMs: 20_000,
    useProxy: api.useProxy,
  });
  const ids = Array.isArray(json?.data) ? json.data.map((m) => m?.id).filter((x): x is string => !!x) : [];
  if (!ids.length) throw new ApiError('接口未返回可用模型列表', { url });
  return ids;
}

/** 从模型回复中提取 JSON（兼容 ```json 代码块与前后多余文字） */
export function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) throw new ApiError('模型返回内容不是 JSON 格式');
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new ApiError('模型返回的 JSON 无法解析，请重试或更换模型');
  }
}

/** 校验并规范化模型返回结构 */
export function normalizeDraftContent(input: unknown): DraftContent {
  if (!input || typeof input !== 'object') throw new ApiError('返回内容为空');
  const o = input as Record<string, unknown>;
  const titles = Array.isArray(o.titles) ? o.titles.map((t) => String(t ?? '').trim()).filter(Boolean) : [];
  const article = typeof o.article === 'string' ? o.article.replace(/\r\n/g, '\n').trim() : '';
  if (!article) throw new ApiError('返回内容缺少正文 article 字段');
  const imagePrompts: ImagePrompt[] = Array.isArray(o.imagePrompts)
    ? o.imagePrompts
        .map((p, i) => {
          if (typeof p === 'string') return { label: `配图 ${i + 1}`, text: p };
          const r = (p || {}) as Record<string, unknown>;
          return { label: String(r.label || `配图 ${i + 1}`), text: String(r.text || r.prompt || '') };
        })
        .filter((p) => p.text.trim())
    : [];
  return {
    titles: titles.length ? titles.slice(0, 5) : ['未命名爆款推文'],
    summary: typeof o.summary === 'string' ? o.summary.trim() : '',
    article,
    imagePrompts,
  };
}

export interface ReportedUsage {
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

type OpenAiUsagePayload = {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
};

function emitOpenAiUsage(
  usage: OpenAiUsagePayload | undefined,
  model: string,
  onUsage?: (u: ReportedUsage) => void,
) {
  if (!onUsage || !usage) return;
  const promptTokens = Number(usage.prompt_tokens) || 0;
  const completionTokens = Number(usage.completion_tokens) || 0;
  const totalTokens = Number(usage.total_tokens) || promptTokens + completionTokens;
  if (totalTokens > 0) {
    onUsage({ model, promptTokens, completionTokens, totalTokens });
  }
}

export async function chatGenerate(
  api: ApiConfig,
  systemPrompt: string,
  userPrompt: string,
  opts: { signal?: AbortSignal; timeoutMs: number; onUsage?: (u: ReportedUsage) => void },
): Promise<DraftContent> {
  const url = joinApiEndpoint(api.endpoint, 'chat/completions');
  const model = api.model.trim() || DEFAULT_TEXT_MODEL;
  const data = await requestJson<{
    choices?: Array<{ message?: { content?: string } }>;
    usage?: OpenAiUsagePayload;
  }>(url, {
    method: 'POST',
    headers: authHeaders(api.key),
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
    useProxy: api.useProxy,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.75,
    }),
  });
  emitOpenAiUsage(data?.usage, model, opts.onUsage);
  const raw = data?.choices?.[0]?.message?.content || '';
  if (!raw.trim()) throw new ApiError('模型未返回内容', { url });
  return normalizeDraftContent(extractJson(raw));
}

export async function generateImage(
  api: ApiConfig,
  prompt: string,
  size: string,
  opts: { signal?: AbortSignal; timeoutMs: number },
): Promise<string> {
  const url = joinApiEndpoint(api.endpoint, 'images/generations');
  const data = await requestJson<{ data?: Array<{ url?: string; b64_json?: string }> }>(url, {
    method: 'POST',
    headers: authHeaders(api.key),
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
    useProxy: api.useProxy,
    body: JSON.stringify({ model: api.imageModel.trim() || DEFAULT_IMAGE_MODEL, prompt, n: 1, size }),
  });
  const first = data?.data?.[0];
  const img = first?.url || (first?.b64_json ? `data:image/png;base64,${first.b64_json}` : '');
  if (!img) throw new ApiError('接口未返回图片数据', { url });
  return img;
}

/** 调用 LLM 仅润色正文（返回纯 Markdown） */
export async function chatPolishArticle(
  api: ApiConfig,
  article: string,
  instruction: string,
  opts: { signal?: AbortSignal; timeoutMs: number; onUsage?: (u: ReportedUsage) => void },
): Promise<string> {
  const url = joinApiEndpoint(api.endpoint, 'chat/completions');
  const model = api.model.trim() || DEFAULT_TEXT_MODEL;
  const data = await requestJson<{
    choices?: Array<{ message?: { content?: string } }>;
    usage?: OpenAiUsagePayload;
  }>(url, {
    method: 'POST',
    headers: authHeaders(api.key),
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
    useProxy: api.useProxy,
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            '你是资深猫宠公众号编辑。请按要求润色以下 Markdown 正文，直接输出改写后的 Markdown 正文，不要添加额外解释或代码块包裹，保留原有的图片标记 ![...](cat-img://...)。',
        },
        { role: 'user', content: `【润色要求】：${instruction}\n\n【原正文】：\n${article}` },
      ],
      temperature: 0.7,
    }),
  });
  emitOpenAiUsage(data?.usage, model, opts.onUsage);
  const raw = (data?.choices?.[0]?.message?.content || '').trim();
  if (!raw) throw new ApiError('模型未返回润色结果', { url });
  return raw.replace(/^```(?:markdown|md)?\s*/i, '').replace(/\s*```$/i, '').trim();
}

/** 调用 LLM 仅重生成 3 个爆款备选标题 */
export async function chatRegenerateTitles(
  api: ApiConfig,
  topic: string,
  summary: string,
  opts: { signal?: AbortSignal; timeoutMs: number; onUsage?: (u: ReportedUsage) => void },
): Promise<string[]> {
  const url = joinApiEndpoint(api.endpoint, 'chat/completions');
  const model = api.model.trim() || DEFAULT_TEXT_MODEL;
  const data = await requestJson<{
    choices?: Array<{ message?: { content?: string } }>;
    usage?: OpenAiUsagePayload;
  }>(url, {
    method: 'POST',
    headers: authHeaders(api.key),
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
    useProxy: api.useProxy,
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            '你是猫宠公众号爆款标题专家。请严格返回 JSON 对象 {"titles":["标题1","标题2","标题3"]}，每个标题控制在 18-30 字之间，前 13 字含核心痛点或情绪词，禁止使用广告法极限词。',
        },
        { role: 'user', content: `选题：${topic}\n摘要：${summary}` },
      ],
      temperature: 0.85,
    }),
  });
  emitOpenAiUsage(data?.usage, model, opts.onUsage);
  const raw = data?.choices?.[0]?.message?.content || '';
  const parsed = extractJson(raw) as { titles?: unknown };
  const titles = Array.isArray(parsed?.titles)
    ? parsed.titles.map((t) => String(t ?? '').trim()).filter(Boolean)
    : [];
  if (!titles.length) throw new ApiError('模型未返回有效标题', { url });
  return titles.slice(0, 3);
}

export interface AiHotspotItem {
  topic: string;
  tone: 'science' | 'story' | 'roast';
  tag: string;
  reason: string;
}

/** 调用 LLM 按目标平台与当前月份实时提炼 5 个高潜力猫宠热点选题 */
export async function chatCurateHotspots(
  api: ApiConfig,
  platformName: string,
  month: number,
  seedHint: string,
  opts: { signal?: AbortSignal; timeoutMs: number; onUsage?: (u: ReportedUsage) => void },
): Promise<AiHotspotItem[]> {
  const url = joinApiEndpoint(api.endpoint, 'chat/completions');
  const model = api.model.trim() || DEFAULT_TEXT_MODEL;
  const data = await requestJson<{
    choices?: Array<{ message?: { content?: string } }>;
    usage?: OpenAiUsagePayload;
  }>(url, {
    method: 'POST',
    headers: authHeaders(api.key),
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
    useProxy: api.useProxy,
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            '你是资深猫宠新媒体选题总监。请严格返回 JSON 对象 {"items":[{"topic":"选题标题","tone":"science|story|roast","tag":"2-4字标签","reason":"一句推荐理由"}]}，返回 5 条适合指定平台的高潜力猫宠选题，禁止广告法极限词。',
        },
        {
          role: 'user',
          content: `当前月份：${month}月\n目标平台：${platformName}\n补充方向：${seedHint || '当季养猫刚需痛点、情绪共鸣与爆款吐槽平衡搭配'}`,
        },
      ],
      temperature: 0.85,
    }),
  });
  emitOpenAiUsage(data?.usage, model, opts.onUsage);
  const raw = data?.choices?.[0]?.message?.content || '';
  const parsed = extractJson(raw) as { items?: unknown };
  if (!Array.isArray(parsed?.items)) throw new ApiError('模型未返回有效的热点列表', { url });
  const items: AiHotspotItem[] = parsed.items
    .map((entry) => {
      const r = (entry || {}) as Record<string, unknown>;
      const toneVal = String(r.tone || 'science');
      const tone: 'science' | 'story' | 'roast' =
        toneVal === 'story' || toneVal === 'roast' ? toneVal : 'science';
      return {
        topic: String(r.topic || '').trim(),
        tone,
        tag: String(r.tag || 'AI 热点').trim().slice(0, 6),
        reason: String(r.reason || '结合平台调性与当季痛点提炼').trim(),
      };
    })
    .filter((i) => i.topic.length >= 4);
  if (!items.length) throw new ApiError('模型未返回有效热点选题', { url });
  return items.slice(0, 6);
}

export interface AiEmotionAngleRaw {
  emotion: 'warm' | 'roast' | 'insight';
  headline: string;
  hook: string;
  psychology: string;
  commentPrompt: string;
}

/** 调用 LLM 对单条猫宠实时爆款做深度心理与情绪拆解（治愈温度 / 真实槽点 / 痛点干货） */
export async function chatDeepDiveEmotionAngles(
  api: ApiConfig,
  rawTitle: string,
  source: string,
  opts: { signal?: AbortSignal; timeoutMs: number; onUsage?: (u: ReportedUsage) => void },
): Promise<AiEmotionAngleRaw[]> {
  const url = joinApiEndpoint(api.endpoint, 'chat/completions');
  const model = api.model.trim() || DEFAULT_TEXT_MODEL;
  const data = await requestJson<{
    choices?: Array<{ message?: { content?: string } }>;
    usage?: OpenAiUsagePayload;
  }>(url, {
    method: 'POST',
    headers: authHeaders(api.key),
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
    useProxy: api.useProxy,
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            '你是猫宠垂类爆款情绪主编。请把给定的真实猫宠热点拆解为 3 套不同情绪切入方案（warm=治愈温度、roast=真实槽点、insight=痛点干货），必须深入养猫人真实心理、有温度有槽点、拒绝空洞说教和 AI 腔。严格返回 JSON：{"angles":[{"emotion":"warm|roast|insight","headline":"18-28字标题","hook":"开头第一句情绪钩子","psychology":"一句心理洞察","commentPrompt":"文末撬动评论区互动的问题"}]}',
        },
        {
          role: 'user',
          content: `热点来源：${source}\n原始猫宠爆款标题：${rawTitle}`,
        },
      ],
      temperature: 0.85,
    }),
  });
  emitOpenAiUsage(data?.usage, model, opts.onUsage);
  const raw = data?.choices?.[0]?.message?.content || '';
  const parsed = extractJson(raw) as { angles?: unknown };
  if (!Array.isArray(parsed?.angles)) throw new ApiError('模型未返回有效情绪拆解', { url });
  const result: AiEmotionAngleRaw[] = parsed.angles
    .map((entry) => {
      const r = (entry || {}) as Record<string, unknown>;
      const e = String(r.emotion || 'warm');
      const emotion: 'warm' | 'roast' | 'insight' = e === 'roast' || e === 'insight' ? e : 'warm';
      return {
        emotion,
        headline: String(r.headline || '').trim(),
        hook: String(r.hook || '').trim(),
        psychology: String(r.psychology || '').trim(),
        commentPrompt: String(r.commentPrompt || '').trim(),
      };
    })
    .filter((a) => a.headline && a.hook);
  if (!result.length) throw new ApiError('模型未返回有效情绪拆解条目', { url });
  return result.slice(0, 3);
}

/** 调用 LLM 按当前选题、玩法与主角猫咪定制生成抖音兴趣卡「卡面 + 落地页」双结构 JSON */
export async function chatGenerateDouyinCard(
  api: ApiConfig,
  params: { topic: string; playType: DouyinPlayType; catProfile?: CatProfile | null },
  opts: { signal?: AbortSignal; timeoutMs: number; onUsage?: (u: ReportedUsage) => void },
): Promise<DouyinCardSpec> {
  const url = joinApiEndpoint(api.endpoint, 'chat/completions');
  const model = api.model.trim() || DEFAULT_TEXT_MODEL;
  const meta = getDouyinPlayTypeMeta(params.playType);
  const catDesc = params.catProfile
    ? `\n出镜主角猫咪：${params.catProfile.name}（${params.catProfile.breed}，${params.catProfile.age}，${params.catProfile.personality}）`
    : '';

  const data = await requestJson<{
    choices?: Array<{ message?: { content?: string } }>;
    usage?: OpenAiUsagePayload;
  }>(url, {
    method: 'POST',
    headers: authHeaders(api.key),
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
    useProxy: api.useProxy,
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            '你是抖音开放平台「兴趣卡」猫宠垂类互动内容总监。请严格返回合法 JSON 对象：{"cardFace":{"hookTitle":"≤20字卡面主标题","subtitle":"≤32字引导点击副标","ctaLabel":"底部提示","options":[{"label":"选项文案","tag":"2-4字标签","resultTitle":"落地页结果标题","resultBody":"60字内深度解析","tips":["实操建议1","实操建议2","实操建议3"]}]},"landingPage":{"heading":"与卡面不重复的落地页标题","intro":"45字内深度承接说明","disclaimer":"免责声明","followCta":"关注复访引导语"}}。要求：options 必须返回 3 个，卡面仅靠点击交互，禁止广告法极限词。',
        },
        {
          role: 'user',
          content: `玩法类型：${meta.officialType}（${meta.label}，${meta.cardActionHint} → ${meta.landingHint}）\n核心选题：${params.topic || '科学养猫避坑'}${catDesc}`,
        },
      ],
      temperature: 0.8,
    }),
  });

  emitOpenAiUsage(data?.usage, model, opts.onUsage);
  const raw = data?.choices?.[0]?.message?.content || '';
  const parsed = extractJson(raw) as {
    cardFace?: Record<string, unknown>;
    landingPage?: Record<string, unknown>;
  };

  const fallback = createDefaultDouyinCard(params.playType, params.topic, params.catProfile);
  const rawOpts = Array.isArray(parsed?.cardFace?.options) ? parsed.cardFace.options : [];
  const options = rawOpts
    .slice(0, 4)
    .map((entry, idx) => {
      const r = (entry || {}) as Record<string, unknown>;
      const fb = fallback.cardFace.options[idx] || fallback.cardFace.options[0];
      const tips = Array.isArray(r.tips)
        ? r.tips.map((t) => String(t ?? '').trim()).filter(Boolean).slice(0, 4)
        : fb.tips;
      return {
        id: `ai_opt_${idx + 1}`,
        label: String(r.label || fb.label).trim(),
        tag: String(r.tag || fb.tag || '').trim().slice(0, 6) || undefined,
        votes: fb.votes,
        weightKg: fb.weightKg,
        isCorrect: fb.isCorrect,
        resultTitle: String(r.resultTitle || fb.resultTitle).trim(),
        resultBody: String(r.resultBody || fb.resultBody).trim(),
        tips: tips.length ? tips : fb.tips,
      };
    })
    .filter((o) => o.label.length > 0);

  if (options.length < 2) {
    throw new ApiError('模型未返回有效的兴趣卡互动选项', { url });
  }

  const hookTitle = String(parsed?.cardFace?.hookTitle || fallback.cardFace.hookTitle).trim();
  let heading = String(parsed?.landingPage?.heading || fallback.landingPage.heading).trim();
  if (!heading || heading === hookTitle) {
    heading = `${hookTitle} · 深度解析与实操`;
  }

  return {
    playType: params.playType,
    cardFace: {
      hookTitle,
      subtitle: String(parsed?.cardFace?.subtitle || fallback.cardFace.subtitle).trim(),
      ctaLabel: String(parsed?.cardFace?.ctaLabel || fallback.cardFace.ctaLabel).trim(),
      options,
    },
    landingPage: {
      heading,
      intro: String(parsed?.landingPage?.intro || fallback.landingPage.intro).trim(),
      disclaimer: String(parsed?.landingPage?.disclaimer || fallback.landingPage.disclaimer).trim(),
      followCta: String(parsed?.landingPage?.followCta || fallback.landingPage.followCta).trim(),
      extraQuestions: fallback.landingPage.extraQuestions,
    },
  };
}
