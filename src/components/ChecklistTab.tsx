import { useState, type FormEvent } from 'react';
import { Check, Copy, RotateCcw, Share2, X } from 'lucide-react';
import { copyText } from '../lib/clipboard';
import { buildMomentsCopy, buildPinnedComment, buildXiaohongshuCopy } from '../lib/distribution';
import { useStudioStore } from '../store/useStudioStore';

export function ChecklistTab() {
  const checklist = useStudioStore((s) => s.checklist);
  const draft = useStudioStore((s) => s.draft);
  const accountName = useStudioStore((s) => s.accountName);
  const toggleChecklistItem = useStudioStore((s) => s.toggleChecklistItem);
  const addChecklistItem = useStudioStore((s) => s.addChecklistItem);
  const deleteChecklistItem = useStudioStore((s) => s.deleteChecklistItem);
  const resetChecklist = useStudioStore((s) => s.resetChecklist);
  const showToast = useStudioStore((s) => s.showToast);

  const [newItem, setNewItem] = useState('');
  const [copiedKey, setCopiedKey] = useState<'xhs' | 'moments' | 'comment' | null>(null);

  const doneCount = checklist.filter((c) => c.done).length;
  const pct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    addChecklistItem(newItem);
    setNewItem('');
  };

  const handleCopySnippet = async (key: 'xhs' | 'moments' | 'comment', text: string, label: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedKey(key);
      showToast(`已复制${label}`);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } else {
      showToast('复制失败，请检查浏览器剪贴板权限', true);
    }
  };

  return (
    <div className="p-5 space-y-5">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-200">日更发布准备度</span>
            <span className="text-xs font-mono font-semibold text-[#F5A869] tabular-nums">{pct}%</span>
          </div>
          <button
            type="button"
            onClick={resetChecklist}
            className="studio-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
            <span>重置勾选</span>
          </button>
        </div>

        <div className="w-full h-2 bg-black/35 rounded-full overflow-hidden border border-white/[0.06] p-[1px]">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-[#12D16B] rounded-full transition-[width] duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
          {checklist.map((item) => (
            <label
              key={item.id}
              className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-2xl cursor-pointer transition-colors ${
                item.done
                  ? 'bg-emerald-500/[0.08] border border-emerald-400/25'
                  : 'glass-subcard hover:bg-white/[0.07]'
              }`}
            >
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => toggleChecklistItem(item.id)}
                className="mt-0.5 w-3.5 h-3.5 accent-emerald-400 shrink-0 cursor-pointer"
              />
              <span className={`flex-1 text-xs leading-relaxed ${item.done ? 'line-through text-zinc-500' : 'text-zinc-200'}`}>
                {item.text}
              </span>
              <button
                type="button"
                aria-label={`删除 ${item.text}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  deleteChecklistItem(item.id);
                }}
                className="studio-focus p-0.5 rounded-full text-zinc-500 hover:text-red-300 shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </label>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 pt-1">
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="添加自定义检查项"
            className="studio-focus glass-input flex-1 px-3.5 py-2 rounded-full text-xs text-white placeholder:text-zinc-500 transition-colors"
          />
          <button
            type="submit"
            className="studio-focus glass-btn px-4 py-2 rounded-full text-xs font-medium text-white transition-colors"
          >
            添加
          </button>
        </form>
      </div>

      {/* 跨平台分发文案一键提取 */}
      <div className="pt-4 hairline-t space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
          <Share2 className="w-3.5 h-3.5 text-[#F08A3C]" strokeWidth={1.75} />
          <span>跨平台分发文案</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleCopySnippet('xhs', buildXiaohongshuCopy(draft), '小红书笔记文案')}
            className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs text-zinc-200 hover:text-white"
          >
            {copiedKey === 'xhs' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 pop-check" strokeWidth={2} />
            ) : (
              <Copy className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
            )}
            <span>小红书文案</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopySnippet('moments', buildMomentsCopy(draft, accountName), '朋友圈转发短评')}
            className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs text-zinc-200 hover:text-white"
          >
            {copiedKey === 'moments' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 pop-check" strokeWidth={2} />
            ) : (
              <Copy className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
            )}
            <span>朋友圈短评</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopySnippet('comment', buildPinnedComment(draft), '评论区置顶互动语')}
            className="studio-focus micro-press glass-btn inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs text-zinc-200 hover:text-white"
          >
            {copiedKey === 'comment' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 pop-check" strokeWidth={2} />
            ) : (
              <Copy className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
            )}
            <span>评论区置顶</span>
          </button>
        </div>
      </div>
    </div>
  );
}
