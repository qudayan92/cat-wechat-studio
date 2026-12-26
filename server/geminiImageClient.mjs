export const GEMINI_IMAGE_MODEL = 'gemini-nano-banana-3';
export const DEFAULT_APIZ_ROOT = 'https://api.apiz.ai';
export const DEFAULT_GEMINI_TIMEOUT_MS = 320_000;

export const ALLOWED_ASPECT_RATIOS = [
  '1:1',
  '1:4',
  '1:8',
  '2:3',
  '3:2',
  '3:4',
  '4:1',
  '4:3',
  '4:5',
  '5:4',
  '8:1',
  '9:16',
  '16:9',
  '21:9',
];

export const ALLOWED_IMAGE_SIZES = ['1K', '2K', '4K', '8K'];
export const ALLOWED_BACKGROUNDS = ['AUTO', 'OPAQUE', 'TRANSPARENT'];
export const ALLOWED_THINKING_LEVELS = ['MINIMAL', 'MEDIUM', 'HIGH'];
export const ALLOWED_TASKS = ['UPSCALE', 'SVG_LAYERING'];

export class GeminiGatewayError extends Error {
  constructor(message, opts = {}) {
    super(message);
    this.name = 'GeminiGatewayError';
    this.status = opts.status ?? 500;
    this.code = opts.code ?? 'UPSTREAM_ERROR';
    this.retryable = Boolean(opts.retryable);
    this.details = opts.details ?? null;
  }
}

/** 规范化为 APIZ 根域名（严禁携带 /v1 或 /v1beta 后缀） */
export function normalizeGeminiRootUrl(baseUrl) {
  let root = String(baseUrl || DEFAULT_APIZ_ROOT).trim().replace(/\/+$/, '');
  root = root.replace(/\/(v1beta|v1)(\/.*)?$/i, '');
  if (!/^https?:\/\//i.test(root)) {
    throw new GeminiGatewayError('网关地址必须以 http:// 或 https:// 开头', { status: 400, code: 'INVALID_PARAM' });
  }
  return root;
}

/** 构建严格符合 Google Gemini 原生透传规范的请求体（不传递任何上游禁止字段） */
export function buildGeminiGeneratePayload(options) {
  const prompt = String(options.prompt || '').trim();
  const referenceImages = Array.isArray(options.referenceImages) ? options.referenceImages : [];
  const task = options.task ? String(options.task).toUpperCase() : undefined;

  if (task && !ALLOWED_TASKS.includes(task)) {
    throw new GeminiGatewayError(`不支持的 task 参数：${task}（可选：${ALLOWED_TASKS.join(' | ')}）`, {
      status: 400,
      code: 'INVALID_PARAM',
    });
  }

  if (task === 'UPSCALE') {
    if (referenceImages.length < 1 || referenceImages.length > 14) {
      throw new GeminiGatewayError('UPSCALE 任务需要传入 1–14 张纯参考图（不带文本提示）', {
        status: 400,
        code: 'INVALID_PARAM',
      });
    }
  } else if (!prompt && referenceImages.length === 0) {
    throw new GeminiGatewayError('生图提示词不能为空', { status: 400, code: 'INVALID_PARAM' });
  }

  if (referenceImages.length > 14) {
    throw new GeminiGatewayError('参考图数量不能超过 14 张', { status: 400, code: 'INVALID_PARAM' });
  }

  const parts = [];
  if (task !== 'UPSCALE' && prompt) {
    parts.push({ text: prompt });
  }
  for (const img of referenceImages) {
    if (img && typeof img === 'object' && img.data && img.mimeType) {
      parts.push({ inlineData: { mimeType: String(img.mimeType), data: String(img.data) } });
    }
  }

  const imageConfig = {};
  if (task !== 'UPSCALE' && options.aspectRatio) {
    const ar = String(options.aspectRatio).trim();
    if (!ALLOWED_ASPECT_RATIOS.includes(ar)) {
      throw new GeminiGatewayError(`不支持的宽高比：${ar}`, { status: 400, code: 'INVALID_PARAM' });
    }
    imageConfig.aspectRatio = ar;
  }

  if (options.imageSize) {
    const size = String(options.imageSize).trim().toUpperCase();
    if (!ALLOWED_IMAGE_SIZES.includes(size)) {
      throw new GeminiGatewayError(`不支持的分辨率档位：${size}（可选：1K | 2K | 4K | 8K）`, {
        status: 400,
        code: 'INVALID_PARAM',
      });
    }
    imageConfig.imageSize = size;
  } else {
    imageConfig.imageSize = task === 'UPSCALE' ? '2K' : '1K';
  }

  if (options.background) {
    const bg = String(options.background).trim().toUpperCase();
    if (!ALLOWED_BACKGROUNDS.includes(bg)) {
      throw new GeminiGatewayError(`不支持的背景模式：${bg}（可选：AUTO | OPAQUE | TRANSPARENT）`, {
        status: 400,
        code: 'INVALID_PARAM',
      });
    }
    imageConfig.background = bg;
  } else {
    imageConfig.background = 'AUTO';
  }

  if (task) {
    imageConfig.task = task;
  }

  const thinkingLevel = options.thinkingLevel ? String(options.thinkingLevel).trim().toUpperCase() : 'MEDIUM';
  if (!ALLOWED_THINKING_LEVELS.includes(thinkingLevel)) {
    throw new GeminiGatewayError(`不支持的思考深度：${thinkingLevel}（可选：MINIMAL | MEDIUM | HIGH）`, {
      status: 400,
      code: 'INVALID_PARAM',
    });
  }

  const thinkingConfig = { thinkingLevel };
  if (typeof options.includeThoughts === 'boolean') {
    thinkingConfig.includeThoughts = options.includeThoughts;
  }

  const payload = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseModalities: Array.isArray(options.responseModalities) ? options.responseModalities : ['TEXT', 'IMAGE'],
      imageConfig,
      thinkingConfig,
    },
  };

  if (options.systemInstruction && String(options.systemInstruction).trim()) {
    payload.systemInstruction = {
      parts: [{ text: String(options.systemInstruction).trim() }],
    };
  }

  return payload;
}

