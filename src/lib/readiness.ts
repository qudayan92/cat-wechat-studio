import { auditArticle, type CustomAuditRules } from './audit';
import { detectAiFlavor } from './deai';
import { validateDouyinCard } from './douyinCard';
import { getPlatformSpec, type PlatformId } from './platforms';
import type { DouyinCardSpec, Draft } from '../types';

export type ReadinessFixAction = 'compose' | 'titles' | 'desensitize' | 'deai' | 'split' | 'images';

export interface ReadinessCheckItem {
  id: 'title' | 'compliance' | 'deai' | 'paragraphs' | 'images' | 'dual' | 'dedup' | 'click_only' | 'disclaimer';
  label: string;
  passed: boolean;
  detail: string;
  fixAction: ReadinessFixAction;
  fixLabel: string;
}

export interface PublishReadinessReport {
  passedCount: number;
  totalCount: number;
  score: number;
  items: ReadinessCheckItem[];
}

/** 发布前 5 维自动化质检：针对抖音兴趣卡启用官方双结构专项审核；其余平台启用图文 5 维质检 */
export function evaluatePublishReadiness(
  draft: Draft,
  platform: PlatformId,
  auditRules?: CustomAuditRules,
  douyinCard?: DouyinCardSpec,
): PublishReadinessReport {
  if (platform === 'douyin_card' && douyinCard) {
    const cardAudit = validateDouyinCard(douyinCard);
    const hasCover = draft.imagePrompts.some((p) => Boolean(p.imageUrl));
    const items: ReadinessCheckItem[] = [
      ...cardAudit.checks.map((c) => ({
        id: c.id as ReadinessCheckItem['id'],
        label: c.label,
        passed: c.ok,
        detail: c.detail,
        fixAction: 'compose' as ReadinessFixAction,
        fixLabel: '去完善',
      })),
      {
        id: 'images',
        label: '卡面主图就绪（上线需转平台 HTTPS）',
        passed: hasCover,
        detail: hasCover
          ? '已生成卡面主图（同步 CLI 时需上传为抖音官方 HTTPS 地址）'
          : '尚未生成 9:16 卡面背景主图，建议先去配图工作区出图',
        fixAction: 'images',
        fixLabel: '去配图',
      },
    ];
    const passedCount = items.filter((it) => it.passed).length;
    return {
      passedCount,
      totalCount: items.length,
      score: Math.round((passedCount / items.length) * 100),
      items,
    };
  }

  const spec = getPlatformSpec(platform);
  const title = (draft.titles[draft.selectedTitleIdx] || draft.titles[0] || '').trim();
  const titleLen = Array.from(title).length;
  const audit = auditArticle(title, draft.article || '', spec.titleMaxLen, auditRules);
  const deai = detectAiFlavor(draft.article || '');

  const totalSlots = draft.imagePrompts.length;
  const readyImages = draft.imagePrompts.filter((p) => Boolean(p.imageUrl)).length;

  const items: ReadinessCheckItem[] = [
    {
      id: 'title',
      label: `${spec.shortName}标题规范`,
      passed: titleLen > 0 && !audit.titleTooLong,
      detail:
        titleLen === 0
          ? '尚未填写标题'
          : audit.titleTooLong
            ? `当前 ${titleLen} 字，超出建议上限 ${spec.titleMaxLen} 字`
            : `当前 ${titleLen} / ${spec.titleMaxLen} 字，长度适中`,
      fixAction: 'titles',
      fixLabel: '去改标题',
    },
    {
      id: 'compliance',
      label: '违禁词与极限词风控',
      passed: audit.sensitiveHits.length === 0,
      detail:
        audit.sensitiveHits.length === 0
          ? '未命中平台极限词或自定义敏感词'
          : `命中 ${audit.sensitiveHits.length} 处：${audit.sensitiveHits.slice(0, 3).join('、')}`,
      fixAction: 'desensitize',
      fixLabel: '一键脱敏',
    },
    {
      id: 'deai',
      label: 'AI 味与朱雀检测风险',
      passed: deai.riskScore < 35,
      detail:
        deai.riskScore < 35
          ? `风险分 ${deai.riskScore}/100（${deai.level}）`
          : `风险分 ${deai.riskScore}/100（${deai.level}，建议去 AI 味）`,
      fixAction: 'deai',
      fixLabel: '去 AI 味',
    },
    {
      id: 'paragraphs',
      label: '移动端阅读分段',
      passed: audit.longParagraphs === 0,
      detail:
        audit.longParagraphs === 0
          ? '无超长自然段，移动端阅读流畅'
          : `发现 ${audit.longParagraphs} 处超 160 字长段，建议拆分`,
      fixAction: 'split',
      fixLabel: '一键分段',
    },
    {
      id: 'images',
      label: '配图就绪度',
      passed: totalSlots > 0 && readyImages >= totalSlots,
      detail:
        totalSlots === 0
          ? '当前稿件暂无配图槽位'
          : readyImages >= totalSlots
            ? `已就绪 ${readyImages}/${totalSlots} 张配图`
            : `已就绪 ${readyImages}/${totalSlots} 张，还差 ${totalSlots - readyImages} 张`,
      fixAction: 'images',
      fixLabel: '去配图',
    },
  ];

  const passedCount = items.filter((it) => it.passed).length;
  return {
    passedCount,
    totalCount: items.length,
    score: Math.round((passedCount / items.length) * 100),
    items,
  };
}
