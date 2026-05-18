import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, Bookmark, Category, Tag, ToastItem } from '../types';
import { sendMessage } from './lib/chrome';
import { darkenHex, hexToRgba } from './lib/utils';
import SyncOverlay from './components/SyncOverlay';
import SettingsPanel from './components/SettingsPanel';
import CollectionsPanel from './components/CollectionsPanel';
import CategoryModal from './components/CategoryModal';
import BookmarkDetailModal from './components/BookmarkDetailModal';
import ToastContainer from './components/ToastContainer';
import ResponsiveShell from './components/ResponsiveShell';

const SUGGESTED_CATEGORIES = [
  { name: 'Tech',     color: '#6366f1', keywords: ['javascript','typescript','python','react','nodejs','github','coding','programming','developer','software'] },
  { name: 'AI & ML',  color: '#8b5cf6', keywords: ['ai','gpt','llm','openai','claude','chatgpt','machine learning','neural','gemini','deepmind'] },
  { name: 'Design',   color: '#ec4899', keywords: ['design','ux','ui','figma','css','typography','branding','animation','interface'] },
  { name: 'Business', color: '#f59e0b', keywords: ['startup','founder','entrepreneurship','saas','product','growth','revenue','b2b','marketing'] },
  { name: 'Finance',  color: '#10b981', keywords: ['crypto','bitcoin','stocks','investing','trading','finance','web3','defi','eth'] },
  { name: 'Science',  color: '#0ea5e9', keywords: ['research','science','biology','physics','chemistry','study','paper','space','climate'] },
  { name: 'Health',   color: '#ef4444', keywords: ['fitness','nutrition','health','workout','wellness','mindfulness','diet','sleep'] },
  { name: 'News',     color: '#6b7280', keywords: ['politics','economy','election','news','breaking','government','policy'] },
];

const DEFAULT_ACCENT = '#1d9bf0';

