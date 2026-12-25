// Popup: quick ticker entry → full dashboard. No data fetching here.
import { getSettings } from "../sources/demo.js";
import { loadPortfolio } from "../sources/portfolio-store.js";

const $ = (id) => document.getElementById(id);
function openDashboard(ticker) {
  const url = chrome.runtime.getURL(`src/ui/dashboard.html${ticker ? `?ticker=${encodeURIComponent(ticker)}` : ""}`);
  chrome.tabs.create({ url });
  window.close();
}
$("searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  openDashboard($("ticker").value.trim().toUpperCase());
});
document.querySelectorAll("[data-quick]").forEach((btn) => btn.addEventListener("click", () => openDashboard(btn.dataset.quick)));
$("openDashboard").addEventListener("click", () => openDashboard());
$("openSettings").addEventListener("click", () => chrome.runtime.openOptionsPage());
(async () => {
  const settings = await getSettings();
  $("demoBadge").classList.toggle("hidden", !settings.demoMode);
  const holdings = await loadPortfolio();
  $("portfolioLine").textContent = `Portfolio: ${holdings.length} holding${holdings.length === 1 ? "" : "s"} · Benchmark ${settings.benchmark}`;
})();
