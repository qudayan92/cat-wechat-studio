import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: { keys: string; desc: string }[] = [
  { keys: 'Ctrl + Enter', desc: '在当前平台立即生成推文 / 内容全案' },
  { keys: 'Ctrl + Shift + C', desc: '一键复制当前平台发布内容 / AI 工坊指令' },
  { keys: 'Esc', desc: '退出纸面直接编辑或关闭当前浮层' },
  { keys: '?', desc: '打开或关闭全局快捷键速查面板' },
];

export function ShortcutModal({ open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4 backdrop-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="快捷键速查"
        className="glass-sheet modal-enter w-full max-w-md rounded-[24px] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
            <Keyboard className="w-4 h-4 text-[#F08A3C]" strokeWidth={1.8} />
            <span>全局快捷键速查</span>
          </div>
          <button
            type="button"
            aria-label="关闭快捷键面板"
            onClick={onClose}
            className="studio-focus p-1.5 rounded-full glass-btn text-zinc-300 hover:text-white"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>

        <div className="space-y-2">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl glass-subcard text-xs"
            >
              <span className="text-zinc-200">{item.desc}</span>
              <kbd className="px-2 py-0.5 rounded-md bg-black/40 border border-white/15 font-mono text-[11px] text-[#FAD0AA] shrink-0">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
