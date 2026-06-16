export function sendMessage<T = Record<string, unknown>>(message: { action: string; data?: unknown }): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (r) => {
      if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
      else resolve((r ?? {}) as T);
    });
  });
}

// Firefox: chrome.storage.local.* without callbacks returns undefined, not a Promise.
export function storageGet(keys: string | string[]): Promise<Record<string, unknown>> {
  return new Promise(resolve => chrome.storage.local.get(keys, r => resolve(r ?? {})));
}
export function storageSet(items: Record<string, unknown>): Promise<void> {
  return new Promise(resolve => chrome.storage.local.set(items, () => resolve()));
}
export function storageRemove(keys: string | string[]): Promise<void> {
  return new Promise(resolve => chrome.storage.local.remove(keys as string[], () => resolve()));
}