export default function App() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ theme: 'system', accent: DEFAULT_ACCENT });
  const [activeCategory, setActiveCategory] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncCount, setSyncCount] = useState(0);
  const [onboardingDone, setOnboardingDone] = useState(false);
  const [showCustomizeNudge, setShowCustomizeNudge] = useState(false);
  const [ready, setReady] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const syncTabIdRef = useRef<number | null>(null);
  const onboardingDoneRef = useRef(false);
  const [showCollections, setShowCollections] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [detailBookmark, setDetailBookmark] = useState<Bookmark | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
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
    const [br, cr, tr] = await Promise.all([
      sendMessage<{ bookmarks: Bookmark[] }>({ action: 'GET_BOOKMARKS', data: {} }),
      sendMessage<{ categories: Category[] }>({ action: 'GET_CATEGORIES', data: {} }),
      sendMessage<{ tags: Tag[] }>({ action: 'GET_TAGS', data: {} }),
    ]);
    setBookmarks(br.bookmarks ?? []);
    setCategories(cr.categories ?? []);
    setTags(tr.tags ?? []);
  }, []);

  // Init on mount
  useEffect(() => {
    (async () => {
      const { appSettings } = await chrome.storage.local.get('appSettings');
      const s: AppSettings = appSettings ?? { theme: 'system', accent: DEFAULT_ACCENT };
      setSettings(s);
      applyTheme(s.theme);
      applyAccent(s.accent);

      const { onboardingComplete } = await chrome.storage.local.get('onboardingComplete');
      if (onboardingComplete) {
        await loadData();
        setOnboardingDone(true);
        onboardingDoneRef.current = true;
      } else {
        const { onboardingSyncTabId } = await chrome.storage.local.get('onboardingSyncTabId');
        if (typeof onboardingSyncTabId === 'number') {
          try {
            await chrome.tabs.get(onboardingSyncTabId);
            syncTabIdRef.current = onboardingSyncTabId;
            setIsSyncing(true);
            setSyncCount(0);
            syncPollRef.current = setInterval(async () => {
              const r = await chrome.storage.local.get('bookmarks');
              setSyncCount((r.bookmarks as Bookmark[] ?? []).length);
            }, 1000);
          } catch {
            await chrome.storage.local.remove('onboardingSyncTabId');
            await chrome.storage.local.set({ onboardingComplete: true });
            await loadData();
            setOnboardingDone(true);
            onboardingDoneRef.current = true;
          }
        } else {
          const { categories } = await chrome.storage.local.get('categories');
          if (!(categories as Category[] ?? []).length) {
            for (const cat of SUGGESTED_CATEGORIES) {
              await sendMessage({ action: 'ADD_CATEGORY', data: { category: cat } });
            }
          }
          await chrome.storage.local.set({ pendingAutoScroll: true });
          const tab = await chrome.tabs.create({ url: 'https://x.com/i/bookmarks', active: true });
          if (tab.id !== undefined) {
            syncTabIdRef.current = tab.id;
            await chrome.storage.local.set({ onboardingSyncTabId: tab.id });
          }
          setIsSyncing(true);
          setSyncCount(0);
          syncPollRef.current = setInterval(async () => {
            const r = await chrome.storage.local.get('bookmarks');
            setSyncCount((r.bookmarks as Bookmark[] ?? []).length);
          }, 1000);
        }
      }
      setReady(true);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Onboarding sync complete
  useEffect(() => {
    const handler = (msg: { action: string }) => {
      if (msg.action !== 'ONBOARDING_COMPLETE') return;
      if (syncPollRef.current) clearInterval(syncPollRef.current);
      syncTabIdRef.current = null;
      setIsSyncing(false);
      setLastSynced(new Date());
      loadData().then(() => {
        onboardingDoneRef.current = true;
        setOnboardingDone(true);
        setShowCustomizeNudge(true);
      });
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, [loadData]);

  // Regular re-sync complete
  useEffect(() => {
    const handler = (msg: { action: string; data?: { stoppedEarly?: boolean } }) => {
      if (msg.action !== 'SCROLL_COMPLETE') return;
      if (!onboardingDoneRef.current) return;
      if (syncPollRef.current) clearInterval(syncPollRef.current);
      setIsSyncing(false);
      setLastSynced(new Date());
      loadData().then(() => {
        const label = msg.data?.stoppedEarly
          ? 'Caught up — only new bookmarks fetched'
          : 'Sync complete';
        addToast(label, 'success');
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
    await chrome.storage.local.set({ appSettings: updated });
  };

  const startSync = async () => {
    if (isSyncing) return;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => [] as chrome.tabs.Tab[]);
    if (!tab?.url) { addToast('Could not access current tab', 'error'); return; }
    if (!tab.url.includes('x.com') && !tab.url.includes('twitter.com')) {
      addToast('Open x.com first, then sync', 'warning'); return;
    }
    const sendStart = () => new Promise<void>((resolve, reject) => {
      chrome.tabs.sendMessage(tab.id!, { action: 'START_AUTO_SCROLL' }, () => {
        if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
        else resolve();
      });
    });
    try {
      await sendStart();
    } catch {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id! }, files: ['content/injected.js'], world: 'MAIN' });
        await chrome.scripting.executeScript({ target: { tabId: tab.id! }, files: ['content/content.js'] });
        await new Promise(r => setTimeout(r, 300));
        await sendStart();
      } catch {
        addToast('Could not reach x.com — try refreshing it', 'error'); return;
      }
    }
    setIsSyncing(true);
    setSyncCount(0);
    syncPollRef.current = setInterval(async () => {
      const r = await chrome.storage.local.get('bookmarks');
      setSyncCount((r.bookmarks as Bookmark[] ?? []).length);
    }, 1000);
  };

  const stopSync = async () => {
    if (syncPollRef.current) clearInterval(syncPollRef.current);
    setIsSyncing(false);
    loadData();

    if (syncTabIdRef.current !== null) {
      chrome.tabs.sendMessage(syncTabIdRef.current, { action: 'STOP_SCROLL' }).catch(() => {});
      const tabToClose = syncTabIdRef.current;
      syncTabIdRef.current = null;
      setTimeout(() => chrome.tabs.remove(tabToClose).catch(() => {}), 600);
      await chrome.storage.local.remove('onboardingSyncTabId');
      await chrome.storage.local.set({ onboardingComplete: true });
      onboardingDoneRef.current = true;
      setOnboardingDone(true);
      setShowCustomizeNudge(true);
      return;
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => [] as chrome.tabs.Tab[]);
    if (tab?.id) chrome.tabs.sendMessage(tab.id, { action: 'STOP_SCROLL' }).catch(() => {});
  };

  const applyBaseFilters = (list: Bookmark[]): Bookmark[] => {
    if (activeCategory === 'uncategorized') list = list.filter(b => !b.categoryId);
    else if (activeCategory) list = list.filter(b => b.categoryId === activeCategory);
    if (typeFilter) list = list.filter(b => b.mediaType === typeFilter);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(b =>
        b.text?.toLowerCase().includes(q) ||
        b.authorName?.toLowerCase().includes(q) ||
        b.authorHandle?.toLowerCase().includes(q) ||
        b.hashtags?.some(h => h.toLowerCase().includes(q))
      );
    }
    return list;
  };

  const getFilteredBookmarks = (): Bookmark[] => {
    let list = applyBaseFilters(bookmarks);
    if (tagFilter) list = list.filter(b => b.tagIds?.includes(tagFilter));
    return list;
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

  const deleteCategory = async (id: string) => {
    await sendMessage({ action: 'DELETE_CATEGORY', data: { id } });
    if (activeCategory === id) setActiveCategory('');
    addToast('Collection deleted', 'success');
    await loadData();
  };

  const recategorizeAll = async () => {
    const r = await sendMessage<{ changed: number }>({ action: 'RECATEGORIZE_BOOKMARKS', data: {} });
    await loadData();
    addToast(`Re-sorted — ${r.changed} bookmark${r.changed !== 1 ? 's' : ''} updated`, 'success');
  };

  const assignCategory = async (bookmarkId: string, categoryId: string | null) => {
    await sendMessage({ action: 'ASSIGN_CATEGORY', data: { bookmarkId, categoryId } });
    await loadData();
    setDetailBookmark(prev => prev?.id === bookmarkId ? { ...prev, categoryId } : prev);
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

  // First-run sync screen
  if (!onboardingDone && isSyncing) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-bg-base gap-3 p-8 text-center">
        <div className="text-x-blue font-bold text-base flex items-center gap-2">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
          </svg>
          bookmarX
        </div>
        <div className="w-8 h-8 border-2 border-bg-hover border-t-x-blue rounded-full animate-spin" />
        <p className="text-text-primary font-semibold text-sm">Syncing your bookmarks…</p>
        <p className="text-x-blue text-sm font-medium min-h-5">
          {syncCount > 0 ? `${syncCount} bookmark${syncCount !== 1 ? 's' : ''} captured` : 'Opening x.com/bookmarks…'}
        </p>
        <p className="text-text-muted text-xs max-w-[200px]">We'll close that tab and bring you right back when done</p>
        <button
          className="mt-4 border border-border-x text-text-muted text-xs px-4 py-1.5 rounded-full hover:border-red-500 hover:text-red-500 transition-colors"
          onClick={stopSync}
        >
          Cancel
        </button>
      </div>
    );
  }

  const filtered = getFilteredBookmarks();
  // Keep tags available for potential future use in modals
  void tags;

  return (
    <div className="h-screen w-full bg-bg-base text-text-primary overflow-hidden flex flex-col">
      {showCustomizeNudge && (
        <div className="flex items-center gap-2 px-3 py-2 bg-x-blue/10 border-b border-border-x text-xs text-text-muted flex-shrink-0">
          <span className="flex-1">Default collections applied.</span>
          <button
            className="text-x-blue font-medium hover:underline"
            onClick={() => { setShowCustomizeNudge(false); setShowCollections(true); }}
          >
            Customize →
          </button>
          <button
            className="text-text-muted hover:text-text-primary text-base leading-none"
            onClick={() => setShowCustomizeNudge(false)}
          >
            ×
          </button>
        </div>
      )}
      <div className="flex-1 min-h-0">
        <ResponsiveShell
          bookmarks={filtered}
          categories={categories}
          activeCategory={activeCategory}
          searchQuery={searchQuery}
          typeFilter={typeFilter}
          isSyncing={isSyncing}
          onSearch={setSearchQuery}
          onCategoryChange={(cat) => { setActiveCategory(cat); setTagFilter(''); }}
          onTypeFilter={setTypeFilter}
          onSync={startSync}
          onExport={() => exportBookmarks('json')}
          onBookmarkClick={(id) => {
            const b = bookmarks.find(x => x.id === id);
            if (b) setDetailBookmark(b);
          }}
          onManageCollections={() => setShowCollections(true)}
          onSettings={() => setShowSettings(true)}
          onEditCategory={openCategoryModal}
        />
      </div>
      {isSyncing && onboardingDone && (
        <SyncOverlay count={syncCount} onStop={stopSync} />
      )}
      {showSettings && (
        <SettingsPanel
          theme={settings.theme}
          accent={settings.accent}
          onClose={() => setShowSettings(false)}
          onTheme={(t) => saveSettings({ theme: t as AppSettings['theme'] })}
          onAccent={(c) => saveSettings({ accent: c })}
          onSync={() => { setShowSettings(false); startSync(); }}
          onExportJson={() => { setShowSettings(false); exportBookmarks('json'); }}
          onExportCsv={() => { setShowSettings(false); exportBookmarks('csv'); }}
          onImport={handleImport}
          onManage={() => { setShowSettings(false); setShowCollections(true); }}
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
          onRecategorize={recategorizeAll}
        />
      )}
      {showCategoryModal && (
        <CategoryModal
          category={editingCategory}
          onClose={() => setShowCategoryModal(false)}
          onSave={saveCategory}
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
