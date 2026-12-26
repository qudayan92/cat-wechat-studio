import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { CloudDownload, CloudUpload, Download, History, Search, Trash2, Upload, X } from 'lucide-react';
import { TONE_META } from '../constants';
import { DEFAULT_PLATFORM, getPlatformSpec, type PlatformId } from '../lib/platforms';
import { formatDateTime } from '../lib/text';
import {
  downloadWorkspaceJson,
  isValidWorkspaceSnapshot,
  loadWorkspaceFromServer,
  saveWorkspaceToServer,
} from '../lib/workspaceApi';
import { useStudioStore } from '../store/useStudioStore';

export function HistoryDrawer() {
  const open = useStudioStore((s) => s.historyDrawerOpen);
  const history = useStudioStore((s) => s.history);
  const currentId = useStudioStore((s) => s.draft.id);

  const setHistoryDrawerOpen = useStudioStore((s) => s.setHistoryDrawerOpen);
  const loadFromHistory = useStudioStore((s) => s.loadFromHistory);
  const deleteFromHistory = useStudioStore((s) => s.deleteFromHistory);
  const clearHistory = useStudioStore((s) => s.clearHistory);
  const getWorkspaceSnapshot = useStudioStore((s) => s.getWorkspaceSnapshot);
  const applyWorkspaceSnapshot = useStudioStore((s) => s.applyWorkspaceSnapshot);
  const showToast = useStudioStore((s) => s.showToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [syncing, setSyncing] = useState<'save' | 'load' | null>(null);
  const [query, setQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | PlatformId>('all');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHistoryDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setHistoryDrawerOpen]);

  const presentPlatforms = useMemo(() => {
    const seen = new Set<PlatformId>();
    for (const item of history) {
      seen.add(item.platform ?? DEFAULT_PLATFORM);
    }
    return [...seen];
  }, [history]);

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      const p = item.platform ?? DEFAULT_PLATFORM;
      if (platformFilter !== 'all' && p !== platformFilter) return false;
      if (!q) return true;
      const title = (item.titles[item.selectedTitleIdx] || item.titles[0] || '').toLowerCase();
      return title.includes(q) || item.topic.toLowerCase().includes(q) || item.source.toLowerCase().includes(q);
    });
  }, [history, platformFilter, query]);

  if (!open) return null;

  const handleExportJson = () => {
    downloadWorkspaceJson(getWorkspaceSnapshot());
    showToast('已导出工作台 JSON 备份（不含 API 密钥）');
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result || ''));
        if (!isValidWorkspaceSnapshot(parsed)) {
          showToast('备份文件格式无效，请选择本工具导出的 JSON 文件', true);
          return;
        }
        applyWorkspaceSnapshot(parsed, 'JSON 备份');
        setHistoryDrawerOpen(false);
      } catch {
        showToast('解析备份文件失败，请检查文件是否完整', true);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleServerSave = async () => {
    setSyncing('save');
    try {
      const res = await saveWorkspaceToServer(getWorkspaceSnapshot());
      showToast(`已同步至本地库（含 ${res.historyCount} 篇历史稿件）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '同步本地库失败', true);
    } finally {
      setSyncing(null);
    }
  };

  const handleServerLoad = async () => {
    setSyncing('load');
    try {
      const snapshot = await loadWorkspaceFromServer();
      if (!snapshot) {
        showToast('本地库暂无备份，请先点击「同步本地库」', true);
        return;
      }
      applyWorkspaceSnapshot(snapshot, '本地库');
      setHistoryDrawerOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '读取本地库失败', true);
    } finally {
      setSyncing(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex justify-end p-0 sm:p-3 backdrop-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) setHistoryDrawerOpen(false);
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="历史稿件"
        className="glass-sheet drawer-enter w-full max-w-md sm:rounded-[26px] h-full flex flex-col overflow-hidden"
      >
        <div className="px-5 h-16 flex items-center justify-between hairline-b shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg glass-btn flex items-center justify-center text-[#F5A869]">
              <History className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <h3 className="text-sm font-semibold text-white">历史稿件（最近 {history.length} 篇）</h3>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="studio-focus px-2.5 py-1 rounded-full text-xs text-zinc-400 hover:text-red-300 hover:bg-white/[0.06] transition-colors"
              >
                清空全部
              </button>
            )}
            <button
              type="button"
              aria-label="关闭抽屉"
              onClick={() => setHistoryDrawerOpen(false)}
              className="studio-focus p-1.5 rounded-full glass-btn text-zinc-300 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* 搜索与按平台筛选 */}
        {history.length > 0 && (
          <div className="px-4 pt-3 pb-2.5 hairline-b space-y-2 shrink-0">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="text"
                aria-label="搜索历史稿件"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标题、选题或来源…"
                className="studio-focus glass-input w-full pl-8 pr-7 py-1.5 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500"
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-zinc-400 hover:text-white"
                >
                  <X className="w-3 h-3" strokeWidth={1.75} />
                </button>
              )}
            </div>

            {presentPlatforms.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setPlatformFilter('all')}
                  className={`studio-focus px-2.5 py-0.5 rounded-lg text-[11px] border transition-colors ${
                    platformFilter === 'all'
                      ? 'accent-chip-active'
                      : 'glass-subcard text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  全部
                </button>
                {presentPlatforms.map((pid) => {
                  const pSpec = getPlatformSpec(pid);
                  const active = platformFilter === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setPlatformFilter(pid)}
                      className={`studio-focus px-2.5 py-0.5 rounded-lg text-[11px] border transition-colors ${
                        active ? 'accent-chip-active' : 'glass-subcard text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {pSpec.shortName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredHistory.length === 0 ? (
            <div className="py-16 text-center text-xs text-zinc-400">
              {history.length === 0
                ? '暂无历史稿件，点击「生成内容」后会自动保存在这里。'
                : '没有匹配筛选条件的历史稿件。'}
            </div>
          ) : (
            filteredHistory.map((item) => {
              const isCurrent = item.id === currentId;
              const title = item.titles[item.selectedTitleIdx] || item.titles[0] || '未命名推文';
              const pSpec = getPlatformSpec(item.platform ?? DEFAULT_PLATFORM);
              return (
                <div
                  key={item.id}
                  onClick={() => loadFromHistory(item.id)}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-colors space-y-2 ${
                    isCurrent
                      ? 'bg-[#F5A869]/12 border border-[#F5A869]/35'
                      : 'glass-subcard hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-white leading-relaxed line-clamp-2">{title}</p>
                    <button
                      type="button"
                      aria-label="删除该历史稿件"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteFromHistory(item.id);
                      }}
                      className="studio-focus p-1 rounded-full text-zinc-500 hover:text-red-300 shrink-0 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <span className="px-2 py-0.5 rounded-full bg-[#F08A3C]/15 text-[#FAD0AA] shrink-0">
                      {pSpec.shortName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/[0.08] text-zinc-200 shrink-0">
                      {TONE_META[item.tone]?.label ?? item.tone}
                    </span>
                    <span className="truncate">{item.source}</span>
                    <span className="ml-auto font-mono tabular-nums shrink-0">{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 底部工作台备份与本地库同步栏 */}
        <div className="p-4 hairline-t shrink-0 space-y-2.5 bg-white/[0.02]">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>工作台数据备份</span>
            <span className="text-zinc-500">不含 API 密钥</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={syncing !== null}
              onClick={handleServerSave}
              className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs text-zinc-200 hover:text-white disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
              <span>{syncing === 'save' ? '同步中…' : '同步本地库'}</span>
            </button>
            <button
              type="button"
              disabled={syncing !== null}
              onClick={handleServerLoad}
              className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs text-zinc-200 hover:text-white disabled:opacity-50"
            >
              <CloudDownload className="w-3.5 h-3.5 text-zinc-300" strokeWidth={1.75} />
              <span>{syncing === 'load' ? '恢复中…' : '从本地库恢复'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="studio-focus micro-press glass-subcard hover:bg-white/[0.08] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs text-zinc-300 hover:text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>导出 JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="studio-focus micro-press glass-subcard hover:bg-white/[0.08] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs text-zinc-300 hover:text-white transition-colors"
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>导入 JSON</span>
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>
      </aside>
    </div>
  );
}
