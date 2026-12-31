import type { PlatformId } from './platforms';
import type { Tone } from '../types';

export type LiveEmotionType = 'warm' | 'roast' | 'insight';

export interface LiveHotspotSourceStatus {
  name: string;
  ok: boolean;
  count: number;
}

export interface LiveHotspotItem {
  id: string;
  source: string;
  rawTitle: string;
  topic: string;
  heatText: string;
  heatScore: number;
  url: string;
  isPetNative: boolean;
  emotion: LiveEmotionType;
  emotionLabel: string;
  tone: Tone;
  platform: PlatformId;
  tag: string;
  reason: string;
  resonanceKeywords?: string[];
  isSurging?: boolean;
  heatDeltaText?: string;
}

export interface LiveHotspotsResponse {
  ok: boolean;
  fetchedAt: number;
  cached: boolean;
  staleFallback?: boolean;
  sources: LiveHotspotSourceStatus[];
  items: LiveHotspotItem[];
  error?: string;
}

export async function fetchLiveHotspotsApi(force = false): Promise<LiveHotspotsResponse> {
  const res = await fetch(`/api/hotspots/live${force ? '?force=1' : ''}`, { cache: 'no-store' });
  const data = (await res.json().catch(() => ({}))) as Partial<LiveHotspotsResponse>;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `实时猫宠爆款抓取失败 (HTTP ${res.status})`);
  }
  return {
    ok: true,
    fetchedAt: data.fetchedAt || Date.now(),
    cached: Boolean(data.cached),
    staleFallback: Boolean(data.staleFallback),
    sources: Array.isArray(data.sources) ? data.sources : [],
    items: Array.isArray(data.items) ? data.items : [],
  };
}
