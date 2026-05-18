(async () => {
  if (!window.location.pathname.startsWith('/i/bookmarks')) return;

  const { isOnboardingSync, syncOverlayActive } = await chrome.storage.local.get(['isOnboardingSync', 'syncOverlayActive']);
  if (!isOnboardingSync && !syncOverlayActive) return;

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
    background: 'rgba(0,0,0,0.6)',
    backdropFilter: 'blur(4px)',
    zIndex: '2147483646',
    cursor: 'not-allowed',
  });
  for (const ev of ['click','mousedown','mouseup','pointerdown','pointerup','touchstart','touchend','contextmenu']) {
    backdrop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); });
  }
  const preventScroll = (e: Event) => e.preventDefault();
  document.addEventListener('wheel',     preventScroll, { passive: false, capture: true });
  document.addEventListener('touchmove', preventScroll, { passive: false, capture: true });

  const cleanup = () => {
    backdrop.remove();
    card.remove();
    document.removeEventListener('wheel',     preventScroll, true);
    document.removeEventListener('touchmove', preventScroll, true);
    clearInterval(poll);
  };

  // ── Card (sibling of backdrop) ────────────────────────
  const card = document.createElement('div');
  Object.assign(card.style, {
    position: 'fixed', top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '380px',
    background: '#16181c',
    border: '1px solid #2f3336',
    borderRadius: '24px',
    padding: '32px 28px',
    zIndex: '2147483647',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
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
    <span style="font-weight:700;font-size:16px;color:#e7e9ea;letter-spacing:-0.3px">bookmarX</span>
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
  Object.assign(hintEl.style, {
    margin: '0', fontSize: '12px', fontWeight: '500',
    color: '#71767b', lineHeight: '1.5', maxWidth: '280px',
  });

  statusWrap.append(titleEl, countEl, hintEl);

  // Divider
  const divider = document.createElement('div');
  Object.assign(divider.style, { width: '100%', borderTop: '1px solid #2f3336' });

  // Cancel button
  const dismiss = document.createElement('button');
  dismiss.textContent = 'Cancel sync';
  Object.assign(dismiss.style, {
    background: 'none', border: '1px solid #2f3336',
    borderRadius: '50px', padding: '8px 20px',
    fontSize: '13px', fontWeight: '600', color: '#71767b',
    cursor: 'pointer', transition: 'color 0.15s, border-color 0.15s',
  });
  dismiss.addEventListener('mouseover', () => { dismiss.style.color = '#ef4444'; dismiss.style.borderColor = '#ef4444'; });
  dismiss.addEventListener('mouseout',  () => { dismiss.style.color = '#71767b'; dismiss.style.borderColor = '#2f3336'; });
  dismiss.addEventListener('click', () => {
    cleanup();
    chrome.runtime.sendMessage({ action: 'CANCEL_SYNC' }).catch(() => {});
  });

  card.append(logo, spinnerWrap, statusWrap, divider, dismiss);
  document.body.appendChild(backdrop);
  document.body.appendChild(card);

  // ── Live count poll ──────────────────────────────────
  const poll = setInterval(async () => {
    const { bookmarks } = await chrome.storage.local.get('bookmarks');
    const n = (bookmarks as unknown[] ?? []).length;
    countEl.textContent = n > 0 ? `${n} bookmark${n !== 1 ? 's' : ''} captured so far` : 'Scanning…';
  }, 1000);

  // ── Show success state then clean up ─────────────────
  const showDone = () => {
    clearInterval(poll);
    backdrop.remove();
    document.removeEventListener('wheel',     preventScroll, true);
    document.removeEventListener('touchmove', preventScroll, true);

    chrome.storage.local.get('bookmarks').then(({ bookmarks }) => {
      const n = (bookmarks as unknown[] ?? []).length;

      spinnerWrap.innerHTML = '';
      Object.assign(spinnerWrap.style, {
        width: '56px', height: '56px',
        background: 'rgba(16,185,129,0.12)',
        border: '2px solid #10b981', borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '22px', color: '#10b981',
      });
      spinnerWrap.textContent = '✓';

      titleEl.textContent = `${n} bookmark${n !== 1 ? 's' : ''} synced!`;
      titleEl.style.color = '#10b981';
      countEl.style.display = 'none';
      hintEl.style.display = 'none';
      divider.remove();
      dismiss.remove();

      // Replace cancel with an explicit "Open bookmarX" button so the panel
      // opens from a real user gesture (Chrome blocks sidePanel.open otherwise)
      const openBtn = document.createElement('button');
      openBtn.textContent = 'Open bookmarX →';
      Object.assign(openBtn.style, {
        background: '#e7e9ea', border: 'none',
        borderRadius: '50px', padding: '10px 24px',
        fontSize: '14px', fontWeight: '700', color: '#0f1419',
        cursor: 'pointer', transition: 'opacity 0.15s',
      });
      openBtn.addEventListener('mouseover', () => { openBtn.style.opacity = '0.85'; });
      openBtn.addEventListener('mouseout',  () => { openBtn.style.opacity = '1'; });
      openBtn.addEventListener('click', () => {
        card.remove();
        chrome.runtime.sendMessage({ action: 'OPEN_SIDE_PANEL' }).catch(() => {});
      });
      card.appendChild(openBtn);
    });
  };

  // ── Message listeners ─────────────────────────────────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'ONBOARDING_COMPLETE' || msg.action === 'REGULAR_SYNC_COMPLETE') {
      showDone();
    }
    if (msg.action === 'STOP_SCROLL') {
      // Cancelled from the side panel — just disappear
      cleanup();
    }
  });
})();
