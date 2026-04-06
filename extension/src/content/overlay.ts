import { Settings } from "../shared/types";

const ATTR_DISMISSED = "data-antislop-dismissed";
const ATTR_PENDING = "data-antislop-pending";
const ATTR_PROCESSED = "data-antislop-processed";

export function isProcessed(el: Element): boolean {
  return el.hasAttribute(ATTR_PROCESSED);
}

export function markProcessed(el: Element): void {
  el.setAttribute(ATTR_PROCESSED, "1");
}

export function isDismissed(el: Element): boolean {
  return el.hasAttribute(ATTR_DISMISSED);
}

/** Show a subtle "Analyzing…" indicator while API call is in flight */
export function applyPendingIndicator(el: HTMLElement): void {
  if (el.querySelector(".antislop-pending")) return;
  const indicator = document.createElement("div");
  indicator.className = "antislop-pending";
  indicator.textContent = "Analyzing…";
  el.appendChild(indicator);
  el.setAttribute(ATTR_PENDING, "1");
}

export function removePendingIndicator(el: HTMLElement): void {
  el.querySelector(".antislop-pending")?.remove();
  el.removeAttribute(ATTR_PENDING);
}

/** Overlay for detected AI content */
export function applyDetectedOverlay(
  el: HTMLElement,
  aiProbability: number,
  settings: Settings,
  reason?: string
): void {
  removePendingIndicator(el);
  if (el.querySelector(".antislop-overlay")) return;

  const pct = Math.round(aiProbability * 100);
  const label = reason === "platform-label" ? "Platform-labeled AI content" : "Likely AI-Generated";

  if (settings.global.action === "hide") {
    const pos = getComputedStyle(el).position;
    if (pos === "static") el.style.position = "relative";

    const overlay = document.createElement("div");
    overlay.className = "antislop-overlay";
    overlay.innerHTML = `
      <div class="antislop-overlay__icon">🤖</div>
      <div class="antislop-overlay__label">${label}</div>
      <div class="antislop-overlay__score">${pct}% confidence</div>
      <button class="antislop-overlay__btn">Show anyway</button>
    `;
    overlay
      .querySelector(".antislop-overlay__btn")!
      .addEventListener("click", (e) => {
        e.stopPropagation();
        overlay.remove();
        el.style.filter = "";
        el.setAttribute(ATTR_DISMISSED, "1");
      });

    el.style.filter = "blur(4px)";
    el.appendChild(overlay);
  } else {
    // Flag mode: amber left-border badge
    const badge = document.createElement("div");
    badge.className = "antislop-flag";
    badge.innerHTML = `🤖 <strong>${label}</strong> — ${pct}% confidence
      <button class="antislop-flag__dismiss">✕</button>`;
    badge.querySelector("button")!.addEventListener("click", (e) => {
      e.stopPropagation();
      badge.remove();
      el.setAttribute(ATTR_DISMISSED, "1");
    });
    el.prepend(badge);
  }
}

/** Show when server is offline */
export function applyOfflineNotice(el: HTMLElement): void {
  removePendingIndicator(el);
  if (el.querySelector(".antislop-offline")) return;

  const notice = document.createElement("div");
  notice.className = "antislop-offline";
  notice.textContent = "⚙️ Start antislop-server to enable detection";
  el.prepend(notice);
}
