import { describe, expect, it } from 'vitest';
import { buildPlainTextExport } from './exporter';
import { computeReadingStats, parseArticleBlocks } from './longImageExporter';
import type { Draft } from '../types';

describe('longImageExporter & plain text export', () => {
  it('computes reading char count and estimated minutes', () => {
    const shortStats = computeReadingStats('## 标题\n\n猫咪每天要喝足水。');
    expect(shortStats.chars).toBe(11);
    expect(shortStats.minutes).toBe(1);

    const longText = '猫'.repeat(1200);
    const longStats = computeReadingStats(longText);
    expect(longStats.chars).toBe(1200);
    expect(longStats.minutes).toBe(3);
  });

  it('parses markdown headings, quotes, bullets, and paragraphs into clean blocks', () => {
    const md = [
      '## 一、核心原则',
      '### 1.1 观察饮水',
      '> 温馨提示：**每天换水**很关键',
      '- 使用宽口陶瓷碗',
      '![封面](img://0)',
      '这是普通正文段落，包含`代码`标记。',
    ].join('\n');

    const blocks = parseArticleBlocks(md);
    expect(blocks).toEqual([
      { type: 'h2', text: '一、核心原则' },
      { type: 'h3', text: '1.1 观察饮水' },
      { type: 'quote', text: '温馨提示：每天换水很关键' },
      { type: 'bullet', text: '使用宽口陶瓷碗' },
      { type: 'paragraph', text: '这是普通正文段落，包含代码标记。' },
    ]);
  });

  it('builds clean plain text export with title, summary, body, and account signature', () => {
    const draft: Draft = {
      id: 'exp1',
      createdAt: 1700000000000,
      topic: '猫咪喝水',
      tone: 'science',
      source: '零密钥即时引擎',
      selectedTitleIdx: 0,
      titles: ['冬天怎么让猫咪多喝水'],
      summary: '3个实操骗水技巧',
      article: '## 换个水碗\n\n**陶瓷宽口碗**更受猫咪欢迎。',
      imagePrompts: [],
    };
    const out = buildPlainTextExport(draft, '深夜猫咖治愈馆');
    expect(out).toContain('冬天怎么让猫咪多喝水');
    expect(out).toContain('导读：3个实操骗水技巧');
    expect(out).toContain('陶瓷宽口碗更受猫咪欢迎。');
    expect(out).toContain('—— 深夜猫咖治愈馆');
  });
});
