import { loadSettings, saveSettings, detectPlatform } from "../shared/utils";
import { Settings, Platform } from "../shared/types";

async function init() {
  const settings = await loadSettings();

  // Detect current tab's platform
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const hostname = tab?.url ? new URL(tab.url).hostname : "";
  const platform = detectPlatform(hostname) as Platform | null;

  // Site name label
  const siteName = document.getElementById("siteName")!;
  siteName.textContent = platform ?? (hostname || "Unknown site");

  // Site toggle
  const siteToggle = document.getElementById("siteEnabled") as HTMLInputElement;
  siteToggle.checked = platform ? settings.sites[platform] : false;
  siteToggle.disabled = !platform;

  siteToggle.addEventListener("change", async () => {
    if (!platform) return;
    settings.sites[platform] = siteToggle.checked;
    await saveSettings(settings);
  });

  // Threshold slider
  const thresholdSlider = document.getElementById("threshold") as HTMLInputElement;
  const thresholdVal = document.getElementById("thresholdVal")!;
  thresholdSlider.value = String(settings.global.threshold);
  thresholdVal.textContent = `${Math.round(settings.global.threshold * 100)}%`;

  thresholdSlider.addEventListener("input", async () => {
    const val = parseFloat(thresholdSlider.value);
    thresholdVal.textContent = `${Math.round(val * 100)}%`;
    settings.global.threshold = val;
    await saveSettings(settings);
  });

  // Action radio
  const actionRadios = document.querySelectorAll<HTMLInputElement>('input[name="action"]');
  actionRadios.forEach((r) => {
    r.checked = r.value === settings.global.action;
    r.addEventListener("change", async () => {
      settings.global.action = r.value as Settings["global"]["action"];
      await saveSettings(settings);
    });
  });

  // Session count
  updateCount(tab?.id);

  // Server status
  checkServerStatus(settings.serverUrl);

  // Options link
  document.getElementById("openOptions")!.addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
}

function updateCount(tabId: number | undefined) {
  if (tabId == null) return;
  chrome.tabs.sendMessage(tabId, { type: "GET_COUNT" }, (response) => {
    if (chrome.runtime.lastError) return;
    const countEl = document.getElementById("filteredCount")!;
    countEl.textContent = String(response?.count ?? 0);
  });
}

async function checkServerStatus(serverUrl: string) {
  const dot = document.getElementById("serverDot")!;
  const label = document.getElementById("serverLabel")!;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${serverUrl}/health`, { method: "GET", signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      dot.className = "popup__server-dot online";
      label.textContent = "Server connected";
    } else {
      throw new Error();
    }
  } catch {
    clearTimeout(timer);
    dot.className = "popup__server-dot offline";
    label.textContent = "Server offline — run antislop-server";
  }
}

init();
