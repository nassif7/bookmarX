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

interface Bookmark {
  id: string;
  text: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  tweetUrl: string;
  dateBookmarked: string;
  createdAt: string;
  media?: Array<{ type: string; url: string; thumb?: string }>;
  mediaType: string;
  hashtags?: string[];
  mentions?: string[];
  categoryId?: string | null;
  tagIds?: string[];
  syncedByHandles?: string[];
  status?: 'unavailable';
  quotedTweet?: {
    text: string;
    authorName: string;
    authorHandle: string;
    authorAvatar?: string;
    media?: Array<{ type: string; url: string; thumb?: string }>;
  };
}

// Placeholder captured for a bookmarked tweet that's no longer available on X
// (deleted, suspended account, etc.) — carries no tweet content, only an id.
interface UnavailableTweetMarker {
  id: string;
  unavailable: true;
  reason: string;
}

function isUnavailableMarker(b: Bookmark | UnavailableTweetMarker): b is UnavailableTweetMarker {
  return (b as UnavailableTweetMarker).unavailable === true;
}

interface Category {
  id: string;
  name: string;
  color: string;
  keywords: string[];
  createdAt: string;
}

interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

// A snapshot of filter state, not a live reference — if the referenced collection/tag/account
// is deleted later, the saved search just matches nothing for that piece instead of erroring.
interface SavedSearchFilters {
  query: string;
  categoryId: string;
  tagId: string;
  mediaType: string;
  accountHandle: string;
}

interface SavedSearch {
  id: string;
  name: string;
  createdAt: string;
  filters: SavedSearchFilters;
}

const STORAGE_KEYS = {
  BOOKMARKS: 'bookmarks',
  CATEGORIES: 'categories',
  TAGS: 'tags',
  SAVED_SEARCHES: 'savedSearches',
} as const;

// Accumulates IDs seen during a sync; used to prune deleted bookmarks on full sync
let syncSessionIds: Set<string> | null = null;
let syncSessionHandle: string | null = null;


async function initializeStorage() {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.BOOKMARKS,
    STORAGE_KEYS.CATEGORIES,
    STORAGE_KEYS.TAGS,
    STORAGE_KEYS.SAVED_SEARCHES,
  ]);
  if (!result[STORAGE_KEYS.BOOKMARKS]) await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: [] });
  if (!result[STORAGE_KEYS.CATEGORIES]) await chrome.storage.local.set({ [STORAGE_KEYS.CATEGORIES]: [] });
  if (!result[STORAGE_KEYS.TAGS]) await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: [] });
  if (!result[STORAGE_KEYS.SAVED_SEARCHES]) await chrome.storage.local.set({ [STORAGE_KEYS.SAVED_SEARCHES]: [] });
}

chrome.runtime.onInstalled.addListener((details) => {
  initializeStorage();
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  if (details.reason === 'install') {
    (async () => {
      await chrome.storage.local.set({ pendingAutoScroll: true, isOnboardingSync: true });
      const tab = await chrome.tabs.create({ url: 'https://x.com/i/history', active: true });
      if (tab.id !== undefined) {
        await chrome.storage.local.set({ onboardingSyncTabId: tab.id });
      }
    })();
  } else if (details.reason === 'update') {
    // The card's text is in content/hint.ts and sidepanel/components/UpdateNoticeModal.tsx.
    chrome.storage.local.set({ pendingUpdateNotice: { version: chrome.runtime.getManifest().version, shown: false } });
  }
});

