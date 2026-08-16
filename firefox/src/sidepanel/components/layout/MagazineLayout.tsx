import { useRef, useState } from 'react';
import {
  Search, RefreshCw, Download, Upload, Plus, Settings, Trash2,
  Image, PlayCircle, AlignLeft, LayoutGrid, ChevronDown, BookmarkPlus, Pencil,
} from 'lucide-react';
import BookmarkCard from '@/components/BookmarkCard';
import type { Bookmark, Category, SavedSearch } from '../../../types';

// width thresholds (this component only renders at width >= 640)
// 640–767  → tablet: no sidebar, 2-col grid, button text visible
// 768–1023 → desktop-sm: sidebar, 2-col grid
// 1024+    → desktop: sidebar, 3-col grid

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
  accountFilter: string;
  searchQuery: string;
  typeFilter: string;
  isSyncing: boolean;
  width: number;
  onSearch: (q: string) => void;
  onCategoryChange: (id: string) => void;
  onAccountFilter: (handle: string) => void;
  onTypeFilter: (t: string) => void;
  onSync: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onBookmarkClick: (id: string) => void;
  onManageCollections: () => void;
  onNewCollection?: () => void;
  onSettings: () => void;
  onEditCategory?: (cat: Category) => void;
  onDeleteCategory?: (cat: Category) => void;
  savedSearches: SavedSearch[];
  canSaveSearch: boolean;
  onSaveSearch: () => void;
  onApplySavedSearch: (s: SavedSearch) => void;
  onRenameSavedSearch: (s: SavedSearch) => void;
  onDeleteSavedSearch: (id: string) => void;
}

