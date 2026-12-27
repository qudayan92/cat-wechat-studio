import type { ArticleAuditResult } from '../types';

const SENSITIVE_TERMS = [
  '国家级',
  '世界级',
  '全网最低',
  '全网第一',
  '绝对有效',
  '100%有效',
  '100%根治',
  '包治百病',
  '永久根治',
  '彻底根治',
  '万能神药',
  '最顶级',
  '史上最强',
];

export interface CustomAuditRules {
  /** 用户追加拦截的自定义敏感词 */
  extraBlocked: string[];
  /** 用户放行的白名单词（即使在内置敏感词中也不报错） */
  allowList: string[];
}

const MAX_PARAGRAPH_CHARS = 160;
const MAX_TITLE_CHARS = 32;

/** 平台合规与阅读体检（支持自定义敏感词与白名单） */
export function auditArticle(
  title: string,
  article: string,
  maxTitleChars = MAX_TITLE_CHARS,
  customRules?: CustomAuditRules,
): ArticleAuditResult {
  const combined = `${title}\n${article}`;
  const allowSet = new Set((customRules?.allowList || []).map((t) => t.trim()).filter(Boolean));
  const extra = (customRules?.extraBlocked || []).map((t) => t.trim()).filter(Boolean);
  const terms = [...new Set([...SENSITIVE_TERMS, ...extra])].filter((term) => !allowSet.has(term));
  const sensitiveHits = terms.filter((term) => combined.includes(term));

  const paragraphs = (article || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('![') && !line.startsWith('---'));

  let longParagraphs = 0;
  for (const p of paragraphs) {
    const clean = p.replace(/^[>\-*]\s+/, '').replace(/[*`]/g, '');
    if (Array.from(clean).length > MAX_PARAGRAPH_CHARS) {
      longParagraphs += 1;
    }
  }

  const titleTooLong = Array.from((title || '').trim()).length > maxTitleChars;

  return { sensitiveHits, longParagraphs, titleTooLong };
}
