import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  initialName?: string;
  onClose: () => void;
  onSave: (name: string) => void;
}

export default function SavedSearchModal({ title, initialName, onClose, onSave }: Props) {
  const [name, setName] = useState(initialName ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setName(initialName ?? ''); }, [initialName]);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-bg-card border border-border-x rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-x">
          <span className="text-text-primary font-bold text-[15px]">{title}</span>
          <button className="p-1 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors" onClick={onClose}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col gap-1.5">
          <label className="text-text-muted text-[12px] font-medium uppercase tracking-wide">Name</label>
          <input
            ref={inputRef}
            type="text"
            className="w-full border border-border-x rounded-xl px-3 py-2 text-[14px] text-text-primary placeholder-text-muted outline-none focus:border-text-muted transition-colors"
            style={{ background: 'var(--bg-input)' }}
            placeholder="e.g. AI threads with video"
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleSave(); }}
            autoFocus
          />
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-4 pb-4">
          <button
            className="flex-1 py-2.5 rounded-full border border-border-x text-text-primary text-[14px] text-center hover:bg-bg-hover transition-colors"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="flex-1 py-2.5 rounded-full bg-text-primary text-bg-base text-[14px] text-center font-semibold hover:opacity-80 transition-opacity disabled:opacity-30"
            onClick={handleSave}
            disabled={!name.trim()}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
