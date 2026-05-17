import { Search, RefreshCw, Download, SlidersHorizontal, Plus, Settings } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import BookmarkCard from '@/components/BookmarkCard';
import type { Bookmark, Category } from '../../../types';

const COLLECTION_COLORS: Record<string, string> = {
  default: '#1d9bf0',
  Tech: '#1d9bf0',
  'AI & ML': '#7c3aed',
  Design: '#ec4899',
  Business: '#f59e0b',
  Finance: '#10b981',
  Science: '#0ea5e9',
  Health: '#ef4444',
  News: '#6b7280',
};

interface Props {
  bookmarks: Bookmark[];
  categories: Category[];
  activeCategory: string;
  searchQuery: string;
  isSyncing: boolean;
  onSearch: (q: string) => void;
  onCategoryChange: (id: string) => void;
  onSync: () => void;
  onExport: () => void;
  onBookmarkClick: (id: string) => void;
  onManageCollections: () => void;
  onSettings: () => void;
}

export default function MagazineLayout({
  bookmarks, categories, activeCategory, searchQuery, isSyncing,
  onSearch, onCategoryChange, onSync, onExport, onBookmarkClick,
  onManageCollections, onSettings,
}: Props) {
  const totalCount = bookmarks.length;

  return (
    <div className="flex h-full bg-bg-base overflow-hidden">
      {/* Sidebar */}
      <div className="w-[200px] flex-shrink-0 border-r border-border-x flex flex-col">
        <div className="p-4 border-b border-border-x">
          <div className="flex items-center justify-between mb-3">
            <span className="text-text-primary font-bold text-base">Collections</span>
            <button
              onClick={onSettings}
              className="text-text-muted hover:text-text-primary transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
          <Button size="sm" className="w-full" onClick={onManageCollections}>
            <Plus className="w-3.5 h-3.5" />
            New Collection
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2">
            <button
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-colors ${
                activeCategory === ''
                  ? 'bg-bg-hover text-text-primary'
                  : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'
              }`}
              onClick={() => onCategoryChange('')}
            >
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: '#1d9bf0' }} />
              <span className="flex-1 text-left truncate">All Bookmarks</span>
              <span className="text-xs text-text-muted">{totalCount}</span>
            </button>
            {categories.map(cat => {
              const count = bookmarks.filter(b => b.categoryId === cat.id).length;
              const color = cat.color ?? COLLECTION_COLORS[cat.name] ?? COLLECTION_COLORS.default;
              return (
                <button
                  key={cat.id}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-colors ${
                    activeCategory === cat.id
                      ? 'bg-bg-hover text-text-primary'
                      : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'
                  }`}
                  onClick={() => onCategoryChange(cat.id)}
                >
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                  <span className="flex-1 text-left truncate">{cat.name}</span>
                  <span className="text-xs text-text-muted">{count}</span>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border-x">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <Input
              className="pl-9 h-8 text-sm"
              placeholder="Search bookmarks..."
              value={searchQuery}
              onChange={e => onSearch(e.target.value)}
            />
          </div>
          <Button variant="outline" size="sm" className="gap-1.5 h-8">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5 h-8" onClick={onSync} disabled={isSyncing}>
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            Sync
          </Button>
          <Button size="sm" className="gap-1.5 h-8" onClick={onExport}>
            <Download className="w-3.5 h-3.5" />
            Export
          </Button>
        </div>

        {/* Count row */}
        <div className="px-4 py-2 text-text-muted text-xs border-b border-border-x">
          {bookmarks.length} bookmarks
        </div>

        {/* Masonry grid */}
        <ScrollArea className="flex-1">
          <div className="p-4" style={{ columns: 3, columnGap: '12px' }}>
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
                mediaUrls={b.media?.map(m => m.url) ?? []}
                mediaType={b.mediaType}
                externalUrl={b.tweetUrl}
                compact={false}
                onClick={() => onBookmarkClick(b.id)}
              />
            ))}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