chrome.runtime.onStartup.addListener(() => {
  initializeStorage();
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.action !== 'string') return;

  if (message.action === 'SCROLL_COMPLETE') {
    // Open side panel synchronously before any awaits so the event context is preserved
    const windowId = _sender.tab?.windowId;
    const senderTabId = _sender.tab?.id;
    if (windowId !== undefined) {
      chrome.sidePanel.open({ windowId }).catch(() => {});
    }
    (async () => {
      const stoppedEarly = !!(message.data as Record<string, unknown>)?.stoppedEarly;

      const { onboardingSyncTabId, syncTabId, syncOverlayActive } = await chrome.storage.local.get([
        'onboardingSyncTabId', 'syncTabId', 'syncOverlayActive',
      ]);

      const isOnboardingTab = typeof onboardingSyncTabId === 'number' && onboardingSyncTabId === senderTabId;
      const isRegularSyncTab = typeof syncTabId === 'number' && syncTabId === senderTabId && !!syncOverlayActive;

      // Ignore stale SCROLL_COMPLETE from a previously cancelled sync tab
      if (!isOnboardingTab && !isRegularSyncTab) {
        sendResponse({ success: true });
        return;
      }

      // Prune bookmarks removed from X when the sync scrolled all the way to the end
      if (!stoppedEarly && syncSessionIds && syncSessionIds.size > 0) {
        const bResult = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
        const all: Bookmark[] = bResult[STORAGE_KEYS.BOOKMARKS] || [];
        const handle = syncSessionHandle;
        const updated: Bookmark[] = [];
        for (const b of all) {
          if (syncSessionIds!.has(b.id)) {
            updated.push(b);
          } else if (handle && b.syncedByHandles?.includes(handle)) {
            // Removed from this account — disassociate it
            const remaining = b.syncedByHandles!.filter(h => h !== handle);
            if (remaining.length > 0) updated.push({ ...b, syncedByHandles: remaining });
            // else: no accounts left → drop the bookmark
          } else {
            updated.push(b);
          }
        }
        if (updated.length !== all.length) {
          await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: updated });
        }
      }
      syncSessionIds = null;
      syncSessionHandle = null;
      await chrome.storage.local.remove('syncSessionCount');

      if (isOnboardingTab) {
        // Onboarding sync finished — show done state in hint.ts, wait for user to click "Open BookMarquee →"
        await chrome.storage.local.set({ onboardingComplete: true });
        await chrome.storage.local.remove(['onboardingSyncTabId', 'isOnboardingSync']);
        chrome.tabs.sendMessage(onboardingSyncTabId as number, { action: 'ONBOARDING_COMPLETE' }).catch(() => {});
      } else {
        // Regular sync with overlay finished
        await chrome.storage.local.remove(['syncOverlayActive', 'syncTabId', 'returnTabId']);
        // Notify the panel so it clears isSyncing
        chrome.runtime.sendMessage({ action: 'SCROLL_COMPLETE', data: { stoppedEarly } }).catch(() => {});
        if (senderTabId !== undefined) {
          // Show done state in hint.ts overlay, then close the sync tab.
          // Closing the tab makes Chrome automatically focus the previous tab,
          // which has the side panel bound to it — no returnTabId needed.
          chrome.tabs.sendMessage(senderTabId, { action: 'REGULAR_SYNC_COMPLETE' }).catch(() => {});
          setTimeout(() => chrome.tabs.remove(senderTabId).catch(() => {}), 1800);
        }
      }
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.action === 'NOT_LOGGED_IN') {
    syncSessionIds = null;
    syncSessionHandle = null;
    (async () => {
      await chrome.storage.local.remove(['onboardingSyncTabId', 'isOnboardingSync', 'pendingAutoScroll', 'onboardingComplete', 'syncOverlayActive']);
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.action === 'CANCEL_ONBOARDING_SYNC') {
    syncSessionIds = null;
    syncSessionHandle = null;
    const tabId = _sender.tab?.id;
    (async () => {
      if (tabId !== undefined) {
        chrome.tabs.sendMessage(tabId, { action: 'STOP_SCROLL' }).catch(() => {});
      }
      await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: [] });
      await chrome.storage.local.remove(['onboardingSyncTabId', 'isOnboardingSync', 'pendingAutoScroll', 'onboardingComplete']);
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.action === 'CANCEL_SYNC') {
    syncSessionIds = null;
    syncSessionHandle = null;
    // Open panel synchronously (no-op if already open)
    const windowId = _sender.tab?.windowId;
    const tabId = _sender.tab?.id;
    if (windowId !== undefined) {
      chrome.sidePanel.open({ windowId }).catch(() => {});
    }
    if (tabId !== undefined) {
      chrome.tabs.sendMessage(tabId, { action: 'STOP_SCROLL' }).catch(() => {});
    }
    (async () => {
      const { onboardingSyncTabId } = await chrome.storage.local.get('onboardingSyncTabId');
      await chrome.storage.local.remove(['onboardingSyncTabId', 'isOnboardingSync', 'syncOverlayActive', 'syncTabId', 'syncSessionCount']);
      if (typeof onboardingSyncTabId === 'number') {
        await chrome.storage.local.set({ onboardingComplete: true });
      }
      // Notify the panel to clear isSyncing
      chrome.runtime.sendMessage({ action: 'SYNC_ABORTED' }).catch(() => {});
      if (tabId !== undefined) {
        setTimeout(() => chrome.tabs.update(tabId, { url: 'https://x.com/home' }).catch(() => {}), 500);
      }
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.action === 'OPEN_SIDE_PANEL') {
    const windowId = _sender.tab?.windowId;
    const tabId = _sender.tab?.id;
    if (windowId !== undefined) {
      chrome.sidePanel.open({ windowId }).catch(() => {});
    }
    // Close the x.com onboarding tab after a short delay
    if (tabId !== undefined) {
      setTimeout(() => chrome.tabs.remove(tabId).catch(() => {}), 800);
    }
    sendResponse({ success: true });
    return true;
  }

  handleMessage(message).then(sendResponse);
  return true;
});

async function handleMessage(message: { action: string; data?: Record<string, unknown> }) {
  const { action, data = {} } = message;

  switch (action) {
    case 'BOOKMARKS_CAPTURED': return saveBookmarks(data.bookmarks as Array<Bookmark | UnavailableTweetMarker>, data.syncedByHandle as string | undefined);
    case 'GET_BOOKMARKS':      return getBookmarks(data);
    case 'ADD_BOOKMARK':       return addBookmark(data.bookmark as Bookmark);
    case 'UPDATE_BOOKMARK':    return updateBookmark(data.id as string, data.updates as Partial<Bookmark>);
    case 'DELETE_BOOKMARK':    return deleteBookmark(data.id as string);
    case 'GET_CATEGORIES':     return getCategories();
    case 'ADD_CATEGORY':       return addCategory(data.category as Omit<Category, 'id' | 'createdAt'>);
    case 'UPDATE_CATEGORY':    return updateCategory(data.id as string, data.updates as Partial<Category>);
    case 'DELETE_CATEGORY':    return deleteCategory(data.id as string);
    case 'GET_TAGS':           return getTags();
    case 'ADD_TAG':            return addTag(data.tag as Omit<Tag, 'id' | 'createdAt'>);
    case 'UPDATE_TAG':         return updateTag(data.id as string, data.updates as Partial<Tag>);
    case 'DELETE_TAG':         return deleteTag(data.id as string);
    case 'GET_SAVED_SEARCHES': return getSavedSearches();
    case 'ADD_SAVED_SEARCH':   return addSavedSearch(data.name as string, data.filters as SavedSearchFilters);
    case 'UPDATE_SAVED_SEARCH': return updateSavedSearch(data.id as string, data.updates as Partial<Pick<SavedSearch, 'name' | 'filters'>>);
    case 'DELETE_SAVED_SEARCH': return deleteSavedSearch(data.id as string);
    case 'ASSIGN_CATEGORY':    return assignCategory(data.bookmarkId as string, data.categoryId as string | null);
    case 'ADD_TAG_TO_BOOKMARK':    return addTagToBookmark(data.bookmarkId as string, data.tagId as string);
    case 'REMOVE_TAG_FROM_BOOKMARK': return removeTagFromBookmark(data.bookmarkId as string, data.tagId as string);
    case 'REMOVE_ACCOUNT':     return removeAccount(data.handle as string);
    case 'EXPORT_BOOKMARKS':   return exportBookmarks(data.format as 'json' | 'csv');
    case 'IMPORT_BOOKMARKS':   return importBookmarks(data.bookmarks as Record<string, unknown>[]);
    case 'SEARCH_BOOKMARKS':   return searchBookmarks(data.query as string);
    case 'GET_STATS':          return getStats();
    case 'RECATEGORIZE_BOOKMARKS': return recategorizeBookmarks();
    case 'SCROLL_PROGRESS':    return { success: true };
    default:                   return { success: false, error: 'Unknown action' };
  }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

async function removeAccount(handle: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const all: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const updated: Bookmark[] = [];
    for (const b of all) {
      if (!b.syncedByHandles?.includes(handle)) {
        updated.push(b);
      } else {
        const remaining = b.syncedByHandles.filter(h => h !== handle);
        if (remaining.length > 0) updated.push({ ...b, syncedByHandles: remaining });
        // else: only owned by this account → drop it
      }
    }
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: updated });
    return { success: true, removed: all.length - updated.length };
  } catch (e) {
    return { success: false, error: String(e) };
  }
}

async function importBookmarks(imported: Record<string, unknown>[]) {
  try {
    const result = await chrome.storage.local.get([STORAGE_KEYS.BOOKMARKS, STORAGE_KEYS.CATEGORIES, STORAGE_KEYS.TAGS]);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const categories: Category[] = result[STORAGE_KEYS.CATEGORIES] || [];
    const tags: Tag[] = result[STORAGE_KEYS.TAGS] || [];

    const existingIds = new Set(bookmarks.map(b => b.id));
    const tagColors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#0ea5e9', '#14b8a6'];
    let added = 0;
    let skipped = 0;

    for (const item of imported) {
      const id = item.id as string;
      if (!id) continue;
      if (existingIds.has(id)) { skipped++; continue; }

      const bookmark: Bookmark = {
        id,
        text: (item.text as string) || '',
        authorName: (item.authorName as string) || '',
        authorHandle: (item.authorHandle as string) || '',
        authorAvatar: item.authorAvatar as string | undefined,
        tweetUrl: (item.tweetUrl as string) || '',
        dateBookmarked: (item.dateBookmarked as string) || new Date().toISOString(),
        createdAt: (item.createdAt as string) || new Date().toISOString(),
        media: (item.media as Bookmark['media']) || [],
        mediaType: (item.mediaType as Bookmark['mediaType']) || 'post',
        hashtags: (item.hashtags as string[]) || [],
        mentions: (item.mentions as string[]) || [],
        syncedByHandles: Array.isArray(item.syncedByHandles) ? item.syncedByHandles as string[] : undefined,
      };

      // Re-link category by name
      const categoryName = item.categoryName as string | undefined;
      if (categoryName) {
        let cat = categories.find(c => c.name.toLowerCase() === categoryName.toLowerCase());
        if (!cat) {
          cat = { id: generateId(), name: categoryName, color: '#6366f1', keywords: [], createdAt: new Date().toISOString() };
          categories.push(cat);
        }
        bookmark.categoryId = cat.id;
      }

      // Re-link tags by name
      const tagNames = item.tagNames as string[] | undefined;
      if (tagNames && tagNames.length > 0) {
        bookmark.tagIds = [];
        for (const tagName of tagNames) {
          let tag = tags.find(t => t.name.toLowerCase() === tagName.toLowerCase());
          if (!tag) {
            tag = { id: generateId(), name: tagName, color: tagColors[tags.length % tagColors.length], createdAt: new Date().toISOString() };
            tags.push(tag);
          }
          bookmark.tagIds.push(tag.id);
        }
      }

      bookmarks.push(bookmark);
      existingIds.add(id);
      added++;
    }

    await chrome.storage.local.set({
      [STORAGE_KEYS.BOOKMARKS]: bookmarks,
      [STORAGE_KEYS.CATEGORIES]: categories,
      [STORAGE_KEYS.TAGS]: tags,
    });

    return { success: true, added, skipped };
  } catch (error) {
    return { success: false, error: (error as Error).message, added: 0, skipped: 0 };
  }
}

function autoCategorize(bookmark: Bookmark, categories: Category[]): string | null {
  const text = (bookmark.text || '').toLowerCase();
  const hashtags = (bookmark.hashtags || []).map(h => h.toLowerCase());
  for (const cat of categories) {
    for (const kw of cat.keywords ?? []) {
      if (text.includes(kw) || hashtags.includes(kw)) return cat.id;
    }
  }
  return null;
}

async function saveBookmarks(bookmarks: Array<Bookmark | UnavailableTweetMarker>, syncedByHandle?: string) {
  try {
    if (!syncSessionIds) syncSessionIds = new Set();
    if (syncedByHandle) syncSessionHandle = syncedByHandle;
    for (const b of bookmarks) syncSessionIds.add(b.id);
    await chrome.storage.local.set({ syncSessionCount: syncSessionIds.size });

    // Warn before hitting the quota wall (skip check if unlimitedStorage is active)
    const hasUnlimited = await new Promise<boolean>(resolve =>
      chrome.permissions.contains({ permissions: ['unlimitedStorage'] }, resolve)
    );
    if (!hasUnlimited) {
      const used = await chrome.storage.local.getBytesInUse();
      if (used > chrome.storage.local.QUOTA_BYTES * 0.9) {
        chrome.runtime.sendMessage({ action: 'STORAGE_FULL' }).catch(() => {});
        const { syncTabId } = await chrome.storage.local.get('syncTabId');
        await chrome.storage.local.remove(['syncOverlayActive', 'syncTabId', 'pendingAutoScroll', 'syncSessionCount']);
        if (typeof syncTabId === 'number') {
          chrome.tabs.sendMessage(syncTabId, { action: 'STOP_SCROLL' }).catch(() => {});
        }
        syncSessionIds = null;
        syncSessionHandle = null;
        return { success: false, error: 'quota' };
      }
    }

    const result = await chrome.storage.local.get([STORAGE_KEYS.BOOKMARKS, STORAGE_KEYS.TAGS, STORAGE_KEYS.CATEGORIES]);
    const existingBookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const categories: Category[] = result[STORAGE_KEYS.CATEGORIES] || [];
    let tags: Tag[] = result[STORAGE_KEYS.TAGS] || [];

    const newBookmarks: Bookmark[] = [];
    const updatedExisting = [...existingBookmarks];

    for (const b of bookmarks) {
      const idx = updatedExisting.findIndex(eb => eb.id === b.id);

      if (isUnavailableMarker(b)) {
        // Only annotate a bookmark we already captured — never create a new one
        // from a marker, and never run it through tagging/auto-categorization.
        if (idx !== -1) updatedExisting[idx] = { ...updatedExisting[idx], status: 'unavailable' };
        continue;
      }

      if (idx === -1) {
        if (syncedByHandle) b.syncedByHandles = [syncedByHandle];
        newBookmarks.push(b);
      } else {
        let updated = updatedExisting[idx];
        if (!updated.authorName && b.authorName) {
          updated = { ...updated, authorName: b.authorName, authorHandle: b.authorHandle, authorAvatar: b.authorAvatar };
        }
        if (syncedByHandle && !updated.syncedByHandles?.includes(syncedByHandle)) {
          updated = { ...updated, syncedByHandles: [...(updated.syncedByHandles ?? []), syncedByHandle] };
        }
        updatedExisting[idx] = updated;
      }
    }

    const tagColors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#0ea5e9', '#14b8a6'];
    let tagsChanged = false;
    for (const bookmark of newBookmarks) {
      if (!bookmark.hashtags?.length) continue;
      if (!bookmark.tagIds) bookmark.tagIds = [];
      for (const hashtag of bookmark.hashtags) {
        const lower = hashtag.toLowerCase();
        let tag = tags.find(t => t.name.toLowerCase() === lower);
        if (!tag) {
          tag = { id: generateId(), name: hashtag, color: tagColors[tags.length % tagColors.length], createdAt: new Date().toISOString() };
          tags.push(tag);
          tagsChanged = true;
        }
        if (!bookmark.tagIds.includes(tag.id)) bookmark.tagIds.push(tag.id);
      }
    }

    if (tagsChanged) await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: tags });

    for (const bookmark of newBookmarks) {
      if (!bookmark.categoryId) {
        const catId = autoCategorize(bookmark, categories);
        if (catId) bookmark.categoryId = catId;
      }
    }

    const updatedBookmarks = [...updatedExisting, ...newBookmarks];
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: updatedBookmarks });
    return { success: true, added: newBookmarks.length };
  } catch (error) {
    const errMsg = (error as Error).message ?? '';
    if (errMsg.toLowerCase().includes('quota')) {
      syncSessionIds = null;
      syncSessionHandle = null;
      const { syncTabId } = await chrome.storage.local.get('syncTabId');
      await chrome.storage.local.remove(['syncOverlayActive', 'syncTabId', 'pendingAutoScroll', 'syncSessionCount']);
      if (typeof syncTabId === 'number') {
        chrome.tabs.sendMessage(syncTabId, { action: 'STOP_SCROLL' }).catch(() => {});
      }
      chrome.runtime.sendMessage({ action: 'STORAGE_FULL' }).catch(() => {});
    }
    return { success: false, error: errMsg };
  }
}

