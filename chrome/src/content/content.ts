(function () {
  'use strict';

  let autoScrollActive = false;
  let stopEarly = false;

  function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function isBookmarksPath(pathname: string): boolean {
    return pathname.startsWith('/i/bookmarks') || pathname.startsWith('/i/history');
  }

  function clickBookmarksLink(): boolean {
    const link = document.querySelector<HTMLAnchorElement>('a[href="/i/bookmarks"], a[href="/i/history"]');
    if (link) { link.click(); return true; }
    return false;
  }

  async function waitForBookmarksPage(maxMs = 6000): Promise<boolean> {
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      if (isBookmarksPath(window.location.pathname)) return true;
      await sleep(300);
    }
    return false;
  }

  async function waitForContent(maxMs = 8000): Promise<boolean> {
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      if (document.querySelector('[data-testid="tweet"]')) return true;
      await sleep(300);
    }
    return false;
  }

  async function performScroll(): Promise<void> {
    let unchangedRuns = 0;
    let lastHeight = document.documentElement.scrollHeight;
    stopEarly = false;

    while (unchangedRuns < 4 && !stopEarly) {
      if (!isBookmarksPath(window.location.pathname)) { stopEarly = true; break; }
      window.scrollTo(0, document.documentElement.scrollHeight);
      await sleep(1800);
      const newHeight = document.documentElement.scrollHeight;
      if (newHeight === lastHeight) { unchangedRuns++; }
      else { unchangedRuns = 0; lastHeight = newHeight; }
      chrome.runtime.sendMessage({ action: 'SCROLL_PROGRESS', data: {} }).catch(() => {});
    }

    chrome.runtime.sendMessage({ action: 'SCROLL_COMPLETE', data: { stoppedEarly: stopEarly } }).catch(() => {});

    if (isBookmarksPath(window.location.pathname)) {
      const { isOnboardingSync, syncOverlayActive } = await chrome.storage.local.get(['isOnboardingSync', 'syncOverlayActive']);
      if (!isOnboardingSync && !syncOverlayActive) {
        const homeUrl = window.location.hostname.includes('x.com') ? 'https://x.com/' : 'https://twitter.com/home';
        window.location.href = homeUrl;
      }
      // Stay on page when overlay is active so hint.ts can show the done state
    }
  }

  async function startAutoScroll(): Promise<void> {
    if (autoScrollActive) return;

    if (!isBookmarksPath(window.location.pathname)) {
      const clicked = clickBookmarksLink();
      if (!clicked) {
        await chrome.storage.local.set({ pendingAutoScroll: true });
        window.location.href = 'https://x.com/i/history';
        return;
      }
      const arrived = await waitForBookmarksPage();
      if (!arrived) {
        chrome.runtime.sendMessage({ action: 'SCROLL_COMPLETE', data: {} }).catch(() => {});
        return;
      }
    }

    await waitForContent();
    await sleep(500);
    autoScrollActive = true;
    await performScroll();
    autoScrollActive = false;
  }

  // Resume after hard navigation
  (async () => {
    if (isBookmarksPath(window.location.pathname)) {
      const result = await chrome.storage.local.get('pendingAutoScroll');
      if (result.pendingAutoScroll) {
        await chrome.storage.local.remove('pendingAutoScroll');
        await waitForContent();
        await sleep(500);
        autoScrollActive = true;
        await performScroll();
        autoScrollActive = false;
      }
    }
  })();

  // Bridge: main-world postMessage → background
  // Signal injected.ts that we're ready — it will flush any bookmarks buffered before document_idle
  window.postMessage({ source: 'bookmarquee-content', action: 'READY' }, '*');

  window.addEventListener('message', async (event: MessageEvent) => {
    if (event.source !== window) return;
    if (!event.data || event.data.source !== 'bookmarquee-injected') return;

    const { action, bookmarks, syncedByHandle } = event.data as { action: string; bookmarks?: unknown[]; syncedByHandle?: string };
    if (action === 'BOOKMARKS_CAPTURED' && bookmarks && bookmarks.length > 0) {
      try {
        await chrome.runtime.sendMessage({ action: 'BOOKMARKS_CAPTURED', data: { bookmarks, syncedByHandle } });
      } catch (_) {}
    }
  });

  chrome.runtime.onMessage.addListener((message: { action: string }, _sender, sendResponse) => {
    if (message.action === 'START_AUTO_SCROLL') {
      startAutoScroll();
      sendResponse({ success: true });
    }
    if (message.action === 'STOP_SCROLL') {
      stopEarly = true;
      sendResponse({ success: true });
    }
    if (message.action === 'GET_PAGE_INFO') {
      sendResponse({
        url: window.location.href,
        isX: window.location.hostname.includes('x.com') || window.location.hostname.includes('twitter.com'),
      });
    }
    return true;
  });
})();
