import { countWords } from '../lib/text';
import { useStudioStore, type SubTab } from '../store/useStudioStore';
import { ChecklistTab } from './ChecklistTab';
import { ImagesTab } from './ImagesTab';
import { PlannerTab } from './PlannerTab';
import { PromptConsole } from './PromptConsole';
import { SettingsTab } from './SettingsTab';
import { TitlesTab } from './TitlesTab';
import { ToolsTab } from './ToolsTab';

const PANEL_TITLE: Record<SubTab, string> = {
  compose: '选题与生成',
  planner: '热点排期',
  tools: '垂类工具',
  titles: '标题与润色',
  images: '配图工作区',
  checklist: '发布清单',
  settings: '设置',
};

/** 中间栏功能区：根据左侧 Tab 展示对应模块，切换带平滑微动效 */
export function SubPanel() {
  const activeSubTab = useStudioStore((s) => s.activeSubTab);
  const article = useStudioStore((s) => s.draft.article);
  const words = countWords(article);

  if (activeSubTab === 'compose') {
    return (
      <div key="compose" className="panel-enter">
        <PromptConsole />
      </div>
    );
  }

  return (
    <div key={activeSubTab} className="glass-panel rounded-[22px] overflow-hidden panel-enter">
      <div className="px-5 py-3.5 hairline-b flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-zinc-100">{PANEL_TITLE[activeSubTab]}</h2>
        {activeSubTab !== 'settings' && activeSubTab !== 'planner' && activeSubTab !== 'tools' && (
          <span className="text-xs font-mono text-zinc-500 tabular-nums">{words} 字</span>
        )}
      </div>

      {activeSubTab === 'planner' && <PlannerTab />}
      {activeSubTab === 'tools' && <ToolsTab />}
      {activeSubTab === 'titles' && <TitlesTab />}
      {activeSubTab === 'images' && <ImagesTab />}
      {activeSubTab === 'checklist' && <ChecklistTab />}
      {activeSubTab === 'settings' && <SettingsTab />}
    </div>
  );
}
