import { useCallback, useEffect, useRef, useState } from 'react';
import { HistoryDrawer } from './components/HistoryDrawer';
import { PreviewStage } from './components/PreviewStage';
import { ShortcutModal } from './components/ShortcutModal';
import { Sidebar } from './components/Sidebar';
import { SubPanel } from './components/SubPanel';
import { Toast } from './components/Toast';
import { isApiReady } from './lib/api';
import { loadStorage, saveStorage, STORAGE_KEYS } from './lib/storage';
import { useStudioStore } from './store/useStudioStore';

interface LayoutPrefs {
  sidebarCollapsed: boolean;
  sidebarWidth: number;
  middleRatio: number;
}

const DEFAULT_LAYOUT: LayoutPrefs = {
  sidebarCollapsed: false,
  sidebarWidth: 232,
  middleRatio: 0.57, // 默认中间功能区 (57%) 宽于右侧预览区 (43%)
};

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function App() {
  const api = useStudioStore((s) => s.api);
  const discoverModels = useStudioStore((s) => s.discoverModels);
  const refreshModelUsage = useStudioStore((s) => s.refreshModelUsage);

  const [layout, setLayout] = useState<LayoutPrefs>(() => {
    const saved = loadStorage<Partial<LayoutPrefs>>(STORAGE_KEYS.LAYOUT, {});
    return {
      sidebarCollapsed: typeof saved.sidebarCollapsed === 'boolean' ? saved.sidebarCollapsed : DEFAULT_LAYOUT.sidebarCollapsed,
      sidebarWidth: clamp(Number(saved.sidebarWidth) || DEFAULT_LAYOUT.sidebarWidth, 184, 300),
      middleRatio: clamp(Number(saved.middleRatio) || DEFAULT_LAYOUT.middleRatio, 0.36, 0.74),
    };
  });

  const [draggingHandle, setDraggingHandle] = useState<'sidebar' | 'split' | null>(null);
  const [shortcutOpen, setShortcutOpen] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  const updateLayout = useCallback((updater: (prev: LayoutPrefs) => LayoutPrefs) => {
    setLayout((prev) => {
      const next = updater(prev);
      saveStorage(STORAGE_KEYS.LAYOUT, next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (isApiReady(api)) {
      discoverModels();
    }
    void refreshModelUsage(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onResetLayout = () => updateLayout(() => ({ ...DEFAULT_LAYOUT }));
    window.addEventListener('studio:reset-layout', onResetLayout);
    return () => window.removeEventListener('studio:reset-layout', onResetLayout);
  }, [updateLayout]);

  // 全局快捷键：Ctrl/⌘+Enter 生成推文，Ctrl/⌘+Shift+C 复制内容，? 打开快捷键速查
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '?' && !inEditable) {
        e.preventDefault();
        setShortcutOpen((v) => !v);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key === 'Enter' && !e.shiftKey) {
        const state = useStudioStore.getState();
        if (!state.apiModalOpen && !state.historyDrawerOpen && !state.isGenerating) {
          e.preventDefault();
          void state.generateDraft();
        }
      } else if (e.shiftKey && (e.key === 'C' || e.key === 'c')) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('studio:copy-rich'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // 拖拽调整左侧导航栏宽度（拖拽过窄自动折叠）
  const startSidebarDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingHandle('sidebar');

    const onMove = (ev: PointerEvent) => {
      const x = ev.clientX - 16; // 扣除左外边距 16px
      if (x < 130) {
        updateLayout((prev) => (prev.sidebarCollapsed ? prev : { ...prev, sidebarCollapsed: true }));
      } else {
        const nextWidth = clamp(Math.round(x), 184, 300);
        updateLayout((prev) => ({ ...prev, sidebarCollapsed: false, sidebarWidth: nextWidth }));
      }
    };

    const onUp = () => {
      setDraggingHandle(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // 拖拽调整中间功能区与右侧预览区比例
  const startSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    setDraggingHandle('split');

    const rect = container.getBoundingClientRect();
    const onMove = (ev: PointerEvent) => {
      if (rect.width <= 0) return;
      const ratio = clamp((ev.clientX - rect.left) / rect.width, 0.36, 0.74);
      updateLayout((prev) => ({ ...prev, middleRatio: Number(ratio.toFixed(4)) }));
    };

    const onUp = () => {
      setDraggingHandle(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const middleCalc = `calc(${(layout.middleRatio * 100).toFixed(2)}% - 7px)`;

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden flex flex-col text-zinc-100 selection:bg-[#F5A869]/30 selection:text-white ${
        draggingHandle ? 'select-none cursor-col-resize' : ''
      }`}
    >
      {/* 苹果深空氛围光底布 */}
      <div className="ambient-canvas" aria-hidden="true" />

      {/* 全宽自适应网页端三栏工作台 */}
      <main className="relative z-10 flex-1 w-full h-full min-h-0 p-4 flex items-stretch gap-0">
        {/* 左栏：可折叠磨玻璃 Tab 侧边栏 */}
        <Sidebar
          collapsed={layout.sidebarCollapsed}
          width={layout.sidebarWidth}
          isResizing={draggingHandle === 'sidebar'}
          onToggleCollapse={() =>
            updateLayout((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }))
          }
        />

        {/* 分割手柄 1：左栏 ↔ 中栏 */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="拖拽调整左侧导航栏宽度"
          title="拖拽调整左侧栏宽度（双击切换折叠/展开）"
          onPointerDown={startSidebarDrag}
          onDoubleClick={() =>
            updateLayout((prev) => ({
              ...prev,
              sidebarCollapsed: !prev.sidebarCollapsed,
              sidebarWidth: DEFAULT_LAYOUT.sidebarWidth,
            }))
          }
          className="group w-3.5 shrink-0 cursor-col-resize flex items-center justify-center"
        >
          <div
            className={`w-1 rounded-full transition-[height,background-color] duration-150 ${
              draggingHandle === 'sidebar'
                ? 'h-16 bg-[#F5A869]'
                : 'h-10 bg-white/15 group-hover:h-14 group-hover:bg-[#F5A869]/80'
            }`}
          />
        </div>

        {/* 中栏 + 右栏自适应可拖拽容器 */}
        <div ref={splitContainerRef} className="flex-1 min-w-0 h-full flex items-stretch gap-0">
          {/* 中栏：功能区（默认宽度 > 右栏） */}
          <section
            aria-label="中间功能区"
            style={{ width: middleCalc }}
            className="h-full min-w-0 shrink-0 overflow-y-auto pr-1"
          >
            <SubPanel />
          </section>

          {/* 分割手柄 2：中栏 ↔ 右栏 */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖拽调整中间功能区与右侧预览区宽度"
            title="拖拽调整中栏与预览区比例（双击恢复默认比例）"
            onPointerDown={startSplitDrag}
            onDoubleClick={() =>
              updateLayout((prev) => ({ ...prev, middleRatio: DEFAULT_LAYOUT.middleRatio }))
            }
            className="group w-3.5 shrink-0 cursor-col-resize flex items-center justify-center"
          >
            <div
              className={`w-1 rounded-full transition-[height,background-color] duration-150 ${
                draggingHandle === 'split'
                  ? 'h-20 bg-[#F5A869]'
                  : 'h-12 bg-white/15 group-hover:h-16 group-hover:bg-[#F5A869]/80'
              }`}
            />
          </div>

          {/* 右栏：内容实时预览区 */}
          <div className="h-full min-w-0 flex-1 flex flex-col">
            <PreviewStage />
          </div>
        </div>
      </main>

      <HistoryDrawer />
      <ShortcutModal open={shortcutOpen} onClose={() => setShortcutOpen(false)} />
      <Toast />
    </div>
  );
}

export default App;
