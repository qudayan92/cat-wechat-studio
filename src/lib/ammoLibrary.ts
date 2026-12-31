import type { SnippetCategory, SnippetItem } from '../types';

export type AmmoFilterCategory = 'all' | SnippetCategory;

export const AMMO_CATEGORY_META: Record<SnippetCategory, { label: string; badgeClass: string; defaultPlacement: 'opening' | 'closing' }> = {
  hook: {
    label: '开篇钩子',
    badgeClass: 'bg-[#F08A3C]/18 text-[#FAD0AA]',
    defaultPlacement: 'opening',
  },
  warm_quote: {
    label: '治愈泪点',
    badgeClass: 'bg-emerald-500/15 text-emerald-300',
    defaultPlacement: 'closing',
  },
  roast_ammo: {
    label: '逆子槽点',
    badgeClass: 'bg-amber-500/15 text-amber-200',
    defaultPlacement: 'closing',
  },
  cta: {
    label: '互动神问',
    badgeClass: 'bg-sky-500/15 text-sky-300',
    defaultPlacement: 'closing',
  },
  quote: {
    label: '干货口诀',
    badgeClass: 'bg-white/[0.08] text-zinc-300',
    defaultPlacement: 'closing',
  },
  profile: {
    label: '猫咪档案',
    badgeClass: 'bg-white/[0.08] text-zinc-300',
    defaultPlacement: 'opening',
  },
  disclaimer: {
    label: '免责声明',
    badgeClass: 'bg-white/[0.07] text-zinc-400',
    defaultPlacement: 'closing',
  },
};

/** 按分类与关键词过滤猫宠情绪弹药库 */
export function filterAmmoItems(
  items: SnippetItem[],
  category: AmmoFilterCategory = 'all',
  query = '',
): SnippetItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    return item.title.toLowerCase().includes(q) || item.content.toLowerCase().includes(q);
  });
}

/** 将弹药库素材精准插入正文开篇或正文收尾（自动避开并保留文末 #话题标签 在最后） */
export function insertAmmoIntoArticle(
  article: string,
  content: string,
  placement: 'opening' | 'closing' = 'closing',
): string {
  const trimmedArticle = article.trim();
  const trimmedContent = content.trim();
  if (!trimmedContent) return article;
  if (!trimmedArticle) return trimmedContent;

  if (placement === 'opening') {
    return `${trimmedContent}\n\n${trimmedArticle}`;
  }

  const paragraphs = trimmedArticle.split(/\n{2,}/);
  const last = paragraphs[paragraphs.length - 1] || '';
  const hasTrailingTags = /^#[^\s#]+/.test(last.trim());
  const insertIdx = hasTrailingTags ? Math.max(1, paragraphs.length - 1) : paragraphs.length;
  paragraphs.splice(insertIdx, 0, trimmedContent);
  return paragraphs.join('\n\n');
}
