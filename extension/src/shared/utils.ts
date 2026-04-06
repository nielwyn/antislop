import { Settings, DEFAULT_SETTINGS } from "./types";

export async function loadSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    chrome.storage.sync.get("antislop_settings", (result) => {
      const stored = result["antislop_settings"];
      if (!stored) {
        resolve(DEFAULT_SETTINGS);
        return;
      }
      // Deep merge stored over defaults to handle missing fields
      resolve(deepMerge(DEFAULT_SETTINGS, stored) as Settings);
    });
  });
}

export async function saveSettings(settings: Settings): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ antislop_settings: settings }, resolve);
  });
}

export function detectPlatform(hostname: string): "twitter" | "linkedin" | "facebook" | null {
  if (hostname === "x.com" || hostname === "twitter.com") return "twitter";
  if (hostname.endsWith("linkedin.com")) return "linkedin";
  if (hostname.endsWith("facebook.com")) return "facebook";
  return null;
}

/** Fast non-cryptographic hash for change detection */
export function quickHash(str: string): number {
  let h = 0;
  for (let i = 0; i < Math.min(str.length, 256); i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

export function scheduleRetry(fn: () => void, delayMs: number): void {
  setTimeout(fn, delayMs);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function deepMerge(target: any, source: any): any {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (source[key] !== null && typeof source[key] === "object" && !Array.isArray(source[key])) {
      result[key] = deepMerge(target[key] ?? {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}
