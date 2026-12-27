import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error ESM server module without declaration file
import { buildGeminiGeneratePayload, extractGeminiImageResult, GeminiGatewayError, generateGeminiNanoBananaImage, normalizeGeminiRootUrl } from '../../server/geminiImageClient.mjs';
import { inferGeminiAspectRatio, isGeminiNanoBananaModel, parseDataUrlToInlineData } from './geminiImage';

describe('gemini-nano-banana-3 native client', () => {
  it('strips /v1 and /v1beta suffixes from APIZ root URL', () => {
    expect(normalizeGeminiRootUrl('https://api.apiz.ai/v1')).toBe('https://api.apiz.ai');
    expect(normalizeGeminiRootUrl('https://api.apiz.ai/v1beta/')).toBe('https://api.apiz.ai');
    expect(normalizeGeminiRootUrl('https://api.apiz.ai')).toBe('https://api.apiz.ai');
  });

  it('builds spec-compliant Gemini native payload without forbidden fields', () => {
    const payload = buildGeminiGeneratePayload({
      prompt: 'A minimalist studio shot of an orange tabby cat',
      aspectRatio: '21:9',
      imageSize: '2K',
      background: 'TRANSPARENT',
      thinkingLevel: 'HIGH',
    });

    expect(payload.contents[0].role).toBe('user');
    expect(payload.contents[0].parts[0].text).toContain('orange tabby cat');
    expect(payload.generationConfig.responseModalities).toEqual(['TEXT', 'IMAGE']);
    expect(payload.generationConfig.imageConfig).toEqual({
      aspectRatio: '21:9',
      imageSize: '2K',
      background: 'TRANSPARENT',
    });
    expect(payload.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'HIGH' });
    // 严禁传给上游的字段
    expect(payload.generationConfig.seed).toBeUndefined();
    expect(payload.generationConfig.temperature).toBeUndefined();
    expect(payload.generationConfig.topP).toBeUndefined();
    expect(payload.generationConfig.maxOutputTokens).toBeUndefined();
  });

  it('rejects invalid aspectRatio and imageSize with 400 error', () => {
    expect(() =>
      buildGeminiGeneratePayload({ prompt: 'cat', aspectRatio: '7:5' }),
    ).toThrow(GeminiGatewayError);
    expect(() =>
      buildGeminiGeneratePayload({ prompt: 'cat', imageSize: '16K' }),
    ).toThrow(GeminiGatewayError);
  });

  it('extracts inlineData image and caption text from Gemini response', () => {
    const result = extractGeminiImageResult({
      candidates: [
        {
          content: {
            parts: [
              { text: 'Generated cat cover' },
              { inlineData: { mimeType: 'image/png', data: 'iVBORw0KGgo=' } },
            ],
          },
        },
      ],
    });

    expect(result.imageUrl).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(result.text).toBe('Generated cat cover');
  });

  it('sends x-goog-api-key header to /v1beta/models/gemini-nano-banana-3:generateContent and handles non-2xx errors', async () => {
    const mockFetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'AAAA' } }] } },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const ok = await generateGeminiNanoBananaImage(
      { prompt: 'cute cat', aspectRatio: '16:9', apiKey: 'sk-unit-test' },
      mockFetch,
    );
    expect(ok.imageUrl).toBe('data:image/png;base64,AAAA');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe('https://api.apiz.ai/v1beta/models/gemini-nano-banana-3:generateContent');
    expect(calledInit.headers['x-goog-api-key']).toBe('sk-unit-test');

    const failFetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'Invalid API key' } }), { status: 401 }),
    );
    await expect(
      generateGeminiNanoBananaImage({ prompt: 'cute cat', apiKey: 'sk-bad' }, failFetch),
    ).rejects.toMatchObject({ status: 401, code: 'AUTH_ERROR', retryable: false });
  });

  it('maps WeChat image prompt labels to official aspect ratios', () => {
    expect(isGeminiNanoBananaModel('gemini-nano-banana-3')).toBe(true);
    expect(isGeminiNanoBananaModel('dall-e-3')).toBe(false);
    expect(inferGeminiAspectRatio('封面横图 (2.35:1)', 0)).toBe('21:9');
    expect(inferGeminiAspectRatio('正文配图 (4:3)', 1)).toBe('4:3');
    expect(inferGeminiAspectRatio('结尾图 (1:1)', 2)).toBe('1:1');
  });

  it('builds spec-compliant UPSCALE payload (pure inlineData, no text/aspectRatio) and parses data URLs', () => {
    const inline = parseDataUrlToInlineData('data:image/png;base64,iVBORw0KGgo=');
    expect(inline).toEqual({ mimeType: 'image/png', data: 'iVBORw0KGgo=' });
    expect(parseDataUrlToInlineData('https://example.com/cat.png')).toBeNull();

    const payload = buildGeminiGeneratePayload({
      task: 'UPSCALE',
      imageSize: '2K',
      aspectRatio: '16:9',
      prompt: 'should be ignored for UPSCALE',
      referenceImages: [inline!],
    });
    expect(payload.contents[0].parts).toEqual([{ inlineData: inline }]);
    expect(payload.generationConfig.imageConfig.task).toBe('UPSCALE');
    expect(payload.generationConfig.imageConfig.imageSize).toBe('2K');
    expect(payload.generationConfig.imageConfig.aspectRatio).toBeUndefined();
  });
});
