import { useEffect, useRef, useState } from 'react';
import CompactLayout from './layout/CompactLayout';
import MagazineLayout from './layout/MagazineLayout';
import type { Bookmark, Category, SavedSearch } from '../../types';

// < 640  → CompactLayout (no sidebar, 1-col cards)
// ≥ 640  → MagazineLayout (adapts internally)

export interface ShellProps {
  bookmarks: Bookmark[];
  allBookmarks: Bookmark[];
  categories: Category[];
  activeCategory: string;
  searchQuery: string;
  typeFilter: string;
  isSyncing: boolean;
  onSearch: (q: string) => void;
  accountFilter: string;
  onAccountFilter: (handle: string) => void;
  onCategoryChange: (id: string) => void;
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

export default function ResponsiveShell(props: ShellProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full">
      {width > 0 && (
        width < 640
          ? <CompactLayout {...props} width={width} />
          : <MagazineLayout {...props} width={width} />
      )}
    </div>
  );
}