async function getBookmarks(filters: { categoryId?: string; tagId?: string } = {}) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    let bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    if (filters.categoryId) bookmarks = bookmarks.filter(b => b.categoryId === filters.categoryId);
    if (filters.tagId) bookmarks = bookmarks.filter(b => b.tagIds?.includes(filters.tagId!));
    bookmarks.sort((a, b) => new Date(b.dateBookmarked).getTime() - new Date(a.dateBookmarked).getTime());
    return { success: true, bookmarks };
  } catch (error) {
    return { success: false, error: (error as Error).message, bookmarks: [] };
  }
}

async function addBookmark(bookmark: Bookmark) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    if (bookmarks.some(b => b.id === bookmark.id)) return { success: false, error: 'Bookmark already exists' };
    bookmarks.push(bookmark);
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: bookmarks });
    return { success: true, bookmark };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function updateBookmark(id: string, updates: Partial<Bookmark>) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const index = bookmarks.findIndex(b => b.id === id);
    if (index === -1) return { success: false, error: 'Bookmark not found' };
    bookmarks[index] = { ...bookmarks[index], ...updates };
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: bookmarks });
    return { success: true, bookmark: bookmarks[index] };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function deleteBookmark(id: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: bookmarks.filter(b => b.id !== id) });
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function getCategories() {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.CATEGORIES);
    return { success: true, categories: result[STORAGE_KEYS.CATEGORIES] || [] };
  } catch (error) {
    return { success: false, error: (error as Error).message, categories: [] };
  }
}

