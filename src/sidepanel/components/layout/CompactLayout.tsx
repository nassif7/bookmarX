import { Search, RefreshCw, Download } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import BookmarkCard from '@/components/BookmarkCard';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Bookmark, Category } from '../../../types';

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
}

export default function CompactLayout({
  bookmarks, categories, activeCategory, searchQuery, isSyncing,
  onSearch, onCategoryChange, onSync, onExport, onBookmarkClick,
}: Props) {
  return (
    <div className="flex flex-col h-full bg-bg-base">
      {/* Search */}
      <div className="p-3 border-b border-border-x">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <Input
            className="pl-9"
            placeholder="Search bookmarks..."
            value={searchQuery}
            onChange={e => onSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Collection dropdown + actions */}
      <div className="flex gap-2 p-3 border-b border-border-x">
        <select
          className="flex-1 h-9 rounded-full border border-border-x bg-bg-card text-text-primary text-sm px-3 focus:outline-none focus:border-x-blue"
          value={activeCategory}
          onChange={e => onCategoryChange(e.target.value)}
        >
          <option value="">All Bookmarks ({bookmarks.length})</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <Button variant="outline" size="icon" onClick={onSync} disabled={isSyncing}>
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
        </Button>
        <Button variant="outline" size="icon" onClick={onExport}>
          <Download className="w-4 h-4" />
        </Button>
      </div>

      {/* Count */}
      <div className="px-4 py-2 text-text-muted text-xs">{bookmarks.length} bookmarks</div>

      {/* List */}
      <ScrollArea className="flex-1">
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
            compact={true}
            onClick={() => onBookmarkClick(b.id)}
          />
        ))}
      </ScrollArea>
    </div>
  );
}
