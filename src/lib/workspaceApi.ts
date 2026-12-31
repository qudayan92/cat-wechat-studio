import type { NarrativeArcId } from './narrativeArcs';
import type {
  AccountProfile,
  CatProfile,
  ChecklistItem,
  DouyinCardSpec,
  Draft,
  SavedTopic,
  ScheduleItem,
  SnippetItem,
  StyleSample,
} from '../types';

export interface WorkspaceSnapshot {
  version: number;
  updatedAt: number;
  draft: Draft;
  history: Draft[];
  profiles: AccountProfile[];
  activeProfileId: string;
  savedTopics: SavedTopic[];
  checklist: ChecklistItem[];
  schedule?: ScheduleItem[];
  snippets?: SnippetItem[];
  catProfiles?: CatProfile[];
  activeCatId?: string | null;
  coStarCatIds?: string[];
  narrativeArc?: NarrativeArcId;
  useWinningFormula?: boolean;
  styleSamples?: StyleSample[];
  activeStyleSampleId?: string | null;
  douyinCard?: DouyinCardSpec;
}

export function isValidWorkspaceSnapshot(input: unknown): input is WorkspaceSnapshot {
  if (!input || typeof input !== 'object') return false;
  const obj = input as Record<string, unknown>;
  if (!obj.draft || typeof obj.draft !== 'object') return false;
  const draft = obj.draft as Record<string, unknown>;
  return typeof draft.article === 'string' && Array.isArray(draft.titles);
}

export function downloadWorkspaceJson(snapshot: WorkspaceSnapshot): void {
  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cat-studio-backup-${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function saveWorkspaceToServer(
  snapshot: WorkspaceSnapshot,
): Promise<{ updatedAt: number; historyCount: number }> {
  const res = await fetch('/api/workspace', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    updatedAt?: number;
    historyCount?: number;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `同步失败 (HTTP ${res.status})`);
  }
  return { updatedAt: data.updatedAt || Date.now(), historyCount: data.historyCount ?? snapshot.history.length };
}

export async function loadWorkspaceFromServer(): Promise<WorkspaceSnapshot | null> {
  const res = await fetch('/api/workspace', { cache: 'no-store' });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    exists?: boolean;
    error?: string;
    data?: unknown;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `读取失败 (HTTP ${res.status})`);
  }
  if (!data.exists || !data.data) return null;
  if (!isValidWorkspaceSnapshot(data.data)) {
    throw new Error('本地库备份文件格式损坏');
  }
  return data.data;
}
