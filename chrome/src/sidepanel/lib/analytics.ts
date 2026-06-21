const MEASUREMENT_ID = 'G-C3T37DLM1N';
const API_SECRET = 'xf0206qDQPOUtSxhuReeuw';
const ENDPOINT = `https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${API_SECRET}`;

function getClientId(): string {
  let id = localStorage.getItem('bm_client_id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('bm_client_id', id);
  }
  return id;
}

export function trackEvent(name: string, params: Record<string, unknown> = {}): void {
  try {
    fetch(ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({
        client_id: getClientId(),
        events: [{ name, params }],
      }),
    }).catch(() => {});
  } catch {
    // silently fail — never break the UI
  }
}
