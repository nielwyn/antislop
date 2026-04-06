import { PlatformHandler, Settings } from "../../shared/types";
import { PLATFORM_SELECTORS } from "../../shared/constants";
import { quickHash } from "../../shared/utils";
import { preFilter, callDetectServer } from "../detector";
import {
  isProcessed,
  markProcessed,
  isDismissed,
  applyPendingIndicator,
  removePendingIndicator,
  applyDetectedOverlay,
  applyOfflineNotice,
} from "../overlay";
import {
  createBatchedObserver,
  watchFeedRoot,
  watchSPANavigation,
} from "../observer";

const SEL = PLATFORM_SELECTORS.twitter;

export class TwitterHandler implements PlatformHandler {
  private settings: Settings | null = null;
  private filteredCount = 0;
  private feedWatcher: MutationObserver | null = null;
  private serverOnline = true;
  // WeakMap: element → last text hash (to detect React content recycling)
  private textHashes = new WeakMap<Element, number>();

  init(settings: Settings): void {
    this.settings = settings;

    // Watch for feed root to appear/reappear (handles SPA route changes)
    this.feedWatcher = watchFeedRoot(SEL.feedRoot, (root) => {
      // Initial scan
      root.querySelectorAll(SEL.post).forEach((p) => this.processPost(p as HTMLElement));

      return createBatchedObserver(root, SEL.post, (nodes) => {
        nodes.forEach((n) => this.processPost(n as HTMLElement));
      });
    });

    // Patch history API to handle Twitter SPA navigation (Home → Profile → Home, etc.)
    watchSPANavigation((_newUrl, _oldUrl) => {
      // Give React 800ms to render the new route's feed
      setTimeout(() => {
        this.feedWatcher?.disconnect();
        this.feedWatcher = watchFeedRoot(SEL.feedRoot, (root) => {
          root.querySelectorAll(SEL.post).forEach((p) => this.processPost(p as HTMLElement));
          return createBatchedObserver(root, SEL.post, (nodes) => {
            nodes.forEach((n) => this.processPost(n as HTMLElement));
          });
        });
      }, 800);
    });
  }

  updateSettings(settings: Settings): void {
    this.settings = settings;
  }

  getFilteredCount(): number {
    return this.filteredCount;
  }

  destroy(): void {
    this.feedWatcher?.disconnect();
    this.feedWatcher = null;
  }

  private async processPost(el: HTMLElement): Promise<void> {
    if (!this.settings) return;
    if (isDismissed(el)) return;

    const textEl = el.querySelector(SEL.postText);
    const text = textEl?.textContent ?? el.innerText ?? "";

    // Skip if text hasn't changed since last check (React recycling protection)
    const hash = quickHash(text);
    if (isProcessed(el) && this.textHashes.get(el) === hash) return;
    this.textHashes.set(el, hash);
    markProcessed(el);

    // Check whitelist
    if (this.isWhitelisted(el)) return;

    // Stage 1: pre-filter
    const pre = preFilter(text, el);
    if (pre.skip) return;

    if (pre.autoFlag) {
      this.filteredCount++;
      applyDetectedOverlay(el, 1.0, this.settings, pre.reason);
      this.updateBadge();
      return;
    }

    // Stage 2: Go server
    applyPendingIndicator(el);

    if (!this.serverOnline) {
      removePendingIndicator(el);
      applyOfflineNotice(el);
      return;
    }

    const result = await callDetectServer(text, this.settings);

    if (!result) {
      this.serverOnline = false;
      removePendingIndicator(el);
      applyOfflineNotice(el);
      // Retry server check after 30s
      setTimeout(() => { this.serverOnline = true; }, 30_000);
      return;
    }

    this.serverOnline = true;
    removePendingIndicator(el);

    if (result.aiProbability >= this.settings.global.threshold) {
      this.filteredCount++;
      applyDetectedOverlay(el, result.aiProbability, this.settings);
      this.updateBadge();
    }
  }

  private isWhitelisted(el: Element): boolean {
    if (!this.settings?.whitelist.length) return false;
    const authorEl = el.querySelector(SEL.authorLink);
    if (!authorEl) return false;
    const handle = authorEl.getAttribute("href")?.replace("/", "").toLowerCase() ?? "";
    return this.settings.whitelist.some(
      (e) => e.platform === "twitter" && e.handle.replace("@", "").toLowerCase() === handle
    );
  }

  private updateBadge(): void {
    chrome.runtime.sendMessage({ type: "UPDATE_BADGE", count: this.filteredCount });
  }
}
