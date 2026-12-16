import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Fuse from 'fuse.js';
import type { AppSettings, Bookmark, Category, SavedSearch, SavedSearchFilters, Tag, ToastItem } from '../types';
import { sendMessage, storageGet, storageSet, storageRemove } from './lib/chrome';
import { darkenHex, hexToRgba } from './lib/utils';
import SyncOverlay from './components/SyncOverlay';
import SettingsPanel from './components/SettingsPanel';
import CollectionsPanel from './components/CollectionsPanel';
import CategoryModal from './components/CategoryModal';
import BookmarkDetailModal from './components/BookmarkDetailModal';
import SavedSearchModal from './components/SavedSearchModal';
import SavedSearchesPanel from './components/SavedSearchesPanel';
import UpdateNoticeModal from './components/UpdateNoticeModal';
import ToastContainer from './components/ToastContainer';
import ResponsiveShell from './components/ResponsiveShell';

const DEFAULT_ACCENT = '#1d9bf0';

// Tweet text and author identity are the most meaningful match signals; hashtags/mentions
// are supporting metadata, so they're weighted lower.
const SEARCH_OPTIONS: ConstructorParameters<typeof Fuse<Bookmark>>[1] = {
  keys: [
    { name: 'text', weight: 0.4 },
    { name: 'authorName', weight: 0.25 },
    { name: 'authorHandle', weight: 0.25 },
    { name: 'hashtags', weight: 0.07 },
    { name: 'mentions', weight: 0.03 },
  ],
  threshold: 0.3,
  distance: 100,
  ignoreLocation: true,
  minMatchCharLength: 2,
};

