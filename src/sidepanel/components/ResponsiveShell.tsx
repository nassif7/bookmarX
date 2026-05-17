import { useEffect, useRef, useState } from 'react';
import CompactLayout from './layout/CompactLayout';
import MagazineLayout from './layout/MagazineLayout';
import type { Bookmark, Category } from '../../types';

const BREAKPOINT = 480;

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

export default function ResponsiveShell(props: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMagazine, setIsMagazine] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setIsMagazine(entry.contentRect.width >= BREAKPOINT);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full">
      {isMagazine
        ? <MagazineLayout {...props} />
        : <CompactLayout {...props} />}
    </div>
  );
}
