// Background service worker: handles badge updates, tab lifecycle

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === "UPDATE_BADGE" && sender.tab?.id != null) {
    const count: number = message.count;
    const text = count > 99 ? "99+" : count > 0 ? String(count) : "";
    chrome.action.setBadgeText({ text, tabId: sender.tab.id });
    chrome.action.setBadgeBackgroundColor({ color: "#e53e3e", tabId: sender.tab.id });
  }
});

// Reset badge when tab starts loading a new page
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    chrome.action.setBadgeText({ text: "", tabId });
  }
});