export default function App() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ theme: 'system', accent: DEFAULT_ACCENT });
  const [activeCategory, setActiveCategory] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncCount, setSyncCount] = useState(0);
  const [ready, setReady] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCollections, setShowCollections] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [detailBookmark, setDetailBookmark] = useState<Bookmark | null>(null);
  const [showSavedSearches, setShowSavedSearches] = useState(false);
  const [showSaveSearchModal, setShowSaveSearchModal] = useState(false);
  const [renamingSavedSearch, setRenamingSavedSearch] = useState<SavedSearch | null>(null);
  const [updateNotice, setUpdateNotice] = useState<{ version: string } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const syncTabIdRef = useRef<number | null>(null);
  const syncPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const addToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const applyTheme = useCallback((theme: string) => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
    root.classList.toggle('dark', isDark);
  }, []);

  const applyAccent = useCallback((color: string) => {
    const root = document.documentElement;
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-hover', darkenHex(color, 18));
    root.style.setProperty('--accent-muted', hexToRgba(color, 0.12));
  }, []);

  const loadData = useCallback(async () => {
    const [br, cr, tr, sr] = await Promise.all([
      sendMessage<{ bookmarks: Bookmark[] }>({ action: 'GET_BOOKMARKS', data: {} }),
      sendMessage<{ categories: Category[] }>({ action: 'GET_CATEGORIES', data: {} }),
      sendMessage<{ tags: Tag[] }>({ action: 'GET_TAGS', data: {} }),
      sendMessage<{ savedSearches: SavedSearch[] }>({ action: 'GET_SAVED_SEARCHES', data: {} }),
    ]);
    setBookmarks(br?.bookmarks ?? []);
    setCategories(cr?.categories ?? []);
    setTags(tr?.tags ?? []);
    setSavedSearches(sr?.savedSearches ?? []);
  }, []);

  // Init on mount
  useEffect(() => {
    // Analytics were removed: delete the random ID that older versions kept.
    localStorage.removeItem('bm_client_id');
    chrome.storage.local.remove('bm_client_id');
    (async () => {
      try {
        const { appSettings, syncOverlayActive } = await storageGet(['appSettings', 'syncOverlayActive']);
        const s: AppSettings = appSettings ?? { theme: 'system', accent: DEFAULT_ACCENT };
        setSettings(s);
        applyTheme(s.theme);
        applyAccent(s.accent);
        // Recover sync state BEFORE loadData — a messaging error in loadData must not prevent this
        if (syncOverlayActive) {
          setIsSyncing(true);
          syncPollRef.current = setInterval(async () => {
            const r = await storageGet('syncSessionCount');
            setSyncCount((r.syncSessionCount as number | undefined) ?? 0);
            loadData().catch(() => {});
          }, 1000);
        }
      } catch {
        // storage not ready
      }
      try {
        await loadData();
        const { pendingUpdateNotice } = await storageGet('pendingUpdateNotice');
        const notice = pendingUpdateNotice as { version: string; shown: boolean } | undefined;
        if (notice && !notice.shown) setUpdateNotice(notice);
      } catch {
        // background not ready yet — panel still shows (empty state)
      }
      setReady(true);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync complete / aborted
  useEffect(() => {
    const handler = (msg: { action: string; data?: { stoppedEarly?: boolean } }) => {
      if (msg.action === 'SYNC_ABORTED') {
        if (syncPollRef.current) clearInterval(syncPollRef.current);
        syncTabIdRef.current = null;
        setIsSyncing(false);
        setSyncCount(0);
        loadData();
        return;
      }
      if (msg.action === 'STORAGE_FULL') {
        if (syncPollRef.current) clearInterval(syncPollRef.current);
        syncTabIdRef.current = null;
        setIsSyncing(false);
        setSyncCount(0);
        loadData();
        addToast('Storage full — export your bookmarks to free up space', 'error');
        return;
      }
      if (msg.action !== 'SCROLL_COMPLETE') return;
      if (syncPollRef.current) clearInterval(syncPollRef.current);
      setIsSyncing(false);
      loadData().then(async () => {
        if (!msg.data?.stoppedEarly) {
          const r = await storageGet('bookmarks');
          const count = (r.bookmarks as unknown[] | undefined)?.length ?? 0;
          if (count === 0) {
            addToast('No bookmarks found — bookmark some posts on X first', 'error');
            return;
          }
        }
        addToast(msg.data?.stoppedEarly ? 'Caught up — only new bookmarks fetched' : 'Sync complete', 'success');
      });
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, [loadData, addToast]);

  useEffect(() => { applyTheme(settings.theme); }, [settings.theme, applyTheme]);
  useEffect(() => { applyAccent(settings.accent); }, [settings.accent, applyAccent]);

  const saveSettings = async (patch: Partial<AppSettings>) => {
    const updated = { ...settings, ...patch };
    setSettings(updated);
    await storageSet({ appSettings: updated });
  };

  const startSync = async () => {
    if (isSyncing) return;
    await storageSet({ pendingAutoScroll: true, syncOverlayActive: true });

    // Set up the sync UI state and poll BEFORE opening the tab. In Firefox the
    // sidebar's JS context can be suspended the moment a new active tab gains
    // focus, so anything after `await chrome.tabs.create` may never run.
    setIsSyncing(true);
    setSyncCount(0);
    syncPollRef.current = setInterval(async () => {
      const r = await storageGet('syncSessionCount');
      setSyncCount((r.syncSessionCount as number | undefined) ?? 0);
      loadData().catch(() => {});
    }, 1000);

    // Firefox tabs.create is callback-based in chrome.* — call with callback to get the tab ID.
    chrome.tabs.create({ url: 'https://x.com/i/history', active: true }, (tab) => {
      if (chrome.runtime.lastError || !tab?.id) return; // creation failed — poll still running, user can cancel
      syncTabIdRef.current = tab.id;
      storageSet({ syncTabId: tab.id }).catch(() => {});
    });
  };

  const stopSync = async () => {
    if (syncPollRef.current) clearInterval(syncPollRef.current);
    setIsSyncing(false);
    loadData();

    const tabId = syncTabIdRef.current;
    syncTabIdRef.current = null;

    await storageRemove(['syncOverlayActive', 'syncTabId']);

    if (tabId !== null) {
      chrome.tabs.sendMessage(tabId, { action: 'STOP_SCROLL' }, () => { void chrome.runtime.lastError; });
      setTimeout(() => chrome.tabs.update(tabId, { url: 'https://x.com/home' }, () => { void chrome.runtime.lastError; }), 500);
      return;
    }

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tid = tabs?.[0]?.id;
      if (!tid) return;
      chrome.tabs.sendMessage(tid, { action: 'STOP_SCROLL' }, () => { void chrome.runtime.lastError; });
      setTimeout(() => chrome.tabs.update(tid, { url: 'https://x.com/home' }, () => { void chrome.runtime.lastError; }), 500);
    });
  };

  // Rebuilt only when the bookmark set itself changes (e.g. after a sync), not on every
  // keystroke or filter change — keeps typing responsive on large bookmark counts.
  const searchIndex = useMemo(() => new Fuse(bookmarks, SEARCH_OPTIONS), [bookmarks]);

  const searchMatchIds = useMemo(() => {
    if (!searchQuery) return null;
    return new Set(searchIndex.search(searchQuery).map(r => r.item.id));
  }, [searchIndex, searchQuery]);

  const applyBaseFilters = (list: Bookmark[]): Bookmark[] => {
    if (activeCategory === 'uncategorized') list = list.filter(b => !b.categoryId);
    else if (activeCategory) list = list.filter(b => b.categoryId === activeCategory);
    if (accountFilter) list = list.filter(b => b.syncedByHandles?.includes(accountFilter));
    if (typeFilter) list = list.filter(b => b.mediaType === typeFilter);
    if (searchMatchIds) list = list.filter(b => searchMatchIds.has(b.id));
    return list;
  };

  const getFilteredBookmarks = (): Bookmark[] => {
    let list = applyBaseFilters(bookmarks);
    if (tagFilter) list = list.filter(b => b.tagIds?.includes(tagFilter));
    return list;
  };

  const hasActiveFilters = !!(searchQuery || activeCategory || tagFilter || typeFilter || accountFilter);

  const currentSearchFilters = (): SavedSearchFilters => ({
    query: searchQuery,
    categoryId: activeCategory,
    tagId: tagFilter,
    mediaType: typeFilter,
    accountHandle: accountFilter,
  });

  const applySavedSearch = (s: SavedSearch) => {
    setSearchQuery(s.filters.query);
    setActiveCategory(s.filters.categoryId);
    setTagFilter(s.filters.tagId);
    setTypeFilter(s.filters.mediaType);
    setAccountFilter(s.filters.accountHandle);
    setShowSavedSearches(false);
  };

  const openCategoryModal = (cat: Category | null = null) => {
    setEditingCategory(cat);
    setShowCategoryModal(true);
  };

  const saveCategory = async (data: { name: string; color: string; keywords: string[] }) => {
    if (editingCategory) {
      await sendMessage({ action: 'UPDATE_CATEGORY', data: { id: editingCategory.id, updates: data } });
      addToast('Collection updated', 'success');
    } else {
      await sendMessage({ action: 'ADD_CATEGORY', data: { category: data } });
      addToast('Collection created', 'success');
    }
    setShowCategoryModal(false);
    await loadData();
  };

  const removeAccount = async (handle: string) => {
    await sendMessage({ action: 'REMOVE_ACCOUNT', data: { handle } });
    if (accountFilter === handle) setAccountFilter('');
    addToast(`@${handle} removed`, 'success');
    await loadData();
  };

  const deleteCategory = async (id: string) => {
    await sendMessage({ action: 'DELETE_CATEGORY', data: { id } });
    if (activeCategory === id) setActiveCategory('');
    addToast('Collection deleted', 'success');
    await loadData();
  };

  const assignCategory = async (bookmarkId: string, categoryId: string | null) => {
    await sendMessage({ action: 'ASSIGN_CATEGORY', data: { bookmarkId, categoryId } });
    await loadData();
    setDetailBookmark(prev => prev?.id === bookmarkId ? { ...prev, categoryId } : prev);
    const name = categoryId ? categories.find(c => c.id === categoryId)?.name : null;
    addToast(name ? `Moved to "${name}"` : 'Removed from collection', 'success');
  };

  const saveCurrentSearch = async (name: string) => {
    await sendMessage({ action: 'ADD_SAVED_SEARCH', data: { name, filters: currentSearchFilters() } });
    setShowSaveSearchModal(false);
    addToast('Search saved', 'success');
    await loadData();
  };

  const renameSavedSearch = async (name: string) => {
    if (!renamingSavedSearch) return;
    await sendMessage({ action: 'UPDATE_SAVED_SEARCH', data: { id: renamingSavedSearch.id, updates: { name } } });
    setRenamingSavedSearch(null);
    addToast('Saved search renamed', 'success');
    await loadData();
  };

  const deleteSavedSearch = async (id: string) => {
    await sendMessage({ action: 'DELETE_SAVED_SEARCH', data: { id } });
    addToast('Saved search deleted', 'success');
    await loadData();
  };

  const dismissUpdateNotice = async () => {
    setUpdateNotice(null);
    await storageRemove('pendingUpdateNotice');
  };

  const exportBookmarks = async (format: 'json' | 'csv') => {
    const r = await sendMessage<{ success: boolean; data: string; filename: string }>({
      action: 'EXPORT_BOOKMARKS', data: { format },
    });
    if (!r.success) { addToast('Export failed', 'error'); return; }
    const blob = new Blob([r.data], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: r.filename });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast(`Exported as ${format.toUpperCase()}`, 'success');
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!Array.isArray(data)) { addToast('Invalid file — expected a JSON array', 'error'); return; }
      const r = await sendMessage<{ success: boolean; added: number; skipped: number; error?: string }>({
        action: 'IMPORT_BOOKMARKS', data: { bookmarks: data },
      });
      if (!r.success) { addToast(r.error ?? 'Import failed', 'error'); return; }
      await loadData();
      const msg = `Imported ${r.added} bookmark${r.added !== 1 ? 's' : ''}` +
        (r.skipped > 0 ? ` · ${r.skipped} already existed` : '');
      addToast(msg, 'success');
    } catch {
      addToast('Could not read file — make sure it is a valid JSON export', 'error');
    }
  };

  const createCategoryForDetail = async (data: { name: string; color: string; keywords: string[] }): Promise<Category> => {
    const r = await sendMessage<{ category: Category }>({ action: 'ADD_CATEGORY', data: { category: data } });
    addToast('Collection created', 'success');
    await loadData();
    return r.category;
  };

  if (!ready) return null;

  const filtered = getFilteredBookmarks();
  void tags;

  return (
    <div className="h-screen w-full bg-bg-base text-text-primary overflow-hidden flex flex-col">
      <div className="flex-1 min-h-0">
        <ResponsiveShell
          bookmarks={filtered}
          allBookmarks={bookmarks}
          categories={categories}
          activeCategory={activeCategory}
          searchQuery={searchQuery}
          typeFilter={typeFilter}
          isSyncing={isSyncing}
          onSearch={setSearchQuery}
          accountFilter={accountFilter}
          onAccountFilter={setAccountFilter}
          onCategoryChange={(cat) => { setActiveCategory(cat); setTagFilter(''); }}
          onTypeFilter={setTypeFilter}
          onSync={startSync}
          onExport={() => exportBookmarks('json')}
          onImport={handleImport}
          onBookmarkClick={(id) => {
            const b = bookmarks.find(x => x.id === id);
            if (b) { setDetailBookmark(b); }
          }}
          onManageCollections={() => setShowCollections(true)}
          onNewCollection={() => openCategoryModal(null)}
          onSettings={() => { setShowSettings(true); }}
          onEditCategory={openCategoryModal}
          onDeleteCategory={(cat) => deleteCategory(cat.id)}
          savedSearches={savedSearches}
          canSaveSearch={hasActiveFilters}
          onSaveSearch={() => setShowSaveSearchModal(true)}
          onApplySavedSearch={applySavedSearch}
          onRenameSavedSearch={(s) => setRenamingSavedSearch(s)}
          onDeleteSavedSearch={deleteSavedSearch}
        />
      </div>
      {isSyncing && (
        <SyncOverlay count={syncCount} onStop={stopSync} />
      )}
      {showSettings && (
        <SettingsPanel
          theme={settings.theme}
          accent={settings.accent}
          accounts={[...new Set(bookmarks.flatMap(b => b.syncedByHandles ?? []))]}
          onClose={() => setShowSettings(false)}
          onTheme={(t) => saveSettings({ theme: t as AppSettings['theme'] })}
          onAccent={(c) => saveSettings({ accent: c })}
          onSync={() => { setShowSettings(false); startSync(); }}
          onExportJson={() => { setShowSettings(false); exportBookmarks('json'); }}
          onExportCsv={() => { setShowSettings(false); exportBookmarks('csv'); }}
          onImport={handleImport}
          onManage={() => { setShowSettings(false); setShowCollections(true); }}
          onManageSavedSearches={() => { setShowSettings(false); setShowSavedSearches(true); }}
          onRemoveAccount={removeAccount}
        />
      )}
      {showCollections && (
        <CollectionsPanel
          categories={categories}
          bookmarks={bookmarks}
          onClose={() => setShowCollections(false)}
          onAdd={() => openCategoryModal()}
          onEdit={openCategoryModal}
          onDelete={deleteCategory}
        />
      )}
      {showCategoryModal && (
        <CategoryModal
          category={editingCategory}
          onClose={() => setShowCategoryModal(false)}
          onSave={saveCategory}
        />
      )}
      {showSavedSearches && (
        <SavedSearchesPanel
          savedSearches={savedSearches}
          categories={categories}
          tags={tags}
          onClose={() => setShowSavedSearches(false)}
          onApply={applySavedSearch}
          onRename={(s) => setRenamingSavedSearch(s)}
          onDelete={deleteSavedSearch}
        />
      )}
      {showSaveSearchModal && (
        <SavedSearchModal
          title="Save Search"
          onClose={() => setShowSaveSearchModal(false)}
          onSave={saveCurrentSearch}
        />
      )}
      {renamingSavedSearch && (
        <SavedSearchModal
          title="Rename Saved Search"
          initialName={renamingSavedSearch.name}
          onClose={() => setRenamingSavedSearch(null)}
          onSave={renameSavedSearch}
        />
      )}
      {updateNotice && (
        <UpdateNoticeModal
          version={updateNotice.version}
          onClose={dismissUpdateNotice}
        />
      )}
      {detailBookmark && (
        <BookmarkDetailModal
          bookmark={detailBookmark}
          categories={categories}
          tags={tags}
          onClose={() => setDetailBookmark(null)}
          onAssignCategory={assignCategory}
          onCreateCategory={createCategoryForDetail}
        />
      )}
      <ToastContainer toasts={toasts} />
    </div>
  );
}
