import { describe, expect, it } from 'vitest';
import { WECHAT_THEMES } from '../constants';
import { domToMarkdown } from './htmlToMarkdown';
import { buildCopyHtml, renderBodyHtml, renderInline } from './markdown';

describe('markdown rendering & round-trip', () => {
  const theme = WECHAT_THEMES.warm;

  it('escapes HTML and renders inline bold and code safely', () => {
    const html = renderInline('这是 **重点** 和 `<script>alert(1)</script>` 文本', theme);
    expect(html).toContain('<strong');
    expect(html).toContain('重点');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('renders headings, quotes, unordered/ordered lists, hr and images', () => {
    const md = [
      '## 一、核心观点',
      '普通段落包含 **加粗**。',
      '> 一句金句引用',
      '- 要点一',
      '- 要点二',
      '1. 步骤一',
      '2. 步骤二',
      '---',
      '![封面图](cat-img://0)',
    ].join('\n\n');

    const html = renderBodyHtml(md, theme, {
      resolveImage: (src) => (src === 'cat-img://0' ? 'https://example.com/cat.png' : undefined),
    });

    expect(html).toContain('data-md="h2"');
    expect(html).toContain('data-md="quote"');
    expect(html).toContain('data-md="ul"');
    expect(html).toContain('data-md="ol"');
    expect(html).toContain('data-md="hr"');
    expect(html).toContain('https://example.com/cat.png');
  });

  it('shows placeholder for unresolved image in preview but strips it in copy html', () => {
    const md = '![封面图](cat-img://0)\n\n正文段落';
    const preview = renderBodyHtml(md, theme);
    expect(preview).toContain('图片未加载');

    const copied = buildCopyHtml({ summary: '导读文本', article: md, account: '测试号', theme });
    expect(copied).not.toContain('图片未加载');
    expect(copied).not.toContain('data-md=');
    expect(copied).toContain('导读文本');
    expect(copied).toContain('测试号');
  });

  it('round-trips rendered DOM back to Markdown via domToMarkdown', () => {
    const md = [
      '## 一、小标题',
      '第一段包含 **高亮** 和 `code`。',
      '> 金句引用',
      '- 列表项A\n- 列表项B',
      '![配图](cat-img://0)',
    ].join('\n\n');

    const root = document.createElement('div');
    root.innerHTML = renderBodyHtml(md, theme, {
      resolveImage: () => 'https://example.com/a.png',
    });

    const back = domToMarkdown(root);
    expect(back).toContain('## 一、小标题');
    expect(back).toContain('第一段包含 **高亮** 和 `code`。');
    expect(back).toContain('> 金句引用');
    expect(back).toContain('- 列表项A\n- 列表项B');
    expect(back).toContain('![配图](cat-img://0)');
  });

  it('renders GFM Markdown pipe tables into WeChat-styled HTML tables and round-trips via domToMarkdown', () => {
    const md = [
      '| 支出项目 | 年度金额 |',
      '| :--- | :---: |',
      '| 主粮口粮 | 3360 元 |',
      '| **逆子战损费** | **450 元** |',
    ].join('\n');

    const html = renderBodyHtml(md, theme);
    expect(html).toContain('<table');
    expect(html).toContain('data-md="table"');
    expect(html).toContain('<th');
    expect(html).toContain('3360 元');

    const root = document.createElement('div');
    root.innerHTML = html;
    const back = domToMarkdown(root);
    expect(back).toContain('| 支出项目 | 年度金额 |');
    expect(back).toContain('| **逆子战损费** | **450 元** |');
  });
});
