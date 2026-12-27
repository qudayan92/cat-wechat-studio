export type GeminiAspectRatio =
  | '1:1'
  | '1:4'
  | '1:8'
  | '2:3'
  | '3:2'
  | '3:4'
  | '4:1'
  | '4:3'
  | '4:5'
  | '5:4'
  | '8:1'
  | '9:16'
  | '16:9'
  | '21:9';

export type GeminiImageSize = '1K' | '2K' | '4K' | '8K';
export type GeminiBackground = 'AUTO' | 'OPAQUE' | 'TRANSPARENT';
export type GeminiThinkingLevel = 'MINIMAL' | 'MEDIUM' | 'HIGH';

export interface GeminiImageOptions {
  imageSize: GeminiImageSize;
  background: GeminiBackground;
  thinkingLevel: GeminiThinkingLevel;
}

export interface GeminiInlineImage {
  mimeType: string;
  data: string;
}

export interface GeminiImageRequest extends Partial<GeminiImageOptions> {
  prompt?: string;
  aspectRatio?: GeminiAspectRatio;
  task?: 'UPSCALE' | 'SVG_LAYERING';
  referenceImages?: GeminiInlineImage[];
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

/** 将浏览器 data:image/...;base64,... 转为 Gemini 原生 inlineData 结构 */
export function parseDataUrlToInlineData(dataUrl: string): GeminiInlineImage | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export class GeminiImageClientError extends Error {
  status?: number;
  code?: string;
  retryable?: boolean;

  constructor(message: string, opts: { status?: number; code?: string; retryable?: boolean } = {}) {
    super(message);
    this.name = 'GeminiImageClientError';
    this.status = opts.status;
    this.code = opts.code;
    this.retryable = opts.retryable;
  }
}

export const GEMINI_NANO_BANANA_MODEL = 'gemini-nano-banana-3';

export function isGeminiNanoBananaModel(model: string | undefined): boolean {
  return (model || '').trim().toLowerCase() === GEMINI_NANO_BANANA_MODEL;
}

/** 根据配图卡片标签推断最契合的官方 14 种宽高比之一 */
export function inferGeminiAspectRatio(label: string, idx: number): GeminiAspectRatio {
  if (idx === 0 || label.includes('封面') || label.includes('2.35:1')) return '21:9';
  if (label.includes('16:9')) return '16:9';
  if (label.includes('9:16')) return '9:16';
  if (label.includes('4:3')) return '4:3';
  if (label.includes('3:4')) return '3:4';
  if (label.includes('3:2')) return '3:2';
  if (label.includes('2:3')) return '2:3';
  return '1:1';
}

export async function generateGeminiImage(
  req: GeminiImageRequest,
  signal?: AbortSignal,
): Promise<{ imageUrl: string; text: string; usageMetadata?: Record<string, unknown> | null }> {
  const timeoutMs = req.timeoutMs ?? 320_000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('请求超时', 'TimeoutError')), timeoutMs);
  const onAbort = () => ctrl.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) ctrl.abort(signal.reason);
    else signal.addEventListener('abort', onAbort, { once: true });
  }

  let res: Response;
  try {
    res = await fetch('/api/images/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: req.prompt,
        aspectRatio: req.task === 'UPSCALE' ? undefined : req.aspectRatio || '1:1',
        imageSize: req.imageSize || (req.task === 'UPSCALE' ? '2K' : '1K'),
        background: req.background || 'AUTO',
        thinkingLevel: req.thinkingLevel || 'MEDIUM',
        task: req.task || undefined,
        referenceImages: req.referenceImages?.length ? req.referenceImages : undefined,
        apiKey: req.apiKey || undefined,
        baseUrl: req.baseUrl || undefined,
        timeoutMs,
      }),
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    throw new GeminiImageClientError(
      `无法连接本地生图服务，请确认已启动 npm run dev:all：${err instanceof Error ? err.message : String(err)}`,
      { code: 'NETWORK_ERROR', retryable: true },
    );
  }

  try {
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      imageUrl?: string;
      text?: string;
      usageMetadata?: Record<string, unknown> | null;
      error?: string;
      code?: string;
      retryable?: boolean;
    };
    if (!res.ok || !data.ok || !data.imageUrl) {
      throw new GeminiImageClientError(data.error || `生图失败 (HTTP ${res.status})`, {
        status: res.status,
        code: data.code,
        retryable: data.retryable,
      });
    }
    return { imageUrl: data.imageUrl, text: data.text || '', usageMetadata: data.usageMetadata ?? null };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