async function addCategory(category: Omit<Category, 'id' | 'createdAt'>) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.CATEGORIES);
    const categories: Category[] = result[STORAGE_KEYS.CATEGORIES] || [];
    const newCategory: Category = {
      id: generateId(),
      name: category.name,
      color: category.color || '#6366f1',
      keywords: category.keywords || [],
      createdAt: new Date().toISOString(),
    };
    categories.push(newCategory);
    await chrome.storage.local.set({ [STORAGE_KEYS.CATEGORIES]: categories });
    return { success: true, category: newCategory };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function updateCategory(id: string, updates: Partial<Category>) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.CATEGORIES);
    const categories: Category[] = result[STORAGE_KEYS.CATEGORIES] || [];
    const index = categories.findIndex(c => c.id === id);
    if (index === -1) return { success: false, error: 'Category not found' };
    categories[index] = { ...categories[index], ...updates };
    await chrome.storage.local.set({ [STORAGE_KEYS.CATEGORIES]: categories });
    return { success: true, category: categories[index] };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function deleteCategory(id: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.CATEGORIES);
    const categories: Category[] = result[STORAGE_KEYS.CATEGORIES] || [];
    await chrome.storage.local.set({ [STORAGE_KEYS.CATEGORIES]: categories.filter(c => c.id !== id) });

    const bookmarksResult = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const bookmarks: Bookmark[] = bookmarksResult[STORAGE_KEYS.BOOKMARKS] || [];
    const updated = bookmarks.map(b => b.categoryId === id ? { ...b, categoryId: null } : b);
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: updated });
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function getTags() {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.TAGS);
    return { success: true, tags: result[STORAGE_KEYS.TAGS] || [] };
  } catch (error) {
    return { success: false, error: (error as Error).message, tags: [] };
  }
}

