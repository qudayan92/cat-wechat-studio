export interface UsageRecord {
  id: string;
  timestamp: number;
  model: string;
  kind: 'text' | 'image';
  promptTokens: number;
  completionTokens: number;
  imageTokens: number;
  totalTokens: number;
  /** 按 APIZ 公开计费标准估算的积分（1M 输入=1020，1M 输出=5100，1M 图像=20400） */
  estimatedCredits: number;
  detail?: string;
}

export interface GatewayQuotaSnapshot {
  supported: boolean;
  source?: string;
  totalUsd?: number | null;
  usedUsd?: number | null;
  remainingUsd?: number | null;
  note: string;
  checkedAt: number;
}

export interface UsageSummary {
  todayTokens: number;
  todayCredits: number;
  todayCalls: number;
  totalTokens: number;
  totalCredits: number;
  totalCalls: number;
  textTokens: number;
  imageTokens: number;
}

const IMAGE_SIZE_NOMINAL_TOKENS: Record<string, number> = {
  '1K': 1120,
  '2K': 1680,
  '4K': 3780,
  '8K': 11340,
};

/** 按 APIZ 规范估算消耗积分（保留 2 位小数） */
export function estimateCredits(params: {
  promptTokens: number;
  completionTokens: number;
  imageTokens: number;
}): number {
  const inputCost = (Math.max(0, params.promptTokens) / 1_000_000) * 1020;
  const textOutCost = (Math.max(0, params.completionTokens) / 1_000_000) * 5100;
  const imgOutCost = (Math.max(0, params.imageTokens) / 1_000_000) * 20400;
  return Number((inputCost + textOutCost + imgOutCost).toFixed(2));
}

/** 从 Gemini usageMetadata 解析真实 Token 消耗（兼容缺省字段与标称图像 Token） */
export function parseGeminiUsageMetadata(
  usageMetadata: Record<string, unknown> | null | undefined,
  imageSize: string = '1K',
): { promptTokens: number; completionTokens: number; imageTokens: number; totalTokens: number } {
  const promptTokens = Number(usageMetadata?.promptTokenCount) || 0;
  const thoughtsTokens = Number(usageMetadata?.thoughtsTokenCount) || 0;
  const candidatesTokens = Number(usageMetadata?.candidatesTokenCount) || 0;
  const nominalImg = IMAGE_SIZE_NOMINAL_TOKENS[imageSize.toUpperCase()] ?? 1120;

  // 若上游返回 candidatesTokenCount，优先区分图像输出与思考输出
  const imageTokens = candidatesTokens > 0 ? Math.min(candidatesTokens, nominalImg) : nominalImg;
  const completionTokens = Math.max(thoughtsTokens, Math.max(0, candidatesTokens - imageTokens));
  const totalTokens =
    Number(usageMetadata?.totalTokenCount) || promptTokens + completionTokens + imageTokens;

  return { promptTokens, completionTokens, imageTokens, totalTokens };
}

/** 汇总今日与累计模型消耗 */
export function summarizeUsage(records: UsageRecord[], now: Date = new Date()): UsageSummary {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let todayTokens = 0;
  let todayCredits = 0;
  let todayCalls = 0;
  let totalTokens = 0;
  let totalCredits = 0;
  let textTokens = 0;
  let imageTokens = 0;

  for (const r of records) {
    totalTokens += r.totalTokens;
    totalCredits += r.estimatedCredits;
    if (r.kind === 'image') {
      imageTokens += r.imageTokens || r.totalTokens;
    } else {
      textTokens += r.totalTokens;
    }
    if (r.timestamp >= startOfToday) {
      todayTokens += r.totalTokens;
      todayCredits += r.estimatedCredits;
      todayCalls += 1;
    }
  }

  return {
    todayTokens,
    todayCredits: Number(todayCredits.toFixed(2)),
    todayCalls,
    totalTokens,
    totalCredits: Number(totalCredits.toFixed(2)),
    totalCalls: records.length,
    textTokens,
    imageTokens,
  };
}

/** 格式化 Token 数量为紧凑易读文本 */
export function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}k`;
  return String(Math.round(tokens));
}

export interface ModelUsageBreakdown {
  model: string;
  kind: 'text' | 'image';
  calls: number;
  totalTokens: number;
  estimatedCredits: number;
  sharePct: number;
}

/** 按模型汇总调用次数、Token 与积分占比 */
export function summarizeUsageByModel(records: UsageRecord[]): ModelUsageBreakdown[] {
  if (records.length === 0) return [];
  const map = new Map<string, { model: string; kind: 'text' | 'image'; calls: number; totalTokens: number; credits: number }>();
  let totalCredits = 0;

  for (const r of records) {
    const key = `${r.kind}__${r.model}`;
    const cur = map.get(key) || { model: r.model, kind: r.kind, calls: 0, totalTokens: 0, credits: 0 };
    cur.calls += 1;
    cur.totalTokens += r.totalTokens;
    cur.credits += r.estimatedCredits;
    totalCredits += r.estimatedCredits;
    map.set(key, cur);
  }

  return [...map.values()]
    .map((m) => ({
      model: m.model,
      kind: m.kind,
      calls: m.calls,
      totalTokens: m.totalTokens,
      estimatedCredits: Number(m.credits.toFixed(2)),
      sharePct: totalCredits > 0 ? Math.round((m.credits / totalCredits) * 100) : Math.round((m.calls / records.length) * 100),
    }))
    .sort((a, b) => b.estimatedCredits - a.estimatedCredits || b.totalTokens - a.totalTokens);
}

/** 导出模型调用消耗明细为 UTF-8 BOM CSV（适配 Excel 对账） */
export function buildUsageCsv(records: UsageRecord[]): string {
  const header = '时间,类型,模型,输入Token,输出Token,图像Token,总Token,估算积分,备注';
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = records.map((r) =>
    [
      new Date(r.timestamp).toISOString(),
      r.kind === 'image' ? '图像' : '文本',
      esc(r.model),
      r.promptTokens,
      r.completionTokens,
      r.imageTokens,
      r.totalTokens,
      r.estimatedCredits,
      esc(r.detail || ''),
    ].join(','),
  );
  return `\uFEFF${[header, ...rows].join('\n')}`;
}

/** 调用本地后端实时拉取 APIZ / OpenAI 兼容网关额度消耗 */
export async function fetchGatewayQuota(opts: {
  endpoint?: string;
  apiKey?: string;
} = {}): Promise<GatewayQuotaSnapshot> {
  const res = await fetch('/api/usage/gateway', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpoint: opts.endpoint || undefined,
      apiKey: opts.apiKey || undefined,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<GatewayQuotaSnapshot> & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `查询网关消耗失败 (HTTP ${res.status})`);
  }
  return {
    supported: Boolean(data.supported),
    source: data.source,
    totalUsd: data.totalUsd ?? null,
    usedUsd: data.usedUsd ?? null,
    remainingUsd: data.remainingUsd ?? null,
    note: data.note || '已刷新网关状态',
    checkedAt: data.checkedAt || Date.now(),
  };
}
