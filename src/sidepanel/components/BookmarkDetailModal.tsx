import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Copy, Check, X, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import type { Bookmark, Category, Tag } from '../../types';
import { getInitials, stringToColor } from '../lib/utils';
import CategoryModal from './CategoryModal';

interface Props {
  bookmark: Bookmark;
  categories: Category[];
  tags: Tag[];
  onClose: () => void;
  onAssignCategory: (bookmarkId: string, categoryId: string | null) => void;
  onCreateCategory: (data: { name: string; color: string; keywords: string[] }) => Promise<Category>;
}

function Avatar({ src, name, handle }: { src?: string; name: string; handle: string }) {
  const [failed, setFailed] = useState(false);
  const initials = getInitials(name);
  const color = stringToColor(handle || name);

  if (!src || failed) {
    return (
      <div
        className="flex items-center justify-center rounded-full text-white text-sm font-bold flex-shrink-0"
        style={{ background: color, width: 44, height: 44 }}
      >
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src} alt={name}
      className="rounded-full flex-shrink-0 object-cover"
      style={{ width: 44, height: 44 }}
      onError={() => setFailed(true)}
    />
  );
}

export default function BookmarkDetailModal({ bookmark: b, categories, tags, onClose, onAssignCategory, onCreateCategory }: Props) {
  const bookmarkTags = (b.tagIds ?? [])
    .map(tid => tags.find(t => t.id === tid))
    .filter((t): t is Tag => !!t);

  const [search, setSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false); setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (dropdownOpen) setTimeout(() => searchRef.current?.focus(), 10);
  }, [dropdownOpen]);

  const copyUrl = () => {
    navigator.clipboard.writeText(b.tweetUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const currentCategory = categories.find(c => c.id === b.categoryId);
  const filtered = categories.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));

  const handleSelect = (categoryId: string | null) => {
    if (categoryId === (b.categoryId ?? null)) { setDropdownOpen(false); setSearch(''); return; }
    const label = categoryId ? (categories.find(c => c.id === categoryId)?.name ?? 'this collection') : 'None';
    if (!confirm(`Move to "${label}"?`)) return;
    setDropdownOpen(false); setSearch('');
    onAssignCategory(b.id, categoryId);
  };

  const handleAddNew = async (data: { name: string; color: string; keywords: string[] }) => {
    const newCat = await onCreateCategory(data);
    setShowAddModal(false);
    await onAssignCategory(b.id, newCat.id);
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center"
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div className="bg-bg-card border border-border-x rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-x flex-shrink-0">
            <span className="text-text-primary font-bold text-[15px]">Bookmark</span>
            <button className="p-1 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors" onClick={onClose}>
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="overflow-y-auto flex-1 p-4 flex flex-col gap-4">
            {/* Author */}
            <div className="flex items-center gap-3">
              <Avatar src={b.authorAvatar} name={b.authorName} handle={b.authorHandle} />
              <div className="min-w-0">
                <div className="text-text-primary font-bold text-[15px] truncate">{b.authorName}</div>
                <div className="text-text-muted text-[14px]">@{b.authorHandle}</div>
              </div>
            </div>

            {/* Tweet text */}
            <p className="text-text-primary text-[15px] leading-[20px] whitespace-pre-wrap">{b.text}</p>

            {/* Media */}
            {b.media && b.media.length > 0 && (
              <div className="flex flex-col gap-2">
                {b.media.map((m, i) =>
                  m.type === 'photo' ? (
                    <img key={i} src={m.url} alt="" className="w-full rounded-2xl object-cover max-h-64 border border-border-x" />
                  ) : (
                    <video key={i} src={m.url} poster={m.thumb} controls className="w-full rounded-2xl max-h-64"
                      loop={m.type === 'animated_gif'} autoPlay={m.type === 'animated_gif'} muted={m.type === 'animated_gif'} />
                  )
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2">
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-x text-text-muted hover:text-x-blue hover:border-x-blue text-[13px] transition-colors"
                onClick={() => chrome.tabs.update({ url: b.tweetUrl })}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View on X
              </button>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-x text-text-muted hover:text-x-blue hover:border-x-blue text-[13px] transition-colors"
                onClick={copyUrl}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy URL'}
              </button>
            </div>

            {/* Collection picker */}
            <div className="flex flex-col gap-1.5">
              <span className="text-text-muted text-[12px] font-medium uppercase tracking-wide">Collection</span>
              <div className="relative" ref={dropdownRef}>
                <button
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-border-x bg-bg-base text-[14px] text-text-primary hover:border-text-muted transition-colors"
                  onClick={() => setDropdownOpen(o => !o)}
                >
                  <span className="flex items-center gap-2">
                    {currentCategory && (
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: currentCategory.color }} />
                    )}
                    {currentCategory?.name ?? 'None'}
                  </span>
                  {dropdownOpen ? <ChevronUp className="w-3.5 h-3.5 text-text-muted" /> : <ChevronDown className="w-3.5 h-3.5 text-text-muted" />}
                </button>
                {dropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-bg-card border border-border-x rounded-xl overflow-hidden z-10 shadow-xl">
                    <div className="p-2 border-b border-border-x">
                      <input
                        ref={searchRef}
                        className="w-full bg-transparent text-[14px] text-text-primary placeholder-text-muted outline-none"
                        placeholder="Search collections…"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                      />
                    </div>
                    <div className="max-h-40 overflow-y-auto">
                      <button className={`w-full text-left px-3 py-2 text-[14px] hover:bg-bg-hover transition-colors ${!b.categoryId ? 'text-x-blue' : 'text-text-primary'}`}
                        onClick={() => handleSelect(null)}>None</button>
                      {filtered.map(c => (
                        <button key={c.id}
                          className={`w-full text-left px-3 py-2 text-[14px] flex items-center gap-2 hover:bg-bg-hover transition-colors ${b.categoryId === c.id ? 'text-x-blue' : 'text-text-primary'}`}
                          onClick={() => handleSelect(c.id)}>
                          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: c.color }} />
                          {c.name}
                        </button>
                      ))}
                      <button
                        className="w-full text-left px-3 py-2 text-[14px] text-x-blue flex items-center gap-1.5 hover:bg-bg-hover transition-colors border-t border-border-x"
                        onClick={() => { setDropdownOpen(false); setSearch(''); setShowAddModal(true); }}>
                        <Plus className="w-3.5 h-3.5" /> New collection
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Tags */}
            {bookmarkTags.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-text-muted text-[12px] font-medium uppercase tracking-wide">Tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {bookmarkTags.map(t => (
                    <span key={t.id} className="px-2 py-0.5 rounded-full text-[12px] font-medium border"
                      style={{ background: `${t.color}22`, color: t.color, borderColor: t.color }}>
                      {t.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showAddModal && createPortal(
        <CategoryModal category={null} onClose={() => setShowAddModal(false)} onSave={handleAddNew} />,
        document.body
      )}
    </>
  );
}
