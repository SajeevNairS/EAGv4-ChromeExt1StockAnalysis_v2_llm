// Options page: benchmark + demo mode (chrome.storage.sync) and cache controls.
import { getSettings, saveSettings } from "../sources/demo.js";
import { cacheStats, clearCache } from "../sources/cache.js";

const $ = (id) => document.getElementById(id);
async function refreshCacheStats() {
  const stats = await cacheStats().catch(() => ({ count: 0 }));
  $("cacheStats").textContent = `${stats.count} cached ${stats.count === 1 ? "entry" : "entries"}`;
}
async function init() {
  const settings = await getSettings();
  $("benchmark").value = settings.benchmark || "SPY";
  $("demoMode").checked = Boolean(settings.demoMode);
  await refreshCacheStats();
  $("settingsForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const saved = await saveSettings({ benchmark: $("benchmark").value.trim() || "SPY", demoMode: $("demoMode").checked });
    $("status").textContent = saved ? "Settings saved." : "Settings could not be saved (storage unavailable).";
  });
  $("clearCache").addEventListener("click", async () => {
    await clearCache();
    await refreshCacheStats();
    $("status").textContent = "Cache cleared.";
  });
}
init();
