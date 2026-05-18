import { useState } from 'react';
import { X, Plus, RefreshCw, Pencil, Trash2 } from 'lucide-react';
import type { Bookmark, Category } from '../../types';

interface Props {
  categories: Category[];
  bookmarks: Bookmark[];
  onClose: () => void;
  onAdd: () => void;
  onEdit: (cat: Category) => void;
  onDelete: (id: string) => void;
  onRecategorize: () => void;
}

export default function CollectionsPanel({ categories, bookmarks, onClose, onAdd, onEdit, onDelete, onRecategorize }: Props) {
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-bg-card border border-border-x rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-x flex-shrink-0">
          <span className="text-text-primary font-bold text-[15px]">Collections</span>
          <button className="p-1 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors" onClick={onClose}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="flex gap-2 px-4 py-3 border-b border-border-x flex-shrink-0">
          <button
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-x-blue text-white text-[14px] font-semibold hover:bg-[#1a8cd8] transition-colors"
            onClick={onAdd}
          >
            <Plus className="w-4 h-4" /> New collection
          </button>
          <button
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-x text-text-muted text-[14px] hover:text-text-primary hover:border-text-muted transition-colors"
            onClick={onRecategorize}
          >
            <RefreshCw className="w-3.5 h-3.5" /> Re-sort all
          </button>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 px-4 py-2">
          {categories.length === 0 ? (
            <p className="text-text-muted text-[14px] py-6 text-center">No collections yet</p>
          ) : categories.map(cat => {
            const count = bookmarks.filter(b => b.categoryId === cat.id).length;
            const kwText = (cat.keywords ?? []).join(', ');
            return (
              <div key={cat.id} className="flex items-start justify-between py-3 border-b border-border-x last:border-0 gap-3">
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: cat.color }} />
                    <span className="text-text-primary text-[14px] font-medium truncate">{cat.name}</span>
                    <span className="text-text-muted text-[13px] flex-shrink-0 tabular-nums">{count}</span>
                  </div>
                  {kwText && (
                    <p className="text-text-muted text-[12px] truncate" style={{ paddingLeft: '18px' }}>{kwText}</p>
                  )}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <button
                    className="p-1.5 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
                    onClick={() => onEdit(cat)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    className="p-1.5 rounded-full text-text-muted hover:text-red-500 hover:bg-bg-hover transition-colors"
                    onClick={() => setPendingDelete(cat)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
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
            <p className="text-text-muted text-[14px]">Bookmarks in this collection won't be deleted.</p>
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
