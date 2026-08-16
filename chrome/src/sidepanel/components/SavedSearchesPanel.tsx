import { useState } from 'react';
import { X, Pencil, Trash2, Search } from 'lucide-react';
import type { Category, SavedSearch, Tag } from '../../types';

interface Props {
  savedSearches: SavedSearch[];
  categories: Category[];
  tags: Tag[];
  onClose: () => void;
  onApply: (search: SavedSearch) => void;
  onRename: (search: SavedSearch) => void;
  onDelete: (id: string) => void;
}

function describeFilters(f: SavedSearch['filters'], categories: Category[], tags: Tag[]): string {
  const parts: string[] = [];
  if (f.query) parts.push(`"${f.query}"`);
  if (f.categoryId === 'uncategorized') parts.push('Uncategorized');
  else if (f.categoryId) parts.push(categories.find(c => c.id === f.categoryId)?.name ?? 'a deleted collection');
  if (f.tagId) parts.push(`#${tags.find(t => t.id === f.tagId)?.name ?? 'a deleted tag'}`);
  if (f.mediaType) parts.push(f.mediaType);
  if (f.accountHandle) parts.push(`@${f.accountHandle}`);
  return parts.length > 0 ? parts.join(' · ') : 'All bookmarks';
}

export default function SavedSearchesPanel({ savedSearches, categories, tags, onClose, onApply, onRename, onDelete }: Props) {
  const [pendingDelete, setPendingDelete] = useState<SavedSearch | null>(null);

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-bg-card border border-border-x rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-x flex-shrink-0">
          <span className="text-text-primary font-bold text-[15px]">Saved Searches</span>
          <button className="p-1 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors" onClick={onClose}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 px-4 py-2">
          {savedSearches.length === 0 ? (
            <p className="text-text-muted text-[14px] py-6 text-center">
              No saved searches yet. Set up a search or filter, then use "Save this search" to add one.
            </p>
          ) : savedSearches.map(s => (
            <div key={s.id} className="flex items-start justify-between py-3 border-b border-border-x last:border-0 gap-3">
              <button
                className="flex flex-col gap-0.5 min-w-0 flex-1 text-left"
                onClick={() => onApply(s)}
              >
                <div className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />
                  <span className="text-text-primary text-[14px] font-medium truncate">{s.name}</span>
                </div>
                <p className="text-text-muted text-[12px] truncate" style={{ paddingLeft: '20px' }}>
                  {describeFilters(s.filters, categories, tags)}
                </p>
              </button>
              <div className="flex gap-1 flex-shrink-0">
                <button
                  className="p-1.5 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
                  onClick={() => onRename(s)}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  className="p-1.5 rounded-full text-text-muted hover:text-red-500 hover:bg-bg-hover transition-colors"
                  onClick={() => setPendingDelete(s)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Delete confirm */}
      {pendingDelete && (
        <div
          className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="bg-bg-card border border-border-x rounded-2xl p-5 w-full max-w-xs flex flex-col gap-3"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-text-primary font-bold text-[15px]">Delete "{pendingDelete.name}"?</p>
            <p className="text-text-muted text-[14px]">This only removes the saved search — your bookmarks are unaffected.</p>
            <div className="flex gap-2 justify-end">
              <button
                className="px-4 py-2 rounded-full border border-border-x text-text-primary text-[14px] hover:bg-bg-hover transition-colors"
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 rounded-full bg-red-500 text-white text-[14px] font-semibold hover:bg-red-600 transition-colors"
                onClick={() => { onDelete(pendingDelete.id); setPendingDelete(null); }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
