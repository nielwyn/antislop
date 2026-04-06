import { loadSettings, saveSettings } from "../shared/utils";
import { Settings, WhitelistEntry, Platform } from "../shared/types";

let settings: Settings;

async function init() {
  settings = await loadSettings();
  render();
}

function render() {
  (document.getElementById("serverUrl") as HTMLInputElement).value = settings.serverUrl;

  const thresholdSlider = document.getElementById("threshold") as HTMLInputElement;
  thresholdSlider.value = String(settings.global.threshold);
  document.getElementById("thresholdLabel")!.textContent =
    `${Math.round(settings.global.threshold * 100)}%`;

  thresholdSlider.addEventListener("input", () => {
    settings.global.threshold = parseFloat(thresholdSlider.value);
    document.getElementById("thresholdLabel")!.textContent =
      `${Math.round(settings.global.threshold * 100)}%`;
  });

  document.querySelectorAll<HTMLInputElement>('input[name="action"]').forEach((r) => {
    r.checked = r.value === settings.global.action;
    r.addEventListener("change", () => {
      settings.global.action = r.value as Settings["global"]["action"];
    });
  });

  (document.getElementById("siteTwitter") as HTMLInputElement).checked = settings.sites.twitter;
  (document.getElementById("siteLinkedin") as HTMLInputElement).checked = settings.sites.linkedin;
  (document.getElementById("siteFacebook") as HTMLInputElement).checked = settings.sites.facebook;

  renderWhitelist();
}

function renderWhitelist() {
  const list = document.getElementById("whitelistList")!;
  list.innerHTML = "";
  settings.whitelist.forEach((entry, i) => {
    const item = document.createElement("div");
    item.className = "whitelist-item";
    item.innerHTML = `
      <span><strong>${entry.platform}</strong> — ${entry.handle}</span>
      <button class="btn btn-sm" data-index="${i}">Remove</button>
    `;
    item.querySelector("button")!.addEventListener("click", () => {
      settings.whitelist.splice(i, 1);
      renderWhitelist();
    });
    list.appendChild(item);
  });
}

document.getElementById("whitelistAdd")!.addEventListener("click", () => {
  const platform = (document.getElementById("whitelistPlatform") as HTMLSelectElement).value as Platform;
  const handle = (document.getElementById("whitelistHandle") as HTMLInputElement).value.trim();
  if (!handle) return;
  settings.whitelist.push({ platform, handle });
  (document.getElementById("whitelistHandle") as HTMLInputElement).value = "";
  renderWhitelist();
});

document.getElementById("saveBtn")!.addEventListener("click", async () => {
  settings.serverUrl = (document.getElementById("serverUrl") as HTMLInputElement).value.trim();
  settings.sites.twitter = (document.getElementById("siteTwitter") as HTMLInputElement).checked;
  settings.sites.linkedin = (document.getElementById("siteLinkedin") as HTMLInputElement).checked;
  settings.sites.facebook = (document.getElementById("siteFacebook") as HTMLInputElement).checked;

  await saveSettings(settings);

  const status = document.getElementById("saveStatus")!;
  status.style.display = "inline";
  setTimeout(() => { status.style.display = "none"; }, 2000);
});

init();
