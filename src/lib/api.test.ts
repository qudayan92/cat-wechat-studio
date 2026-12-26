import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  classifyModels,
  extractJson,
  fetchModels,
  isModelError,
  joinApiEndpoint,
  normalizeDraftContent,
} from './api';
import { countWords, markdownToPlain } from './text';
import { generateZeroKeyDraft } from './zeroKeyEngine';

describe('api helpers', () => {
  it('normalizes OpenAI-compatible endpoints cleanly', () => {
    expect(joinApiEndpoint('https://api.apiz.ai/v1', 'chat/completions')).toBe('https://api.apiz.ai/v1/chat/completions');
    expect(joinApiEndpoint('https://api.apiz.ai/v1/', 'models')).toBe('https://api.apiz.ai/v1/models');
    expect(joinApiEndpoint('https://api.apiz.ai', 'images/generations')).toBe('https://api.apiz.ai/v1/images/generations');
    expect(joinApiEndpoint('https://api.apiz.ai/v1/chat/completions', 'models')).toBe('https://api.apiz.ai/v1/models');
  });

  it('classifies text and image models', () => {
    const catalog = classifyModels(['gpt-4o-mini', 'flux-pro', 'claude-3-5-sonnet', 'dall-e-3']);
    expect(catalog.image).toEqual(['dall-e-3', 'flux-pro']);
    expect(catalog.text).toEqual(['claude-3-5-sonnet', 'gpt-4o-mini']);
  });

  it('extracts JSON from fenced markdown blocks and normalizes content', () => {
    const raw = '好的，以下是结果：\n```json\n{"titles":["标题A"],"summary":"摘要","article":"正文","imagePrompts":[{"label":"封面","text":"a cat"}]}\n```';
    const parsed = normalizeDraftContent(extractJson(raw));
    expect(parsed.titles).toEqual(['标题A']);
    expect(parsed.summary).toBe('摘要');
    expect(parsed.article).toBe('正文');
    expect(parsed.imagePrompts).toHaveLength(1);
  });

  it('detects model-related API errors', () => {
    expect(isModelError(new ApiError('HTTP 404', { status: 404 }))).toBe(true);
    expect(isModelError(new ApiError('HTTP 400', { status: 400, body: 'model_not_found' }))).toBe(true);
    expect(isModelError(new ApiError('HTTP 401', { status: 401, body: 'invalid api key' }))).toBe(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('routes requests through /api/ai/proxy when useProxy is enabled', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ data: [{ id: 'deepseek-chat' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const models = await fetchModels({
      endpoint: 'https://api.deepseek.com/v1',
      key: 'sk-test',
      useProxy: true,
    });

    expect(models).toEqual(['deepseek-chat']);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/ai/proxy');
    expect(init?.method).toBe('POST');
    const envelope = JSON.parse(String(init?.body));
    expect(envelope.targetUrl).toBe('https://api.deepseek.com/v1/models');
    expect(envelope.method).toBe('GET');
    expect(envelope.headers.Authorization).toBe('Bearer sk-test');
  });
});

describe('zeroKeyEngine & text helpers', () => {
  it('generates richer articles as wordCount increases across all tones', () => {
    for (const tone of ['science', 'story', 'roast'] as const) {
      const short = generateZeroKeyDraft({ topic: '猫咪喝水', tone, wordCount: 1200, angle: '' });
      const long = generateZeroKeyDraft({ topic: '猫咪喝水', tone, wordCount: 2000, angle: '' });
      expect(short.titles).toHaveLength(3);
      expect(short.imagePrompts).toHaveLength(3);
      expect(countWords(long.article)).toBeGreaterThan(countWords(short.article));
    }
  });

  it('counts words and strips markdown for plain text', () => {
    expect(countWords('## 标题\n\n这是 **测试** 123 abc')).toBe(8);
    expect(markdownToPlain('## 标题\n- **要点**\n![封面](cat-img://0)')).toBe('标题\n· 要点\n[图片：封面]');
  });
});
