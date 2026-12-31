export interface ParagraphDiffItem {
  index: number;
  status: 'unchanged' | 'changed' | 'added' | 'removed';
  before: string;
  after: string;
}

function splitParagraphs(text: string): string[] {
  return (text || '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** 按自然段生成润色/去 AI 味前后的结构化 Diff（支持逐段还原） */
export function computeParagraphDiff(beforeText: string, afterText: string): ParagraphDiffItem[] {
  const beforeList = splitParagraphs(beforeText);
  const afterList = splitParagraphs(afterText);
  const maxLen = Math.max(beforeList.length, afterList.length);
  const items: ParagraphDiffItem[] = [];

  for (let i = 0; i < maxLen; i++) {
    const b = beforeList[i] ?? '';
    const a = afterList[i] ?? '';
    if (b === a) {
      items.push({ index: i, status: 'unchanged', before: b, after: a });
    } else if (!b && a) {
      items.push({ index: i, status: 'added', before: '', after: a });
    } else if (b && !a) {
      items.push({ index: i, status: 'removed', before: b, after: '' });
    } else {
      items.push({ index: i, status: 'changed', before: b, after: a });
    }
  }
  return items;
}

/** 将指定索引的改动段落还原为优化前原文 */
export function revertParagraphInArticle(
  currentArticle: string,
  index: number,
  beforeParagraph: string,
): string {
  const list = splitParagraphs(currentArticle);
  if (!beforeParagraph) {
    list.splice(index, 1);
  } else if (index < list.length) {
    list[index] = beforeParagraph;
  } else {
    list.push(beforeParagraph);
  }
  return list.join('\n\n');
}