async function addTag(tag: Omit<Tag, 'id' | 'createdAt'>) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.TAGS);
    const tags: Tag[] = result[STORAGE_KEYS.TAGS] || [];
    const newTag: Tag = { id: generateId(), name: tag.name, color: tag.color || '#10b981', createdAt: new Date().toISOString() };
    tags.push(newTag);
    await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: tags });
    return { success: true, tag: newTag };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function updateTag(id: string, updates: Partial<Tag>) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.TAGS);
    const tags: Tag[] = result[STORAGE_KEYS.TAGS] || [];
    const index = tags.findIndex(t => t.id === id);
    if (index === -1) return { success: false, error: 'Tag not found' };
    tags[index] = { ...tags[index], ...updates };
    await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: tags });
    return { success: true, tag: tags[index] };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function deleteTag(id: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.TAGS);
    const tags: Tag[] = result[STORAGE_KEYS.TAGS] || [];
    await chrome.storage.local.set({ [STORAGE_KEYS.TAGS]: tags.filter(t => t.id !== id) });

    const bookmarksResult = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const bookmarks: Bookmark[] = bookmarksResult[STORAGE_KEYS.BOOKMARKS] || [];
    const updated = bookmarks.map(b => ({
      ...b,
      tagIds: b.tagIds ? b.tagIds.filter(tid => tid !== id) : [],
    }));
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: updated });
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function getSavedSearches() {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SAVED_SEARCHES);
    return { success: true, savedSearches: result[STORAGE_KEYS.SAVED_SEARCHES] || [] };
  } catch (error) {
    return { success: false, error: (error as Error).message, savedSearches: [] };
  }
}

