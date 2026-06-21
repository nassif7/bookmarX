const MEASUREMENT_ID = 'G-C3T37DLM1N';
const API_SECRET = 'xf0206qDQPOUtSxhuReeuw';
const ENDPOINT = `https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${API_SECRET}`;

let cachedClientId: string | null = null;

function getClientId(): Promise<string> {
  if (cachedClientId) return Promise.resolve(cachedClientId);
  return new Promise(resolve => {
    chrome.storage.local.get('bm_client_id', result => {
      let id = result.bm_client_id as string | undefined;
      if (!id) {
        id = crypto.randomUUID();
        chrome.storage.local.set({ bm_client_id: id });
      }
      cachedClientId = id;
      resolve(id);
    });
  });
}

export async function trackEvent(name: string, params: Record<string, unknown> = {}): Promise<void> {
  try {
    const clientId = await getClientId();
    await fetch(ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({
        client_id: clientId,
        events: [{ name, params }],
      }),
    });
  } catch {
    // silently fail
  }
}
