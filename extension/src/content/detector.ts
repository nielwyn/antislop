import { Settings, DetectResponse, PreFilterResult } from "../shared/types";
import { EXPLICIT_AI_PHRASES, PLATFORM_AI_LABEL_SELECTORS } from "../shared/constants";

/** Stage 1: instant local check — no network call */
export function preFilter(text: string, element: Element): PreFilterResult {
  // Too short to reliably detect
  if (text.trim().length < 80) {
    return { skip: true, autoFlag: false };
  }

  // Platform native AI label
  for (const selector of PLATFORM_AI_LABEL_SELECTORS) {
    if (element.querySelector(selector)) {
      return { skip: false, autoFlag: true, reason: "platform-label" };
    }
  }

  // Explicit AI self-identification phrases
  for (const pattern of EXPLICIT_AI_PHRASES) {
    if (pattern.test(text)) {
      return { skip: false, autoFlag: true, reason: "explicit-phrase" };
    }
  }

  return { skip: false, autoFlag: false };
}

/** Stage 2: call the local Go server */
export async function callDetectServer(
  text: string,
  settings: Settings
): Promise<DetectResponse | null> {
  const url = `${settings.serverUrl}/detect`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 512) }),
    });
    if (!res.ok) return null;
    return (await res.json()) as DetectResponse;
  } catch {
    // Server offline — caller handles this
    return null;
  }
}

/** Check if the Go server is reachable */
export async function checkServerHealth(serverUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${serverUrl}/health`, { method: "GET" });
    return res.ok;
  } catch {
    return false;
  }
}