export default function MagazineLayout({
  bookmarks, allBookmarks, categories, activeCategory, accountFilter, searchQuery, typeFilter, isSyncing, width,
  onSearch, onCategoryChange, onAccountFilter, onTypeFilter, onSync, onExport, onImport, onBookmarkClick,
  onManageCollections, onNewCollection, onSettings, onEditCategory, onDeleteCategory,
  savedSearches, canSaveSearch, onSaveSearch, onApplySavedSearch, onRenameSavedSearch, onDeleteSavedSearch,
}: Props) {
  const [exportOpen, setExportOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingDeleteSearchId, setPendingDeleteSearchId] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const showSidebar = width >= 768;
  const columns    = width >= 1024 ? 3 : width >= 768 ? 2 : 1;

  // For collection counts: apply the active account filter
  const forCollectionCounts = accountFilter
    ? allBookmarks.filter(b => b.syncedByHandles?.includes(accountFilter))
    : allBookmarks;

  // For account counts: apply the active category filter
  const forAccountCounts = activeCategory === 'uncategorized'
    ? allBookmarks.filter(b => !b.categoryId)
    : activeCategory
      ? allBookmarks.filter(b => b.categoryId === activeCategory)
      : allBookmarks;

  return (
    <div className="flex h-full bg-bg-base overflow-hidden" onClick={() => setExportOpen(false)}>

      {/* ── Sidebar (768+) ── */}
      {showSidebar && (
        <div data-tour="collections" className="w-[200px] flex-shrink-0 border-r border-border-x flex flex-col overflow-hidden">
          <div className="px-4 pt-4 pb-3 border-b border-border-x flex-shrink-0">
            <p className="text-text-muted text-[11px] font-semibold uppercase tracking-wider mb-3">Collections</p>
            <button
              data-tour="new-collection"
              className="w-full flex items-center justify-center gap-2 bg-text-primary text-bg-base py-2.5 rounded-xl font-semibold text-[13px] hover:opacity-80 transition-opacity"
              onClick={() => onNewCollection?.()}
            >
              <Plus className="w-4 h-4" />
              New Collection
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            <SidebarItem label="All Bookmarks" count={forCollectionCounts.length} active={activeCategory === ''} color="#1d9bf0"
              onClick={() => onCategoryChange('')} />
            {categories.map(cat => (
              pendingDeleteId === cat.id ? (
                <div key={cat.id} className="px-3 py-2.5 flex flex-col gap-2 border-b border-border-x">
                  <p className="text-[12px] text-text-primary font-semibold truncate">Delete "{cat.name}"?</p>
                  <div className="flex gap-1.5">
                    <button
                      className="flex-1 py-1 rounded-lg border border-border-x text-[12px] text-text-muted hover:text-text-primary transition-colors"
                      onClick={() => setPendingDeleteId(null)}
                    >Cancel</button>
                    <button
                      className="flex-1 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-[12px] text-red-500 font-semibold hover:bg-red-500/20 transition-colors"
                      onClick={() => { setPendingDeleteId(null); onDeleteCategory?.(cat); }}
                    >Delete</button>
                  </div>
                </div>
              ) : (
                <SidebarItem
                  key={cat.id}
                  label={cat.name}
                  count={forCollectionCounts.filter(b => b.categoryId === cat.id).length}
                  active={activeCategory === cat.id}
                  color={cat.color ?? '#1d9bf0'}
                  onClick={() => onCategoryChange(cat.id)}
                  onEdit={onEditCategory ? () => onEditCategory(cat) : undefined}
                  onDelete={onDeleteCategory ? () => setPendingDeleteId(cat.id) : undefined}
                />
              )
            ))}
          </div>

          {(() => {
            const accounts = [...new Set(allBookmarks.flatMap(b => b.syncedByHandles ?? []))];
            if (accounts.length === 0) return null;
            return (
              <div className="border-t border-border-x flex-shrink-0">
                <p className="text-text-muted text-[11px] font-semibold uppercase tracking-wider px-4 pt-3 pb-1">Accounts</p>
                {accounts.map(handle => {
                  const active = accountFilter === handle;
                  return (
                    <button
                      key={handle}
                      className={`group flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors w-full rounded-lg mx-1 ${
                        active
                          ? 'font-bold text-x-blue bg-x-blue/10'
                          : 'font-medium text-text-muted hover:bg-bg-hover hover:text-text-primary'
                      }`}
                      style={{ width: 'calc(100% - 8px)' }}
                      onClick={() => onAccountFilter(active ? '' : handle)}
                      title={active ? 'Click to remove filter' : `Filter by @${handle}`}
                    >
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 transition-colors ${active ? 'bg-x-blue' : 'bg-text-muted opacity-40'}`} />
                      <span className="flex-1 text-left truncate">@{handle}</span>
                      {active ? (
                        <span className="text-x-blue text-[11px] font-semibold flex items-center gap-1">
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
                        </span>
                      ) : (
                        <span className="text-text-muted text-[12px] tabular-nums">
                          {forAccountCounts.filter(b => b.syncedByHandles?.includes(handle)).length}
                        </span>
                      )}
                    </button>
                  );
                })}
                <div className="px-3 pb-2" />
              </div>
            );
          })()}

          {savedSearches.length > 0 && (
            <div className="border-t border-border-x flex-shrink-0 overflow-y-auto">
              <p className="text-text-muted text-[11px] font-semibold uppercase tracking-wider px-4 pt-3 pb-1">Saved Searches</p>
              {savedSearches.map(s => (
                pendingDeleteSearchId === s.id ? (
                  <div key={s.id} className="px-3 py-2.5 flex flex-col gap-2 border-b border-border-x">
                    <p className="text-[12px] text-text-primary font-semibold truncate">Delete "{s.name}"?</p>
                    <div className="flex gap-1.5">
                      <button
                        className="flex-1 py-1 rounded-lg border border-border-x text-[12px] text-text-muted hover:text-text-primary transition-colors"
                        onClick={() => setPendingDeleteSearchId(null)}
                      >Cancel</button>
                      <button
                        className="flex-1 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-[12px] text-red-500 font-semibold hover:bg-red-500/20 transition-colors"
                        onClick={() => { setPendingDeleteSearchId(null); onDeleteSavedSearch(s.id); }}
                      >Delete</button>
                    </div>
                  </div>
                ) : (
                  <button
                    key={s.id}
                    className="group flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-text-muted hover:bg-bg-hover hover:text-text-primary transition-colors w-full rounded-lg mx-1"
                    style={{ width: 'calc(100% - 8px)' }}
                    onClick={() => onApplySavedSearch(s)}
                  >
                    <Search className="w-3 h-3 flex-shrink-0" />
                    <span className="flex-1 text-left truncate">{s.name}</span>
                    <span
                      className="opacity-0 group-hover:opacity-100 hover:text-text-primary transition-all flex-shrink-0"
                      onClick={e => { e.stopPropagation(); onRenameSavedSearch(s); }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </span>
                    <span
                      className="opacity-0 group-hover:opacity-100 hover:text-red-500 transition-all flex-shrink-0"
                      onClick={e => { e.stopPropagation(); setPendingDeleteSearchId(s.id); }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </span>
                  </button>
                )
              ))}
              <div className="px-3 pb-2" />
            </div>
          )}

          <div className="p-3 border-t border-border-x flex-shrink-0">
            <button
              className="p-2 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
              onClick={onSettings}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Toolbar */}
        <div
          className="flex-shrink-0 z-10 backdrop-blur-md border-b border-border-x"
          style={{ background: 'var(--bg-blur)' }}
        >
          {/* Row 1: search + actions */}
          <div className="flex items-center gap-2 px-4 py-3">
            {/* Collection dropdown — only when no sidebar */}
            {!showSidebar && (
              <div className="relative flex-shrink-0">
                <select
                  className="h-9 pl-3 pr-8 rounded-xl border border-border-x text-[14px] text-text-primary appearance-none outline-none focus:border-x-blue transition-colors cursor-pointer max-w-[140px]"
                  style={{ background: 'var(--bg-input)' }}
                  value={activeCategory}
                  onChange={e => onCategoryChange(e.target.value)}
                >
                  <option value="">All</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted pointer-events-none" />
              </div>
            )}

            {/* Search */}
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

            {/* Save search */}
            {canSaveSearch && (
              <button
                className="flex items-center justify-center h-9 w-9 rounded-xl border border-border-x text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors flex-shrink-0"
                onClick={onSaveSearch}
                title="Save this search"
              >
                <BookmarkPlus className="w-4 h-4" />
              </button>
            )}

            {/* Sync */}
            <button
              data-tour="sync"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-x text-text-primary text-[13px] font-medium hover:bg-bg-hover transition-colors flex-shrink-0 disabled:opacity-40"
              onClick={onSync}
              disabled={isSyncing}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync
            </button>

            {/* Export */}
            <div className="relative flex-shrink-0" data-tour="export">
              <button
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-x text-text-primary text-[13px] font-medium hover:bg-bg-hover transition-colors"
                onClick={e => { e.stopPropagation(); setExportOpen(o => !o); }}
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
              {exportOpen && (
                <div className="absolute right-0 top-full mt-1 bg-bg-card border border-border-x rounded-xl overflow-hidden shadow-xl z-20 min-w-[160px]">
                  <button className="w-full text-left px-4 py-2.5 text-[13px] text-text-primary hover:bg-bg-hover transition-colors"
                    onClick={() => { onExport(); setExportOpen(false); }}>Export as JSON</button>
                  <button className="w-full text-left px-4 py-2.5 text-[13px] text-text-primary hover:bg-bg-hover transition-colors border-t border-border-x"
                    onClick={() => setExportOpen(false)}>Export as CSV</button>
                </div>
              )}
            </div>

            {/* Import */}
            <input ref={importRef} type="file" accept=".json" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) { onImport(f); e.target.value = ''; } }} />
            <button
              data-tour="import"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-text-primary text-bg-base text-[13px] font-semibold hover:opacity-80 transition-opacity flex-shrink-0"
              onClick={() => importRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
          </div>

          {/* Row 2: media type — 1×4 row */}
          <div data-tour="media-filter" className="flex items-center gap-2 px-4 pb-3">
            <span className="text-text-muted text-[13px] flex-shrink-0">Media Type:</span>
            <div className="flex gap-1.5">
              {MEDIA_FILTERS.map(f => (
                <button
                  key={f.value}
                  className={`flex items-center gap-1 px-3 py-1 rounded-full text-[13px] font-medium flex-shrink-0 transition-colors border ${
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
          <div className="px-4 pb-2.5 text-text-muted text-[13px]">
            {bookmarks.length} bookmark{bookmarks.length !== 1 ? 's' : ''}
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto">
          {bookmarks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center gap-2">
              <p className="text-text-primary font-bold text-xl">No bookmarks</p>
              <p className="text-text-muted text-sm">
                {searchQuery || typeFilter ? 'Nothing matches your filters.' : 'Sync to import your X bookmarks.'}
              </p>
            </div>
          ) : (
            <div className="p-4" style={{ columns, columnGap: '12px' }}>
              {bookmarks.map(b => (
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
          )}
        </div>
      </div>
    </div>
  );
}

function SidebarItem({ label, count, active, color, onClick, onEdit, onDelete }: {
  label: string; count: number; active: boolean; color: string;
  onClick: () => void; onEdit?: () => void; onDelete?: () => void;
}) {
  return (
    <button
      className={`group flex items-center gap-2.5 px-3 py-2.5 text-[14px] transition-colors w-full ${
        active
          ? 'font-bold text-text-primary bg-bg-hover'
          : 'font-medium text-text-muted hover:bg-bg-hover hover:text-text-primary'
      }`}
      onClick={onClick}
    >
      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
      <span className="flex-1 text-left truncate">{label}</span>
      <span className="text-text-muted text-[12px] tabular-nums mr-1">{count}</span>
      {onEdit && (
        <span
          className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-text-primary transition-all flex-shrink-0"
          onClick={e => { e.stopPropagation(); onEdit(); }}
        >
          <Settings className="w-3.5 h-3.5" />
        </span>
      )}
      {onDelete && (
        <span
          className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-500 transition-all flex-shrink-0"
          onClick={e => { e.stopPropagation(); onDelete(); }}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </span>
      )}
    </button>
  );
}