async function addSavedSearch(name: string, filters: SavedSearchFilters) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SAVED_SEARCHES);
    const savedSearches: SavedSearch[] = result[STORAGE_KEYS.SAVED_SEARCHES] || [];
    const newSavedSearch: SavedSearch = {
      id: generateId(),
      name,
      createdAt: new Date().toISOString(),
      filters,
    };
    savedSearches.push(newSavedSearch);
    await chrome.storage.local.set({ [STORAGE_KEYS.SAVED_SEARCHES]: savedSearches });
    return { success: true, savedSearch: newSavedSearch };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function updateSavedSearch(id: string, updates: Partial<Pick<SavedSearch, 'name' | 'filters'>>) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SAVED_SEARCHES);
    const savedSearches: SavedSearch[] = result[STORAGE_KEYS.SAVED_SEARCHES] || [];
    const index = savedSearches.findIndex(s => s.id === id);
    if (index === -1) return { success: false, error: 'Saved search not found' };
    savedSearches[index] = { ...savedSearches[index], ...updates };
    await chrome.storage.local.set({ [STORAGE_KEYS.SAVED_SEARCHES]: savedSearches });
    return { success: true, savedSearch: savedSearches[index] };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function deleteSavedSearch(id: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SAVED_SEARCHES);
    const savedSearches: SavedSearch[] = result[STORAGE_KEYS.SAVED_SEARCHES] || [];
    await chrome.storage.local.set({ [STORAGE_KEYS.SAVED_SEARCHES]: savedSearches.filter(s => s.id !== id) });
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function assignCategory(bookmarkId: string, categoryId: string | null) {
  return updateBookmark(bookmarkId, { categoryId });
}

