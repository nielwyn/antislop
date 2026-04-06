import { loadSettings, detectPlatform } from "../shared/utils";
import { Settings } from "../shared/types";
import { TwitterHandler } from "./platforms/twitter";
import { LinkedInHandler } from "./platforms/linkedin";
import { FacebookHandler } from "./platforms/facebook";
import type { PlatformHandler } from "../shared/types";

(async function AntiSlopMain() {
  const settings = await loadSettings();
  const platform = detectPlatform(window.location.hostname);

  if (!platform) return;
  if (!settings.global.enabled) return;
  if (!settings.sites[platform]) return;

  let handler: PlatformHandler;
  switch (platform) {
    case "twitter":
      handler = new TwitterHandler();
      break;
    case "linkedin":
      handler = new LinkedInHandler();
      break;
    case "facebook":
      handler = new FacebookHandler();
      break;
  }

  handler.init(settings);

  // React to settings changes from popup/options
  chrome.storage.onChanged.addListener((changes) => {
    if (changes["antislop_settings"]) {
      const updated = changes["antislop_settings"].newValue as Settings;
      if (!updated.global.enabled || !updated.sites[platform]) {
        handler.destroy();
      } else {
        handler.updateSettings(updated);
      }
    }
  });

  // Respond to badge count requests from the popup
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === "GET_COUNT") {
      sendResponse({ count: handler.getFilteredCount() });
    }
  });
})();
