import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Category } from '../../types';

const COLOR_PRESETS = ['#f97316', '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#1d9bf0', '#ec4899'];

interface Props {
  category: Category | null;
  onClose: () => void;
  onSave: (data: { name: string; color: string; keywords: string[] }) => void;
}

export default function CategoryModal({ category, onClose, onSave }: Props) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#f97316');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [kwInput, setKwInput] = useState('');
  const kwInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(category?.name ?? '');
    setColor(category?.color ?? '#f97316');
    setKeywords(category?.keywords ?? []);
    setKwInput('');
  }, [category]);

  const commitInput = (val: string) => {
    const kw = val.trim().toLowerCase();
    if (kw && !keywords.includes(kw)) setKeywords(prev => [...prev, kw]);
    setKwInput('');
  };

  const handleKwChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.includes(',')) {
      const parts = val.split(',');
      parts.slice(0, -1).forEach(p => {
        const kw = p.trim().toLowerCase();
        if (kw) setKeywords(prev => prev.includes(kw) ? prev : [...prev, kw]);
      });
      setKwInput(parts[parts.length - 1].trimStart());
    } else {
      setKwInput(val);
    }
  };

  const handleKwKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commitInput(kwInput); }
    else if (e.key === 'Backspace' && !kwInput) setKeywords(prev => prev.slice(0, -1));
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const all = kwInput.trim()
      ? [...keywords, kwInput.trim().toLowerCase()].filter((k, i, a) => a.indexOf(k) === i)
      : keywords;
    onSave({ name: trimmedName, color, keywords: all });
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-bg-card border border-border-x rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-x">
          <span className="text-text-primary font-bold text-[15px]">
            {category ? 'Edit Collection' : 'New Collection'}
          </span>
          <button className="p-1 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors" onClick={onClose}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col gap-4">
          {/* Name */}
          <div className="flex flex-col gap-1.5">
            <label className="text-text-muted text-[12px] font-medium uppercase tracking-wide">Name</label>
            <input
              type="text"
              className="w-full border border-border-x rounded-xl px-3 py-2 text-[14px] text-text-primary placeholder-text-muted outline-none focus:border-text-muted transition-colors"
              style={{ background: 'var(--bg-input)' }}
              placeholder="Collection name"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
            />
          </div>

          {/* Keywords */}
          <div className="flex flex-col gap-1.5">
            <label className="text-text-muted text-[12px] font-medium uppercase tracking-wide">
              Keywords <span className="normal-case">(comma or Enter)</span>
            </label>
            <div
              className="flex flex-wrap gap-1.5 p-2 border border-border-x rounded-xl focus-within:border-text-muted transition-colors cursor-text min-h-[42px]"
              style={{ background: 'var(--bg-input)' }}
              onClick={() => kwInputRef.current?.focus()}
            >
              {keywords.map(kw => (
                <span key={kw} className="flex items-center gap-1 px-2 py-0.5 rounded-full text-text-primary text-[12px] border border-border-x" style={{ background: 'var(--bg-hover)' }}>
                  {kw}
                  <button
                    className="hover:text-white transition-colors"
                    onClick={e => { e.stopPropagation(); setKeywords(prev => prev.filter(k => k !== kw)); kwInputRef.current?.focus(); }}
                    tabIndex={-1}
                  >×</button>
                </span>
              ))}
              <input
                ref={kwInputRef}
                className="flex-1 min-w-[80px] bg-transparent text-[14px] text-text-primary placeholder-text-muted outline-none"
                placeholder={keywords.length === 0 ? 'e.g. ai, javascript, react' : ''}
                value={kwInput}
                onChange={handleKwChange}
                onKeyDown={handleKwKeyDown}
                onBlur={() => commitInput(kwInput)}
              />
            </div>
          </div>

          <p className="text-text-muted text-[12px] leading-[18px] -mt-2">
            Bookmarks whose text or hashtags contain any of these words will be automatically sorted into this collection when you sync.
          </p>

          {/* Color */}
          <div className="flex flex-col gap-1.5">
            <label className="text-text-muted text-[12px] font-medium uppercase tracking-wide">Color</label>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_PRESETS.map(c => (
                <button
                  key={c}
                  className={`w-7 h-7 rounded-full transition-transform hover:scale-110 ${
                    color === c ? 'ring-2 ring-text-primary ring-offset-2 ring-offset-bg-card' : ''
                  }`}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                />
              ))}
              <div className="relative w-7 h-7">
                <input type="color" value={color} onChange={e => setColor(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                <div className="w-7 h-7 rounded-full border-2 border-border-x" style={{ background: color }} />
              </div>
            </div>
          </div>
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