/** 从 Gemini 原生响应中提取内联图片（Data URL）与可选文本说明 */
export function extractGeminiImageResult(responseJson) {
  const candidates = Array.isArray(responseJson?.candidates) ? responseJson.candidates : [];
  const images = [];
  const texts = [];

  for (const cand of candidates) {
    const parts = Array.isArray(cand?.content?.parts) ? cand.content.parts : [];
    for (const part of parts) {
      const inline = part?.inlineData || part?.inline_data;
      if (inline?.data) {
        const mimeType = inline.mimeType || inline.mime_type || 'image/png';
        images.push(`data:${mimeType};base64,${inline.data}`);
      } else if (typeof part?.text === 'string' && part.text.trim() && !part.thought) {
        texts.push(part.text.trim());
      }
    }
  }

  if (!images.length) {
    const blockReason = responseJson?.promptFeedback?.blockReason || candidates[0]?.finishReason;
    const hint = texts.join(' ').slice(0, 160);
    throw new GeminiGatewayError(
      `模型未返回图片数据${blockReason ? `（状态：${blockReason}）` : ''}${hint ? `：${hint}` : ''}`,
      { status: 502, code: 'NO_IMAGE_RETURNED', retryable: true },
    );
  }

  return {
    imageUrl: images[0],
    images,
    text: texts.join('\n'),
    usageMetadata: responseJson?.usageMetadata || null,
  };
}

/**
 * 调用 APIZ 网关 Google Gemini 原生端点生成图像：
 * POST https://api.apiz.ai/v1beta/models/gemini-nano-banana-3:generateContent
 */
export async function generateGeminiNanoBananaImage(options = {}, fetchImpl = globalThis.fetch) {
  const apiKey = String(options.apiKey || process.env.APIZ_API_KEY || '').trim();
  if (!apiKey) {
    throw new GeminiGatewayError('未配置 APIZ_API_KEY 环境变量（亦可在设置页填写 API Key）', {
      status: 400,
      code: 'MISSING_API_KEY',
      retryable: false,
    });
  }

  const root = normalizeGeminiRootUrl(options.baseUrl || process.env.APIZ_BASE_URL || DEFAULT_APIZ_ROOT);
  const endpoint = `${root}/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent`;
  const payload = buildGeminiGeneratePayload(options);
  const timeoutMs = Number(options.timeoutMs) || DEFAULT_GEMINI_TIMEOUT_MS;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error(`请求超时（${Math.round(timeoutMs / 1000)}s）`)), timeoutMs);

  let res;
  try {
    res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    const isAbort = err?.name === 'AbortError' || ctrl.signal.aborted;
    throw new GeminiGatewayError(
      isAbort ? `生图请求超时（>${Math.round(timeoutMs / 1000)}s），可尝试降低分辨率或思考深度` : `网关网络异常：${err?.message || String(err)}`,
      { status: isAbort ? 504 : 502, code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR', retryable: true },
    );
  }

  let rawText = '';
  try {
    rawText = await res.text();
  } finally {
    clearTimeout(timer);
  }

  let json = null;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const upstreamMsg = json?.error?.message || json?.message || rawText.slice(0, 220) || `HTTP ${res.status}`;
    const retryable = res.status === 429 || res.status >= 500;
    const code =
      res.status === 401 || res.status === 403
        ? 'AUTH_ERROR'
        : res.status === 400
          ? 'BAD_REQUEST'
          : res.status === 429
            ? 'RATE_LIMITED'
            : 'UPSTREAM_ERROR';
    throw new GeminiGatewayError(`APIZ 网关错误 (HTTP ${res.status})：${upstreamMsg}`, {
      status: res.status,
      code,
      retryable,
      details: json?.error || null,
    });
  }

  if (json?.error) {
    throw new GeminiGatewayError(`APIZ 网关返回错误：${json.error.message || JSON.stringify(json.error)}`, {
      status: 502,
      code: 'UPSTREAM_ERROR',
      retryable: false,
      details: json.error,
    });
  }

  return extractGeminiImageResult(json);
}
