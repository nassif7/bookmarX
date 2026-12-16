(async () => {
  function isLoginUrl(url: string): boolean {
    return /x\.com\/(i\/flow\/)?login/.test(url) || window.location.hostname === 'accounts.twitter.com';
  }

  function isBookmarksPath(pathname: string): boolean {
    return pathname.startsWith('/i/bookmarks') || pathname.startsWith('/i/history');
  }

  const { isOnboardingSync, syncOverlayActive, pendingUpdateNotice } = await chrome.storage.local.get([
    'isOnboardingSync', 'syncOverlayActive', 'pendingUpdateNotice',
  ]);
  const hasPendingSync = !!(isOnboardingSync || syncOverlayActive);

  // ── "What's new" card ─────────────────────────────────
  function showUpdateNotice(version: string) {
    const style = document.createElement('style');
    style.textContent = `@keyframes bx-fadein { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }`;
    document.head?.appendChild(style);

    const card = document.createElement('div');
    Object.assign(card.style, {
      position: 'fixed', top: '50%', left: '50%',
      transform: 'translate(-50%, -50%)',
      width: '360px',
      background: '#000000',
      border: '1px solid #2f3336',
      borderRadius: '24px',
      padding: '28px 24px',
      zIndex: '2147483647',
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      boxShadow: '0 24px 64px rgba(0,0,0,0.8)',
      display: 'flex', flexDirection: 'column', gap: '16px',
      animation: 'bx-fadein 0.3s ease',
      cursor: 'default',
    });

    const logo = document.createElement('div');
    Object.assign(logo.style, { display: 'flex', alignItems: 'center', gap: '8px' });
    logo.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="#1d9bf0">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
      </svg>
      <span style="font-weight:700;font-size:16px;color:#e7e9ea;letter-spacing:-0.3px">BookMarquee</span>
    `;

    const title = document.createElement('p');
    title.textContent = `What's new in ${version}`;
    Object.assign(title.style, { margin: '0', fontSize: '16px', fontWeight: '700', color: '#e7e9ea' });

    const section = (label: string, items: string[]) => {
      const wrap = document.createElement('div');
      Object.assign(wrap.style, { display: 'flex', flexDirection: 'column', gap: '8px' });
      const lbl = document.createElement('p');
      lbl.textContent = label;
      Object.assign(lbl.style, {
        margin: '0', fontSize: '11px', fontWeight: '700', color: '#71767b',
        textTransform: 'uppercase', letterSpacing: '0.05em',
      });
      wrap.appendChild(lbl);
      for (const item of items) {
        const p = document.createElement('p');
        p.textContent = item;
        Object.assign(p.style, { margin: '0', fontSize: '13px', color: '#e7e9ea', lineHeight: '1.5' });
        wrap.appendChild(p);
      }
      return wrap;
    };

    const fixedSection = section('Fixed', [
      "Sync was broken after X renamed Bookmarks to History. It's working again.",
    ]);
    const privacySection = section('Privacy', [
      'No more usage statistics. BookMarquee now sends nothing anywhere.',
    ]);
    const newSection = section('New', [
      'Search now handles typos and partial matches.',
      'Saved searches: save a search or filter combo and reapply it in one click.',
    ]);

    const divider = document.createElement('div');
    Object.assign(divider.style, { width: '100%', borderTop: '1px solid #2f3336' });

    const gotItBtn = document.createElement('button');
    gotItBtn.textContent = 'Got it';
    Object.assign(gotItBtn.style, {
      width: '100%',
      background: '#e7e9ea', border: 'none',
      borderRadius: '50px', padding: '10px 24px',
      fontSize: '14px', fontWeight: '700', color: '#0f1419',
      cursor: 'pointer', transition: 'opacity 0.15s',
    });
    gotItBtn.addEventListener('mouseover', () => { gotItBtn.style.opacity = '0.85'; });
    gotItBtn.addEventListener('mouseout',  () => { gotItBtn.style.opacity = '1'; });
    gotItBtn.addEventListener('click', () => {
      card.remove();
      chrome.storage.local.remove('pendingUpdateNotice').catch(() => {});
    });

    card.append(logo, title, fixedSection, privacySection, newSection, divider, gotItBtn);
    document.body?.appendChild(card);
  }

  // ── Not-logged-in card ────────────────────────────────
  function showNotLoggedIn(wasOnboarding: boolean) {
    const style = document.createElement('style');
    style.textContent = `@keyframes bx-fadein { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }`;
    document.head?.appendChild(style);

    const card = document.createElement('div');
    Object.assign(card.style, {
      position: 'fixed', top: '50%', left: '50%',
      transform: 'translate(-50%, -50%)',
      width: '340px',
      background: '#000000',
      border: '1px solid #2f3336',
      borderRadius: '24px',
      padding: '32px 28px',
      zIndex: '2147483647',
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      boxShadow: '0 24px 64px rgba(0,0,0,0.8)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      gap: '16px',
      animation: 'bx-fadein 0.3s ease',
      cursor: 'default',
    });

    const logo = document.createElement('div');
    Object.assign(logo.style, { display: 'flex', alignItems: 'center', gap: '8px' });
    logo.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="#1d9bf0">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
      </svg>
      <span style="font-weight:700;font-size:16px;color:#e7e9ea;letter-spacing:-0.3px">BookMarquee</span>
    `;

    const iconEl = document.createElement('div');
    Object.assign(iconEl.style, {
      width: '56px', height: '56px',
      background: 'rgba(245,158,11,0.12)',
      border: '2px solid #f59e0b',
      borderRadius: '50%',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '24px', color: '#f59e0b',
    });
    iconEl.textContent = '⚠';

    const textWrap = document.createElement('div');
    Object.assign(textWrap.style, { textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '8px' });
    const titleEl = document.createElement('p');
    titleEl.textContent = "You're not logged in to X";
    Object.assign(titleEl.style, { margin: '0', fontSize: '16px', fontWeight: '700', color: '#e7e9ea' });
    const subEl = document.createElement('p');
    subEl.textContent = 'Log in first, then come back to sync your bookmarks.';
    Object.assign(subEl.style, { margin: '0', fontSize: '13px', color: '#71767b', lineHeight: '1.5' });
    textWrap.append(titleEl, subEl);

    const divider = document.createElement('div');
    Object.assign(divider.style, { width: '100%', borderTop: '1px solid #2f3336' });

    const notifyBg = () => {
      chrome.runtime.sendMessage({ action: 'NOT_LOGGED_IN', data: { wasOnboarding } }).catch(() => {});
    };

    const loginBtn = document.createElement('button');
    loginBtn.textContent = 'Log in to X →';
    Object.assign(loginBtn.style, {
      width: '100%',
      background: '#e7e9ea', border: 'none',
      borderRadius: '50px', padding: '10px 24px',
      fontSize: '14px', fontWeight: '700', color: '#0f1419',
      cursor: 'pointer', transition: 'opacity 0.15s',
    });
    loginBtn.addEventListener('mouseover', () => { loginBtn.style.opacity = '0.85'; });
    loginBtn.addEventListener('mouseout',  () => { loginBtn.style.opacity = '1'; });
    loginBtn.addEventListener('click', () => {
      card.remove();
      notifyBg();
      window.location.href = 'https://x.com/login';
    });

    const dismissBtn = document.createElement('button');
    dismissBtn.textContent = 'Dismiss';
    Object.assign(dismissBtn.style, {
      background: 'none', border: '1px solid #2f3336',
      borderRadius: '50px', padding: '8px 20px',
      fontSize: '13px', fontWeight: '600', color: '#71767b',
      cursor: 'pointer', transition: 'color 0.15s, border-color 0.15s',
    });
    dismissBtn.addEventListener('mouseover', () => { dismissBtn.style.color = '#e7e9ea'; dismissBtn.style.borderColor = '#555'; });
    dismissBtn.addEventListener('mouseout',  () => { dismissBtn.style.color = '#71767b'; dismissBtn.style.borderColor = '#2f3336'; });
    dismissBtn.addEventListener('click', () => {
      card.remove();
      notifyBg();
    });

    card.append(logo, iconEl, textWrap, divider, loginBtn, dismissBtn);
    document.body?.appendChild(card);
  }

  // ── Login page redirect ───────────────────────────────
  if (isLoginUrl(window.location.href)) {
    if (hasPendingSync) showNotLoggedIn(!!isOnboardingSync);
    return;
  }

  // ── "What's new" notice — shown on any X page, independent of sync state ──
  const updateNotice = pendingUpdateNotice as { version: string; shown: boolean } | undefined;
  if (updateNotice && !updateNotice.shown) {
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    }
    showUpdateNotice(updateNotice.version);
  }

  if (!isBookmarksPath(window.location.pathname)) return;
  if (!hasPendingSync) return;

  const isOnboarding = !!isOnboardingSync;

  if (document.readyState === 'loading') {
    await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }

  // ── Keyframes ────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    @keyframes bx-spin-cw  { to { transform: rotate(360deg); } }
    @keyframes bx-spin-ccw { to { transform: rotate(-360deg); } }
    @keyframes bx-fadein   { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
  `;
  document.head.appendChild(style);

  // ── Backdrop ─────────────────────────────────────────
  const backdrop = document.createElement('div');
  Object.assign(backdrop.style, {
    position: 'fixed', inset: '0',
    background: 'rgba(0,0,0,0.55)',
    backdropFilter: 'blur(8px)',
    zIndex: '2147483646',
    cursor: 'not-allowed',
  });
  for (const ev of ['click','mousedown','mouseup','pointerdown','pointerup','touchstart','touchend','contextmenu']) {
    backdrop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); });
  }
  const preventScroll = (e: Event) => e.preventDefault();
  document.addEventListener('wheel',     preventScroll, { passive: false, capture: true });
  document.addEventListener('touchmove', preventScroll, { passive: false, capture: true });

  // ── Card ─────────────────────────────────────────────
  const card = document.createElement('div');
  Object.assign(card.style, {
    position: 'fixed', top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '380px',
    background: '#000000',
    border: '1px solid #2f3336',
    borderRadius: '24px',
    padding: '32px 28px',
    zIndex: '2147483647',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    boxShadow: '0 24px 64px rgba(0,0,0,0.8)',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    gap: '20px',
    animation: 'bx-fadein 0.3s ease',
    cursor: 'default',
  });

  // Logo
  const logo = document.createElement('div');
  Object.assign(logo.style, { display: 'flex', alignItems: 'center', gap: '8px' });
  logo.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#1d9bf0">
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
    </svg>
    <span style="font-weight:700;font-size:16px;color:#e7e9ea;letter-spacing:-0.3px">BookMarquee</span>
  `;

  // Spinner
  const spinnerWrap = document.createElement('div');
  Object.assign(spinnerWrap.style, { position: 'relative', width: '56px', height: '56px' });

  const ring1 = document.createElement('div');
  Object.assign(ring1.style, {
    position: 'absolute', inset: '0',
    border: '3px solid #2f3336', borderTopColor: '#1d9bf0',
    borderRadius: '50%', animation: 'bx-spin-cw 0.75s linear infinite',
  });
  const ring2 = document.createElement('div');
  Object.assign(ring2.style, {
    position: 'absolute', inset: '8px',
    border: '2px solid transparent', borderTopColor: 'rgba(29,155,240,0.4)',
    borderRadius: '50%', animation: 'bx-spin-ccw 1.2s linear infinite',
  });
  spinnerWrap.append(ring1, ring2);

  // Status text
  const statusWrap = document.createElement('div');
  Object.assign(statusWrap.style, { textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '6px' });

  const titleEl = document.createElement('p');
  titleEl.textContent = 'Syncing your bookmarks';
  Object.assign(titleEl.style, { margin: '0', fontSize: '16px', fontWeight: '700', color: '#e7e9ea' });

  const countEl = document.createElement('p');
  countEl.textContent = 'Scanning…';
  Object.assign(countEl.style, { margin: '0', fontSize: '14px', fontWeight: '600', color: '#1d9bf0', minHeight: '20px' });

  const hintEl = document.createElement('p');
  hintEl.textContent = 'This may take a while depending on the number of your bookmarks';
  Object.assign(hintEl.style, { margin: '0', fontSize: '12px', fontWeight: '500', color: '#71767b', lineHeight: '1.5' });

  statusWrap.append(titleEl, countEl, hintEl);

  // Divider
  const divider = document.createElement('div');
  Object.assign(divider.style, { width: '100%', borderTop: '1px solid #2f3336' });

  // Cancel button
  let isDone = false;
  const cancelBtn = document.createElement('button');
  cancelBtn.textContent = 'Cancel sync';
  Object.assign(cancelBtn.style, {
    background: 'none', border: '1px solid #2f3336',
    borderRadius: '50px', padding: '8px 20px',
    fontSize: '13px', fontWeight: '600', color: '#71767b',
    cursor: 'pointer', transition: 'color 0.15s, border-color 0.15s',
  });
  cancelBtn.addEventListener('mouseover', () => {
    cancelBtn.style.color = isDone ? '#e7e9ea' : '#ef4444';
    cancelBtn.style.borderColor = isDone ? '#555' : '#ef4444';
  });
  cancelBtn.addEventListener('mouseout', () => {
    cancelBtn.style.color = '#71767b';
    cancelBtn.style.borderColor = '#2f3336';
  });
  cancelBtn.addEventListener('click', () => {
    if (isDone) {
      cleanup();
    } else {
      cleanup();
      if (isOnboarding) {
        chrome.runtime.sendMessage({ action: 'CANCEL_ONBOARDING_SYNC' }).catch(() => {});
      } else {
        chrome.runtime.sendMessage({ action: 'CANCEL_SYNC' }).catch(() => {});
      }
    }
  });

  card.append(logo, spinnerWrap, statusWrap, divider, cancelBtn);
  document.body.appendChild(backdrop);
  document.body.appendChild(card);

  // ── Live count poll ──────────────────────────────────
  const poll = setInterval(async () => {
    const { syncSessionCount } = await chrome.storage.local.get('syncSessionCount');
    const n = (syncSessionCount as number | undefined) ?? 0;
    countEl.textContent = n > 0 ? `${n} bookmark${n !== 1 ? 's' : ''} found so far` : 'Scanning…';
  }, 1000);

  // ── URL watcher (mid-sync login redirect) ────────────
  let urlWatcher: ReturnType<typeof setInterval> | null = setInterval(() => {
    if (isLoginUrl(window.location.href)) {
      if (urlWatcher) { clearInterval(urlWatcher); urlWatcher = null; }
      cleanup();
      showNotLoggedIn(isOnboarding);
    }
  }, 500);

  const cleanup = () => {
    backdrop.remove();
    card.remove();
    document.removeEventListener('wheel',     preventScroll, true);
    document.removeEventListener('touchmove', preventScroll, true);
    clearInterval(poll);
    if (urlWatcher) { clearInterval(urlWatcher); urlWatcher = null; }
  };

  // ── Done state ───────────────────────────────────────
  const showDone = () => {
    isDone = true;
    clearInterval(poll);
    if (urlWatcher) { clearInterval(urlWatcher); urlWatcher = null; }
    backdrop.remove();
    document.removeEventListener('wheel',     preventScroll, true);
    document.removeEventListener('touchmove', preventScroll, true);

    chrome.storage.local.get('bookmarks').then(({ bookmarks }) => {
      const n = (bookmarks as unknown[] ?? []).length;
      const isEmpty = n === 0;

      spinnerWrap.innerHTML = '';
      Object.assign(spinnerWrap.style, {
        width: '56px', height: '56px',
        background: isEmpty ? 'rgba(113,118,123,0.12)' : 'rgba(16,185,129,0.12)',
        border: `2px solid ${isEmpty ? '#71767b' : '#10b981'}`, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '22px',
      });
      spinnerWrap.textContent = isEmpty ? '🔖' : '✓';
      (spinnerWrap as HTMLElement).style.color = isEmpty ? '#71767b' : '#10b981';

      titleEl.textContent = isEmpty ? 'No bookmarks found' : `${n} bookmark${n !== 1 ? 's' : ''} synced!`;
      titleEl.style.color = isEmpty ? '#e7e9ea' : '#10b981';
      countEl.style.display = 'none';
      hintEl.textContent = isEmpty
        ? 'Start bookmarking posts on X and sync again.'
        : '';
      hintEl.style.display = isEmpty ? '' : 'none';

      const openBtn = document.createElement('button');
      openBtn.textContent = 'Open BookMarquee →';
      Object.assign(openBtn.style, {
        background: '#e7e9ea', border: 'none',
        borderRadius: '50px', padding: '10px 24px',
        fontSize: '14px', fontWeight: '700', color: '#0f1419',
        cursor: 'pointer', transition: 'opacity 0.15s',
        width: '100%',
      });
      openBtn.addEventListener('mouseover', () => { openBtn.style.opacity = '0.85'; });
      openBtn.addEventListener('mouseout',  () => { openBtn.style.opacity = '1'; });
      openBtn.addEventListener('click', () => {
        card.remove();
        chrome.runtime.sendMessage({ action: 'OPEN_SIDE_PANEL' }).catch(() => {});
      });

      card.insertBefore(openBtn, divider);
      cancelBtn.remove();
    });
  };

  // ── Message listener ──────────────────────────────────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'ONBOARDING_COMPLETE' || msg.action === 'REGULAR_SYNC_COMPLETE') {
      showDone();
    }
    if (msg.action === 'STOP_SCROLL') {
      cleanup();
    }
  });
})();
