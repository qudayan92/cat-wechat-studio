/**
 * 将纸面直接编辑后的 DOM 还原为 Markdown，使右侧编辑与左侧源码保持同步。
 * 依赖 renderBodyHtml 输出的 data-md 标记；对 contenteditable 产生的未知元素按段落处理。
 */

function inlineToMd(node: Node): string {
  let out = '';
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      out += (child.textContent || '').replace(/\u00a0/g, ' ');
      return;
    }
    if (!(child instanceof HTMLElement)) return;
    const tag = child.tagName;
    if (tag === 'BR') {
      out += '\n';
    } else if (tag === 'STRONG' || tag === 'B') {
      const inner = inlineToMd(child);
      out += inner.trim() ? `**${inner.trim()}**` : inner;
    } else if (tag === 'CODE') {
      const t = child.textContent || '';
      out += t ? '`' + t + '`' : '';
    } else {
      out += inlineToMd(child);
    }
  });
  return out;
}

const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();

function paragraphs(s: string): string[] {
  return s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

function listItems(el: Element, ordered: boolean): string {
  const items = Array.from(el.children).filter((c) => c.tagName === 'LI');
  return items
    .map((li, i) => `${ordered ? `${i + 1}.` : '-'} ${oneLine(inlineToMd(li))}`)
    .filter((l) => !/^(-|\d+\.)\s*$/.test(l))
    .join('\n');
}

function blockToMd(el: Element): string[] {
  const kind = el.getAttribute('data-md');
  switch (kind) {
    case 'h2': {
      const t = oneLine(inlineToMd(el));
      return t ? [`## ${t}`] : [];
    }
    case 'h3': {
      const t = oneLine(inlineToMd(el));
      return t ? [`### ${t}`] : [];
    }
    case 'quote': {
      const t = oneLine(inlineToMd(el));
      return t ? [`> ${t}`] : [];
    }
    case 'ul':
    case 'ol': {
      const t = listItems(el, kind === 'ol');
      return t ? [t] : [];
    }
    case 'table': {
      const rows = Array.from(el.querySelectorAll('tr'));
      if (rows.length === 0) return [];
      const mdRows: string[] = [];
      rows.forEach((tr, rIdx) => {
        const cells = Array.from(tr.querySelectorAll('th, td')).map((c) => oneLine(inlineToMd(c)));
        if (cells.length === 0) return;
        mdRows.push(`| ${cells.join(' | ')} |`);
        if (rIdx === 0) {
          mdRows.push(`| ${cells.map(() => '---').join(' | ')} |`);
        }
      });
      return mdRows.length > 0 ? [mdRows.join('\n')] : [];
    }
    case 'img':
      return [`![${el.getAttribute('data-alt') || ''}](${el.getAttribute('data-src') || ''})`];
    case 'hr':
      return ['---'];
    case 'p':
      return paragraphs(inlineToMd(el));
    default:
      break;
  }
  const tag = el.tagName;
  if (tag === 'UL' || tag === 'OL') {
    const t = listItems(el, tag === 'OL');
    return t ? [t] : [];
  }
  if (tag === 'HR') return ['---'];
  // contenteditable 可能生成包裹已有块的 div
  if (el.querySelector('[data-md]')) return childrenToBlocks(el);
  return paragraphs(inlineToMd(el));
}

function childrenToBlocks(root: Element): string[] {
  const blocks: string[] = [];
  let pendingInline = '';
  const flush = () => {
    blocks.push(...paragraphs(pendingInline));
    pendingInline = '';
  };
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      pendingInline += node.textContent || '';
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (['STRONG', 'B', 'CODE', 'SPAN', 'BR', 'EM', 'I'].includes(node.tagName) && !node.hasAttribute('data-md')) {
      const wrap = document.createElement('div');
      wrap.appendChild(node.cloneNode(true));
      pendingInline += inlineToMd(wrap);
      return;
    }
    flush();
    blocks.push(...blockToMd(node));
  });
  flush();
  return blocks;
}

export function domToMarkdown(root: Element): string {
  return childrenToBlocks(root).join('\n\n');
}