async function addTagToBookmark(bookmarkId: string, tagId: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const index = bookmarks.findIndex(b => b.id === bookmarkId);
    if (index === -1) return { success: false, error: 'Bookmark not found' };
    if (!bookmarks[index].tagIds) bookmarks[index].tagIds = [];
    if (!bookmarks[index].tagIds!.includes(tagId)) bookmarks[index].tagIds!.push(tagId);
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: bookmarks });
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function removeTagFromBookmark(bookmarkId: string, tagId: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const index = bookmarks.findIndex(b => b.id === bookmarkId);
    if (index === -1) return { success: false, error: 'Bookmark not found' };
    bookmarks[index].tagIds = (bookmarks[index].tagIds ?? []).filter(id => id !== tagId);
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: bookmarks });
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function recategorizeBookmarks() {
  try {
    const result = await chrome.storage.local.get([STORAGE_KEYS.BOOKMARKS, STORAGE_KEYS.CATEGORIES]);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const categories: Category[] = result[STORAGE_KEYS.CATEGORIES] || [];
    let changed = 0;
    const updated = bookmarks.map(b => {
      const catId = autoCategorize(b, categories);
      if (catId && b.categoryId !== catId) { changed++; return { ...b, categoryId: catId }; }
      return b;
    });
    if (changed > 0) await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: updated });
    return { success: true, changed };
  } catch (error) {
    return { success: false, error: (error as Error).message, changed: 0 };
  }
}

