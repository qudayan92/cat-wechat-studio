import { useMemo } from 'react';
import {
  Activity,
  CalendarDays,
  CheckSquare,
  FileText,
  FlaskConical,
  History,
  Image as ImageIcon,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { DEFAULT_TEXT_MODEL } from '../constants';
import { isApiReady } from '../lib/api';
import { countWords } from '../lib/text';
import { formatCompactTokens, summarizeUsage } from '../lib/usage';
import { useStudioStore, type SubTab } from '../store/useStudioStore';

export interface SidebarProps {
  collapsed: boolean;
  width: number;
  isResizing?: boolean;
  onToggleCollapse: () => void;
}

const PRIMARY_TABS: Array<{ id: SubTab; label: string; icon: typeof PenTool }> = [
  { id: 'compose', label: '选题与生成', icon: PenTool },
  { id: 'planner', label: '热点排期', icon: CalendarDays },
  { id: 'tools', label: '垂类工具', icon: FlaskConical },
  { id: 'titles', label: '标题与润色', icon: FileText },
  { id: 'images', label: '配图工作区', icon: ImageIcon },
  { id: 'checklist', label: '发布清单', icon: CheckSquare },
];

export function Sidebar({ collapsed, width, isResizing = false, onToggleCollapse }: SidebarProps) {
  const activeSubTab = useStudioStore((s) => s.activeSubTab);
  const api = useStudioStore((s) => s.api);
  const article = useStudioStore((s) => s.draft.article);
  const usageRecords = useStudioStore((s) => s.usageRecords);
  const gatewayQuota = useStudioStore((s) => s.gatewayQuota);
  const isRefreshingUsage = useStudioStore((s) => s.isRefreshingUsage);

  const setActiveSubTab = useStudioStore((s) => s.setActiveSubTab);
  const openSettingsSection = useStudioStore((s) => s.openSettingsSection);
  const setHistoryDrawerOpen = useStudioStore((s) => s.setHistoryDrawerOpen);
  const refreshModelUsage = useStudioStore((s) => s.refreshModelUsage);

  const connected = isApiReady(api);
  const words = countWords(article);
  const effectiveWidth = collapsed ? 64 : width;
  const usageSummary = useMemo(() => summarizeUsage(usageRecords), [usageRecords]);

  return (
    <aside
      aria-label="左侧功能导航栏"
      style={{ width: `${effectiveWidth}px` }}
      className={`h-full shrink-0 flex flex-col glass-panel rounded-[22px] p-3 justify-between overflow-hidden ${
        isResizing ? 'transition-none' : 'transition-[width] duration-200 ease-out'
      }`}
    >
      <div className="space-y-5 overflow-y-auto overflow-x-hidden">
        {/* 顶部品牌 + 折叠按钮 */}
        <div
          className={`flex items-center pt-0.5 ${
            collapsed ? 'flex-col gap-2.5 justify-center' : 'justify-between gap-2 px-1.5'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-lg glass-btn flex items-center justify-center text-[#F08A3C] shrink-0"
              title="猫宠创作台"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3.1-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z" />
                <path d="M8 14v.5" />
                <path d="M16 14v.5" />
              </svg>
            </div>
            {!collapsed && (
              <h1 className="text-[13px] font-semibold text-zinc-100 truncate">猫宠创作台</h1>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? '展开左侧导航栏' : '折叠左侧导航栏'}
            title={collapsed ? '展开侧边栏' : '折叠侧边栏'}
            className="studio-focus p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.65} />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.65} />
            )}
          </button>
        </div>

        {/* 主功能 Tab 列表（无多余辅助文案与角标） */}
        <nav className="space-y-2" aria-label="主工作区切换">
          {PRIMARY_TABS.map((tab) => {
            const active = tab.id === activeSubTab;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                title={collapsed ? tab.label : undefined}
                onClick={() => setActiveSubTab(tab.id)}
                className={`studio-focus micro-press relative w-full h-10 flex items-center rounded-xl ${
                  collapsed ? 'justify-center px-0' : 'gap-2.5 pl-3.5 pr-3 text-left'
                } ${
                  active
                    ? 'glass-thumb-active'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-transparent'
                }`}
              >
                {active && !collapsed && (
                  <span
                    className="absolute left-1 inset-y-0 my-auto w-[3px] h-4 rounded-full bg-[#F08A3C] pop-check"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors duration-150 ${
                    active ? 'text-[#F08A3C]' : 'text-zinc-400'
                  }`}
                  strokeWidth={1.65}
                />
                {!collapsed && (
                  <span className={`text-[13px] truncate ${active ? 'font-medium text-white' : 'font-normal'}`}>
                    {tab.label}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* 工具箱 */}
        <div className="space-y-1.5 pt-4 hairline-t">
          <button
            type="button"
            title={collapsed ? '历史稿件' : undefined}
            onClick={() => setHistoryDrawerOpen(true)}
            className={`studio-focus w-full h-10 flex items-center rounded-xl text-[13px] text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors ${
              collapsed ? 'justify-center px-0' : 'gap-2.5 pl-3.5 pr-3 text-left'
            }`}
          >
            <History className="w-4 h-4 shrink-0" strokeWidth={1.65} />
            {!collapsed && <span>历史稿件</span>}
          </button>
        </div>
      </div>

      {/* 底部区域：设置入口 + 极简状态栏 */}
      <div className="pt-3 mt-3 hairline-t space-y-2.5 shrink-0">
        <button
          type="button"
          title={collapsed ? '设置' : undefined}
          onClick={() => setActiveSubTab('settings')}
          className={`studio-focus micro-press relative w-full h-10 flex items-center rounded-xl text-[13px] ${
            collapsed ? 'justify-center px-0' : 'gap-2.5 pl-3.5 pr-3 text-left'
          } ${
            activeSubTab === 'settings'
              ? 'glass-thumb-active'
              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-transparent'
          }`}
        >
          {activeSubTab === 'settings' && !collapsed && (
            <span
              className="absolute left-1 inset-y-0 my-auto w-[3px] h-4 rounded-full bg-[#F08A3C] pop-check"
              aria-hidden="true"
            />
          )}
          <Settings
            className={`w-4 h-4 shrink-0 transition-colors duration-150 ${
              activeSubTab === 'settings' ? 'text-[#F08A3C]' : 'text-zinc-400'
            }`}
            strokeWidth={1.65}
          />
          {!collapsed && (
            <span className={activeSubTab === 'settings' ? 'font-medium text-white' : 'font-normal'}>
              设置
            </span>
          )}
        </button>

        {collapsed ? (
          <div className="py-1 flex flex-col items-center gap-2">
            <button
              type="button"
              aria-label="刷新模型消耗"
              title={`今日消耗 ${formatCompactTokens(usageSummary.todayTokens)} tok（约 ${usageSummary.todayCredits} 积分）· 点击刷新`}
              disabled={isRefreshingUsage}
              onClick={() => void refreshModelUsage()}
              className="studio-focus p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshingUsage ? 'animate-spin text-[#F08A3C]' : ''}`}
                strokeWidth={1.75}
              />
            </button>
            <span
              className={`w-2 h-2 rounded-full ${connected ? 'bg-amber-400' : 'bg-emerald-400'}`}
              title={`${connected ? api.model || DEFAULT_TEXT_MODEL : '本地模式'} · ${words} 字`}
            />
          </div>
        ) : (
          <div className="space-y-2 pt-1">
            {/* 实时模型消耗条 + 手动刷新 */}
            <div className="px-2.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => openSettingsSection('usage')}
                title="点击查看消耗明细"
                className="studio-focus flex items-center gap-1.5 min-w-0 text-left text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                <Activity className="w-3.5 h-3.5 text-[#F08A3C] shrink-0" strokeWidth={1.75} />
                <span className="truncate font-mono tabular-nums">
                  {gatewayQuota?.supported && typeof gatewayQuota.usedUsd === 'number'
                    ? `已消耗 $${gatewayQuota.usedUsd.toFixed(4)}`
                    : `今日 ${formatCompactTokens(usageSummary.todayTokens)} tok`}
                </span>
              </button>
              <button
                type="button"
                aria-label="手动刷新模型消耗"
                title="手动刷新模型消耗"
                disabled={isRefreshingUsage}
                onClick={() => void refreshModelUsage()}
                className="studio-focus p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-50 shrink-0 transition-colors"
              >
                <RefreshCw
                  className={`w-3 h-3 ${isRefreshingUsage ? 'animate-spin text-[#F08A3C]' : ''}`}
                  strokeWidth={1.8}
                />
              </button>
            </div>

            <div className="px-2.5 flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-2 min-w-0">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${connected ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                <span className="truncate">{connected ? api.model || DEFAULT_TEXT_MODEL : '本地模式'}</span>
              </span>
              <span className="font-mono text-[11px] tabular-nums shrink-0">{words} 字</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
