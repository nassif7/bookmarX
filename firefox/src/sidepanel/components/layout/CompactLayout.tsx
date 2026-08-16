import { useRef, useState } from 'react';
import { Search, RefreshCw, Download, Upload, Image, PlayCircle, AlignLeft, LayoutGrid, ChevronDown, Plus, Settings, BookmarkPlus } from 'lucide-react';
import BookmarkCard from '@/components/BookmarkCard';
import type { Bookmark, Category } from '../../../types';

const MEDIA_FILTERS = [
  { value: '',       label: 'All',     icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { value: 'photo',  label: 'Photos',  icon: <Image className="w-3.5 h-3.5" /> },
  { value: 'video',  label: 'Videos',  icon: <PlayCircle className="w-3.5 h-3.5" /> },
  { value: 'thread', label: 'Threads', icon: <AlignLeft className="w-3.5 h-3.5" /> },
];

interface Props {
  bookmarks: Bookmark[];
  allBookmarks: Bookmark[];
  categories: Category[];
  activeCategory: string;
  searchQuery: string;
  typeFilter: string;
  isSyncing: boolean;
  width: number;
  onSearch: (q: string) => void;
  onCategoryChange: (id: string) => void;
  onTypeFilter: (t: string) => void;
  onSync: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onBookmarkClick: (id: string) => void;
  onManageCollections: () => void;
  onNewCollection?: () => void;
  onSettings: () => void;
  canSaveSearch: boolean;
  onSaveSearch: () => void;
}

export default function CompactLayout({
  bookmarks, allBookmarks, categories, activeCategory, searchQuery, typeFilter, isSyncing, width,
  onSearch, onCategoryChange, onTypeFilter, onSync, onExport, onImport, onBookmarkClick,
  onNewCollection, onSettings, canSaveSearch, onSaveSearch,
}: Props) {
  const [exportOpen, setExportOpen] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  // sub-breakpoint: < 380 = xs (1-col filters, icon-only header)
  const isXs = width < 380;

  return (
    <div className="flex flex-col h-full bg-bg-base">
      {/* Sticky header */}
      <div
        className="flex-shrink-0 z-10 backdrop-blur-md border-b border-border-x"
        style={{ background: 'var(--bg-blur)' }}
      >
        {/* Search */}
        <div className="px-3 pt-3 pb-2 flex items-center gap-2">
          <div className="relative flex-1 min-w-0" data-tour="search">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
            <input
              className="w-full h-9 pl-9 pr-3 rounded-xl text-[14px] text-text-primary placeholder-text-muted outline-none border border-border-x focus:border-x-blue transition-colors"
              style={{ background: 'var(--bg-input)' }}
              placeholder="Search bookmarks..."
              value={searchQuery}
              onChange={e => onSearch(e.target.value)}
            />
          </div>
          {canSaveSearch && (
            <button
              className="flex-shrink-0 flex items-center justify-center h-9 w-9 rounded-xl border border-border-x text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
              onClick={onSaveSearch}
              title="Save this search"
            >
              <BookmarkPlus className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Collection dropdown + add button */}
        <div className="px-3 pb-2 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <select
              className="w-full h-9 pl-3 pr-8 rounded-xl border border-border-x text-[14px] text-text-primary appearance-none outline-none focus:border-x-blue transition-colors cursor-pointer"
              style={{ background: 'var(--bg-input)' }}
              value={activeCategory}
              onChange={e => onCategoryChange(e.target.value)}
            >
              <option value="">All Collections ({allBookmarks.length})</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
          </div>
          <button
            className="flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-xl border border-border-x text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={() => onNewCollection?.()}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 px-3 pb-2">
          <button
            data-tour="sync"
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-border-x text-text-primary text-[13px] font-medium hover:bg-bg-hover transition-colors disabled:opacity-40 flex-shrink-0"
            onClick={onSync}
            disabled={isSyncing}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {!isXs && 'Sync'}
          </button>
          <div className="relative flex-shrink-0" data-tour="export">
            <button
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-x text-text-primary text-[13px] font-medium hover:bg-bg-hover transition-colors"
              onClick={e => { e.stopPropagation(); setExportOpen(o => !o); }}
            >
              <Download className="w-3.5 h-3.5" />
              {!isXs && 'Export'}
            </button>
            {exportOpen && (
              <div className="absolute left-0 top-full mt-1 bg-bg-card border border-border-x rounded-xl overflow-hidden shadow-xl z-20 min-w-[160px]">
                <button className="w-full text-left px-4 py-2.5 text-[13px] text-text-primary hover:bg-bg-hover transition-colors"
                  onClick={() => { onExport(); setExportOpen(false); }}>
                  Export as JSON
                </button>
                <button className="w-full text-left px-4 py-2.5 text-[13px] text-text-primary hover:bg-bg-hover transition-colors border-t border-border-x"
                  onClick={() => setExportOpen(false)}>
                  Export as CSV
                </button>
              </div>
            )}
          </div>
          <input ref={importRef} type="file" accept=".json" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) { onImport(f); e.target.value = ''; } }} />
          <button
            data-tour="import"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-text-primary text-bg-base text-[13px] font-semibold hover:opacity-80 transition-opacity flex-shrink-0"
            onClick={() => importRef.current?.click()}
          >
            <Upload className="w-3.5 h-3.5" />
            {!isXs && 'Import JSON'}
          </button>
          <button
            className="ml-auto flex-shrink-0 p-2 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={onSettings}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Media type filter — 1-col at xs, 2x2 grid above 380px */}
        <div className="px-3 pb-2" data-tour="media-filter">
          <div className={`grid gap-1.5 ${isXs ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {MEDIA_FILTERS.map(f => (
              <button
                key={f.value}
                className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors border ${
                  typeFilter === f.value
                    ? 'bg-text-primary text-bg-base border-text-primary'
                    : 'border-border-x text-text-muted hover:text-text-primary hover:border-text-muted'
                }`}
                onClick={() => onTypeFilter(f.value)}
              >
                {f.icon}{f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Count */}
        <div className="px-3 pb-2.5 text-text-muted text-[12px]">
          {bookmarks.length} bookmark{bookmarks.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Feed — always 1 column */}
      <div ref={feedRef} className="flex-1 overflow-y-auto px-3 pt-3" onClick={() => setExportOpen(false)}>
        {bookmarks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-2">
            <p className="text-text-primary font-bold text-xl">No bookmarks</p>
            <p className="text-text-muted text-sm">
              {searchQuery || typeFilter ? 'Nothing matches your filters.' : 'Sync to import your X bookmarks.'}
            </p>
          </div>
        ) : bookmarks.map(b => (
          <BookmarkCard
            key={b.id}
            id={b.id}
            avatar={b.authorAvatar}
            displayName={b.authorName}
            handle={b.authorHandle}
            text={b.text}
            tags={b.hashtags ?? []}
            date={new Date(b.dateBookmarked).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            media={b.media ?? []}
            mediaType={b.mediaType}
            externalUrl={b.tweetUrl}
            quotedTweet={b.quotedTweet}
            status={b.status}
            onClick={() => onBookmarkClick(b.id)}
          />
        ))}
      </div>
    </div>
  );
}