async function exportBookmarks(format: 'json' | 'csv') {
  try {
    const [bookmarksResult, categoriesResult, tagsResult] = await Promise.all([
      chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS),
      chrome.storage.local.get(STORAGE_KEYS.CATEGORIES),
      chrome.storage.local.get(STORAGE_KEYS.TAGS),
    ]);
    const bookmarks: Bookmark[] = bookmarksResult[STORAGE_KEYS.BOOKMARKS] || [];
    const categories: Category[] = categoriesResult[STORAGE_KEYS.CATEGORIES] || [];
    const tags: Tag[] = tagsResult[STORAGE_KEYS.TAGS] || [];

    const enriched = bookmarks.map(b => ({
      ...b,
      categoryName: b.categoryId ? (categories.find(c => c.id === b.categoryId)?.name ?? '') : '',
      tagNames: (b.tagIds ?? []).map(tid => tags.find(t => t.id === tid)?.name ?? '').filter(Boolean),
    }));

    if (format === 'json') {
      return { success: true, data: JSON.stringify(enriched, null, 2), filename: `bookmarks-${Date.now()}.json` };
    }

    const headers = ['ID','Text','Author Name','Author Handle','Tweet URL','Date Bookmarked','Created At','Category','Tags','Has Media','Synced By Account'];
    const rows = enriched.map(b => [
      b.id,
      `"${(b.text || '').replace(/"/g, '""')}"`,
      `"${(b.authorName || '').replace(/"/g, '""')}"`,
      `"${(b.authorHandle || '').replace(/"/g, '""')}"`,
      b.tweetUrl || '',
      b.dateBookmarked || '',
      b.createdAt || '',
      `"${b.categoryName}"`,
      `"${b.tagNames.join(', ')}"`,
      b.media && b.media.length > 0 ? 'Yes' : 'No',
      b.syncedByHandles?.length ? b.syncedByHandles.map(h => `@${h}`).join('; ') : '',
    ].join(','));

    return { success: true, data: [headers.join(','), ...rows].join('\n'), filename: `bookmarks-${Date.now()}.csv` };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function searchBookmarks(query: string) {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.BOOKMARKS);
    let bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    if (query?.trim()) {
      const q = query.toLowerCase().trim();
      bookmarks = bookmarks.filter(b =>
        b.text?.toLowerCase().includes(q) ||
        b.authorName?.toLowerCase().includes(q) ||
        b.authorHandle?.toLowerCase().includes(q) ||
        b.hashtags?.some(h => h.toLowerCase().includes(q)) ||
        b.mentions?.some(m => m.toLowerCase().includes(q))
      );
    }
    bookmarks.sort((a, b) => new Date(b.dateBookmarked).getTime() - new Date(a.dateBookmarked).getTime());
    return { success: true, bookmarks };
  } catch (error) {
    return { success: false, error: (error as Error).message, bookmarks: [] };
  }
}

async function getStats() {
  try {
    const result = await chrome.storage.local.get([STORAGE_KEYS.BOOKMARKS, STORAGE_KEYS.CATEGORIES, STORAGE_KEYS.TAGS]);
    const bookmarks: Bookmark[] = result[STORAGE_KEYS.BOOKMARKS] || [];
    const categories: Category[] = result[STORAGE_KEYS.CATEGORIES] || [];
    const tags: Tag[] = result[STORAGE_KEYS.TAGS] || [];
    return {
      success: true,
      stats: {
        totalBookmarks: bookmarks.length,
        totalCategories: categories.length,
        totalTags: tags.length,
        withCategory: bookmarks.filter(b => b.categoryId).length,
        withTags: bookmarks.filter(b => b.tagIds && b.tagIds.length > 0).length,
      },
    };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

async function handleSyncTabGone(tabId: number) {
  const { onboardingSyncTabId, syncTabId, syncOverlayActive } = await chrome.storage.local.get([
    'onboardingSyncTabId', 'syncTabId', 'syncOverlayActive',
  ]);

  if (typeof onboardingSyncTabId === 'number' && onboardingSyncTabId === tabId) {
    syncSessionIds = null;
    await chrome.storage.local.set({ [STORAGE_KEYS.BOOKMARKS]: [] });
    await chrome.storage.local.remove([
      'onboardingSyncTabId', 'isOnboardingSync', 'pendingAutoScroll',
      'onboardingComplete', 'syncSessionCount',
    ]);
    return;
  }

  if (typeof syncTabId === 'number' && syncTabId === tabId && syncOverlayActive) {
    syncSessionIds = null;
    await chrome.storage.local.remove(['syncOverlayActive', 'syncTabId', 'pendingAutoScroll', 'syncSessionCount']);
    chrome.runtime.sendMessage({ action: 'SYNC_ABORTED' }).catch(() => {});
  }
}

chrome.tabs.onRemoved.addListener((tabId) => {
  handleSyncTabGone(tabId);
});

initializeStorage();
