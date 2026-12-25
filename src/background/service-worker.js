// src/background/service-worker.js — preflight probes only.
// No content script, no activeTab: this extension never touches web pages.
const HEADERS = { "User-Agent": "EquityLens/0.1 (educational project)" };

async function probe(name, url, check) {
  try {
    const response = await fetch(url, { headers: HEADERS });
    const ok = await check(response);
    return { ok, detail: ok ? "" : `HTTP ${response.status}` };
  } catch (err) {
    return { ok: false, detail: err?.message ?? String(err) };
  }
}

export async function runPreflight() {
  // CSV directly, or the proof-of-work challenge page (both mean Stooq is
  // reachable; price-source.js solves the challenge when it appears). The
  // challenge may arrive with HTTP 403 as well as 200, so check the body
  // regardless of status — only a body with neither CSV nor challenge fails.
  const stooq = await probe("stooq", "https://stooq.com/q/d/l/?s=aapl.us&i=d", async (r) => {
    const text = await r.text();
    return text.startsWith("Date,") || text.includes("/__verify");
  });
  const tickers = await probe("tickers", "https://www.sec.gov/files/company_tickers.json", async (r) => {
    return r.ok && "0" in (await r.json() ?? {});
  });
  const concept = await probe("concept", "https://data.sec.gov/api/xbrl/companyconcept/CIK0000320193/us-gaap/NetIncomeLoss.json", async (r) => {
    const json = await r.json();
    return r.ok && Boolean(json?.entities && json?.cik);
  });
  const summary = {
    type: "preflight-result",
    stooq: stooq.ok ? "ok" : "fail",
    tickers: tickers.ok ? "ok" : "fail",
    concept: concept.ok ? "ok" : "fail",
    detail: `stooq: ${stooq.detail} | tickers: ${tickers.detail} | concept: ${concept.detail}`,
  };
  console.log(`PREFLIGHT: stooq=${summary.stooq} tickers=${summary.tickers} concept=${summary.concept}`);
  try { await chrome.runtime.sendMessage(summary); } catch { /* no listener open — the log line is the record */ }
  return summary;
}

if (typeof chrome !== "undefined") {
  chrome.runtime.onInstalled.addListener(() => {
    runPreflight();
  });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "preflight") {
      runPreflight().then(sendResponse).catch((err) => sendResponse({ type: "preflight-result", error: err?.message ?? String(err) }));
      return true; // async response
    }
    return false;
  });
}
