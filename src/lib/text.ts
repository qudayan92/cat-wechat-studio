/** 统计正文有效字数：中文按字、英文/数字按词 */
export function countWords(md: string): number {
  const text = (md || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^([-*]|\d+[.、)])\s+/gm, '')
    .replace(/[*`]/g, '');
  const cjk = text.match(/[\u3400-\u9fff\uf900-\ufaff]/g)?.length ?? 0;
  const latin = text.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, ' ').match(/[A-Za-z0-9]+(?:[.'-][A-Za-z0-9]+)*/g)?.length ?? 0;
  return cjk + latin;
}

/** 按每分钟 400 字估算阅读时长 */
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 400));

/** 去除 Markdown 标记，得到适合粘贴到任意平台的纯文本 */
export function markdownToPlain(md: string): string {
  return (md || '')
    .replace(/^!\[([^\]]*)\]\([^)]*\)$/gm, '[图片：$1]')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*]\s+/gm, '· ')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

export function formatDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  return `${formatDate(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
