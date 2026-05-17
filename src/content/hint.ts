(async () => {
  if (!window.location.pathname.startsWith('/i/bookmarks')) return;

  const { isOnboardingSync } = await chrome.storage.local.get('isOnboardingSync');
  if (!isOnboardingSync) return;

  if (document.readyState === 'loading') {
    await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }

  // ── Inject keyframe animation ────────────────────────
  const style = document.createElement('style');
  style.textContent = '@keyframes bx-spin { to { transform: rotate(360deg); } }';
  document.head.appendChild(style);

  // ── Build overlay ────────────────────────────────────
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed', bottom: '28px', right: '28px',
    background: '#15202b', color: '#fff',
    padding: '18px 20px', borderRadius: '16px',
    zIndex: '2147483647',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: '14px', lineHeight: '1.4',
    boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
    border: '1px solid rgba(255,255,255,0.1)',
    display: 'flex', flexDirection: 'column', gap: '6px',
    minWidth: '270px', maxWidth: '320px',
  });

  // Logo row
  const logo = document.createElement('div');
  Object.assign(logo.style, { display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '6px' });
  logo.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="#f97316">
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
    </svg>
    <span style="font-weight:700;font-size:13px;color:#f97316;letter-spacing:-0.2px">bookmarX</span>
  `;
  overlay.appendChild(logo);

  // Status row
  const statusRow = document.createElement('div');
  Object.assign(statusRow.style, { display: 'flex', alignItems: 'center', gap: '10px' });

  const spinner = document.createElement('div');
  Object.assign(spinner.style, {
    width: '18px', height: '18px', flexShrink: '0',
    border: '2.5px solid rgba(255,255,255,0.15)',
    borderTopColor: '#f97316', borderRadius: '50%',
    animation: 'bx-spin 0.75s linear infinite',
  });

  const statusText = document.createElement('span');
  statusText.id = 'bx-status-text';
  statusText.textContent = 'Syncing your bookmarks…';
  Object.assign(statusText.style, { fontSize: '13px', fontWeight: '600', color: '#fff' });

  statusRow.appendChild(spinner);
  statusRow.appendChild(statusText);
  overlay.appendChild(statusRow);

  // Count line
  const countLine = document.createElement('span');
  countLine.id = 'bx-count';
  countLine.textContent = 'Starting…';
  Object.assign(countLine.style, { fontSize: '12px', color: 'rgba(255,255,255,0.45)', paddingLeft: '28px' });
  overlay.appendChild(countLine);

  document.body.appendChild(overlay);

  // ── Live count poll ──────────────────────────────────
  const poll = setInterval(async () => {
    const { bookmarks } = await chrome.storage.local.get('bookmarks');
    const n = (bookmarks as unknown[] ?? []).length;
    countLine.textContent = n > 0 ? `${n} bookmark${n !== 1 ? 's' : ''} captured so far` : 'Scanning…';
  }, 1000);

  // ── Listen for completion ────────────────────────────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action !== 'ONBOARDING_COMPLETE') return;
    clearInterval(poll);

    chrome.storage.local.get('bookmarks').then(({ bookmarks }) => {
      const n = (bookmarks as unknown[] ?? []).length;

      // Swap spinner for checkmark
      spinner.style.animation = 'none';
      Object.assign(spinner.style, {
        border: '2.5px solid #10b981', borderTopColor: '#10b981',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '11px', fontWeight: '700', color: '#10b981',
      });
      spinner.textContent = '✓';

      statusText.textContent = `${n} bookmark${n !== 1 ? 's' : ''} synced!`;
      statusText.style.color = '#10b981';
      countLine.textContent = 'Collections applied automatically';

      // "Open bookmarX" button
      const btn = document.createElement('button');
      btn.textContent = 'Open bookmarX →';
      Object.assign(btn.style, {
        marginTop: '10px',
        background: '#f97316', border: 'none', borderRadius: '20px',
        color: '#fff', fontSize: '13px', fontWeight: '600',
        padding: '9px 0', cursor: 'pointer', width: '100%',
        transition: 'opacity 0.15s',
      });
      btn.addEventListener('mouseover', () => { btn.style.opacity = '0.85'; });
      btn.addEventListener('mouseout',  () => { btn.style.opacity = '1'; });
      btn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'OPEN_SIDE_PANEL' });
        overlay.remove();
      });
      overlay.appendChild(btn);

      // Dismiss link
      const dismiss = document.createElement('span');
      dismiss.textContent = 'dismiss';
      Object.assign(dismiss.style, {
        textAlign: 'center', fontSize: '11px',
        color: 'rgba(255,255,255,0.25)', cursor: 'pointer',
        marginTop: '2px',
      });
      dismiss.addEventListener('click', () => overlay.remove());
      overlay.appendChild(dismiss);
    });
  });
})();
