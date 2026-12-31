import { describe, expect, it } from 'vitest';
import {
  buildUsageCsv,
  estimateCredits,
  formatCompactTokens,
  parseGeminiUsageMetadata,
  summarizeUsage,
  summarizeUsageByModel,
} from './usage';
import { useStudioStore } from '../store/useStudioStore';

describe('model usage metering & summary', () => {
  it('estimates APIZ credits accurately from input, text output, and image output tokens', () => {
    // 1M input (1020) + 0 text out + 0 image = 1020
    expect(estimateCredits({ promptTokens: 1_000_000, completionTokens: 0, imageTokens: 0 })).toBe(1020);
    // 1K image (~1120 tokens * 20400 / 1M = 22.85 credits)
    expect(estimateCredits({ promptTokens: 100, completionTokens: 0, imageTokens: 1120 })).toBe(22.95);
  });

  it('parses Gemini usageMetadata and falls back to nominal size tokens cleanly', () => {
    const parsed = parseGeminiUsageMetadata(
      { promptTokenCount: 240, candidatesTokenCount: 1600, thoughtsTokenCount: 480, totalTokenCount: 1840 },
      '1K',
    );
    expect(parsed.promptTokens).toBe(240);
    expect(parsed.imageTokens).toBe(1120);
    expect(parsed.completionTokens).toBe(480);
    expect(parsed.totalTokens).toBe(1840);

    const fallback = parseGeminiUsageMetadata(null, '2K');
    expect(fallback.imageTokens).toBe(1680);
    expect(fallback.totalTokens).toBe(1680);
  });

  it('summarizes today vs total usage and formats compact token strings', () => {
    const now = new Date(2026, 11, 26, 18, 0, 0);
    const yesterday = new Date(2026, 11, 25, 10, 0, 0).getTime();
    const summary = summarizeUsage(
      [
        {
          id: 'u1',
          timestamp: now.getTime() - 1000,
          model: 'gemini-nano-banana-3',
          kind: 'image',
          promptTokens: 120,
          completionTokens: 200,
          imageTokens: 1120,
          totalTokens: 1440,
          estimatedCredits: 24,
        },
        {
          id: 'u2',
          timestamp: yesterday,
          model: 'gpt-4o-mini',
          kind: 'text',
          promptTokens: 500,
          completionTokens: 1000,
          imageTokens: 0,
          totalTokens: 1500,
          estimatedCredits: 5.61,
        },
      ],
      now,
    );

    expect(summary.todayTokens).toBe(1440);
    expect(summary.todayCalls).toBe(1);
    expect(summary.totalTokens).toBe(2940);
    expect(summary.totalCalls).toBe(2);
    expect(summary.imageTokens).toBe(1120);
    expect(summary.textTokens).toBe(1500);

    expect(formatCompactTokens(850)).toBe('850');
    expect(formatCompactTokens(1440)).toBe('1.4k');
    expect(formatCompactTokens(1_250_000)).toBe('1.25M');
  });

  it('records and clears usage in store cleanly', () => {
    useStudioStore.getState().clearUsageRecords();
    useStudioStore.getState().recordModelUsage({
      model: 'gemini-nano-banana-3',
      kind: 'image',
      promptTokens: 100,
      completionTokens: 0,
      imageTokens: 1120,
      totalTokens: 1220,
      detail: '封面横图 · 21:9 · 1K',
    });
    expect(useStudioStore.getState().usageRecords).toHaveLength(1);
    expect(useStudioStore.getState().usageRecords[0].estimatedCredits).toBe(22.95);

    useStudioStore.getState().clearUsageRecords();
    expect(useStudioStore.getState().usageRecords).toHaveLength(0);
  });

  it('aggregates usage breakdown by model and builds UTF-8 CSV export', () => {
    const records = [
      {
        id: 'm1',
        timestamp: 1700000000000,
        model: 'gemini-nano-banana-3',
        kind: 'image' as const,
        promptTokens: 100,
        completionTokens: 0,
        imageTokens: 1120,
        totalTokens: 1220,
        estimatedCredits: 22.95,
        detail: '封面图',
      },
      {
        id: 'm2',
        timestamp: 1700000001000,
        model: 'gpt-4o-mini',
        kind: 'text' as const,
        promptTokens: 500,
        completionTokens: 1000,
        imageTokens: 0,
        totalTokens: 1500,
        estimatedCredits: 5.61,
        detail: '生成推文',
      },
    ];
    const breakdown = summarizeUsageByModel(records);
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].model).toBe('gemini-nano-banana-3');
    expect(breakdown[0].sharePct).toBe(80);

    const csv = buildUsageCsv(records);
    expect(csv).toContain('gemini-nano-banana-3');
    expect(csv).toContain('gpt-4o-mini');
    expect(csv).toContain('封面图');
  });
});
