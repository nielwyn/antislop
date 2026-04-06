import { PlatformHandler, Settings } from "../../shared/types";
import { PLATFORM_SELECTORS, FACEBOOK_UI_NOISE } from "../../shared/constants";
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
import { createBatchedObserver, watchFeedRoot } from "../observer";

const SEL = PLATFORM_SELECTORS.facebook;

export class FacebookHandler implements PlatformHandler {
  private settings: Settings | null = null;
  private filteredCount = 0;
  private feedWatcher: MutationObserver | null = null;
  private serverOnline = true;
  private textHashes = new WeakMap<Element, number>();

  init(settings: Settings): void {
    this.settings = settings;

    this.feedWatcher = watchFeedRoot(SEL.feedRoot, (root) => {
      root.querySelectorAll(SEL.post).forEach((p) => this.processPost(p as HTMLElement));

      return createBatchedObserver(root, SEL.post, (nodes) => {
        nodes.forEach((n) => this.processPost(n as HTMLElement));
      });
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

    // Facebook uses obfuscated class names — extract full innerText and strip UI boilerplate
    const rawText = el.innerText ?? "";
    const text = stripFacebookNoise(rawText);

    const hash = quickHash(text);
    if (isProcessed(el) && this.textHashes.get(el) === hash) return;
    this.textHashes.set(el, hash);
    markProcessed(el);

    if (this.isWhitelisted(el)) return;

    const pre = preFilter(text, el);
    if (pre.skip) return;

    if (pre.autoFlag) {
      this.filteredCount++;
      applyDetectedOverlay(el, 1.0, this.settings, pre.reason);
      this.updateBadge();
      return;
    }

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
    const name = authorEl.textContent?.trim().toLowerCase() ?? "";
    return this.settings.whitelist.some(
      (e) => e.platform === "facebook" && e.handle.toLowerCase() === name
    );
  }

  private updateBadge(): void {
    chrome.runtime.sendMessage({ type: "UPDATE_BADGE", count: this.filteredCount });
  }
}

function stripFacebookNoise(text: string): string {
  let result = text;
  for (const noise of FACEBOOK_UI_NOISE) {
    // Remove standalone UI label lines
    result = result.replace(new RegExp(`^${noise}$`, "gm"), "");
  }
  return result.replace(/\n{3,}/g, "\n\n").trim();
}
