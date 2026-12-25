# Equity Lens — Chrome Extension (Manifest V3)

Deterministic stock research in your browser: SEC XBRL fundamentals, Stooq daily prices (Yahoo Finance chart fallback),
returns & seasonality, technicals, an adjustable two-stage DCF, hand-curated peer comparison,
a local-only portfolio, a watchlist, and market movers. Price-only tickers (ETFs such as SPYM)
load their price history and price-based analysis even without SEC filings.
Vanilla JS, no dependencies, no AI, no content script.

## Install

1. Open `chrome://extensions` and enable **Developer mode**.
2. **Load unpacked** → select this folder.
3. Click the Equity Lens toolbar icon, or open the dashboard via the popup.
4. For live data, browse freely: SEC EDGAR, Stooq and (as a price fallback) Yahoo Finance are fetched directly — no login needed. To explore
   offline, enable **Demo mode** in Settings (popup → Settings, or the ⚙ button).

## Demo mode

Demo mode makes **no network calls**. It uses bundled sample fixtures for **AAPL** (fundamentals,
prices, submissions) and **SPY** (prices only), and the UI shows a **Demo data** badge. The
fixtures are generated sample data shaped like the real SEC/Stooq responses — close enough to
exercise every panel, not real filings. Peers fetched in demo mode (MSFT, NVDA, …) have no
fundamental fixtures and are shown as missing rather than estimated. The watchlist, portfolio
and movers also run off the fixtures in demo mode, so only tickers with fixtures (AAPL, SPY)
get prices; the rest are shown as unavailable rather than invented.

## Layout

- The analysis **tabs are hidden until a ticker loads** (search bar only on startup), and re-hidden
  if a load fails — so there is no empty tab row or gap on first open.
- The **Portfolio** panel is always visible directly beneath the search bar, above the tab panels.
- The **watchlist and market movers live in a fixed right rail** that runs from just under the top
  bar to the bottom of the viewport and scrolls independently of the page. The page reserves space
  for the rail; at **≤ 980 px** the rail flows inline below the main content instead.

## What it shows

- **Fundamentals** — ten metrics from SEC XBRL with a documented fallback tag chain per metric;
  missing data is labelled *Unavailable* with the tags tried. Health score (6 criteria),
  revenue/EPS charts, net debt, free cash flow.
- **Returns** — yearly returns chart, month-by-year heatmap, month/quarter averages, top
  moves, 52-week range, RSI(14) chart, MA50/MA200, and a plain-language momentum summary.
  Growth-vs-valuation check: price CAGR vs EPS/revenue CAGR with a 10-percentage-point threshold.
- **Valuation** — two-stage DCF (years 1–5 growth, linear fade 6–10, Gordon terminal value),
  seeded from the latest fiscal year. Edit any input; bear/base/bull scenarios (±3pp growth,
  ∓2pp discount), margin of safety, a 5×5 sensitivity grid, and the projection schedule update
  instantly. Invalid inputs (e.g. discount rate ≤ terminal growth) are refused with a reason.
- **Peers** — curated sets in `data/peers.json`, chosen by hand for the same business (e.g.
  AAPL vs MSFT, GOOGL, AMZN, NVDA). *Rationale:* industry classification codes miss real
  competition (a phone maker competes with chip and cloud companies), so sets are explicit,
  inspectable, and editable. P/E uses the latest price ÷ latest diluted EPS.
- **Price-only tickers** — symbols absent from the SEC `company_tickers.json` list (ETFs such as
  SPYM, QQQ, VOO, VTI) are treated as `priceOnly` (`cik: null`) instead of "not found": prices are
  still fetched, and the Fundamentals panel shows a hoverable **price-history chart** (dollar/date
  axes, gridlines, crosshair tooltip) plus a technical snapshot. SEC fundamentals and the DCF are
  unavailable for them. A symbol is only rejected as invalid after **both** Stooq and Yahoo return
  no prices.
- **Watchlist** — a fixed right rail of tickers (stored in `el:watchlist`), added by hand or by
  CSV import, with per-row sparklines and $/% change. Rows paint instantly (ticker only) and fill
  in quotes progressively as batched price fetches settle; rows can be collapsed/expanded,
  refreshed, and removed. Clicking a row loads that ticker.
- **Market movers** — below the watchlist, the top 5 **gainers**, **losers**, and **most active**
  from a curated 42-ticker universe of liquid names, ranked from the latest close vs. the
  previous close (and latest volume for most active). Fetched in batches and re-ranked as each
  quote settles; rows are clickable and **↻ Refresh** bypasses the price cache.
- **Portfolio** — add/update/remove holdings (stored only in `chrome.storage.local` under
  `el:portfolio`), with CSV import (bad rows are reported, valid rows kept), priced from the same
  Stooq/Yahoo price source, with totals and benchmark (default SPY, configurable). A **↻ Refresh
  prices** button re-prices holdings progressively (one holding at a time as its quote lands).
  Holdings are entered by hand: the logged-in Yahoo Finance portfolio is private and is
  deliberately not scraped (no cookies/credentials are read).

## Data & caching

- SEC: CIKs zero-padded to 10 digits; `User-Agent: EquityLens/0.1`.
- Prices: Stooq CSV first (including its proof-of-work challenge). If Stooq fails, the
  unauthenticated Yahoo Finance chart API (`query2`/`query1.finance.yahoo.com`, 10y daily)
  is tried — the JavaScript equivalent of Python's `yfinance`, which cannot run in an
  extension. Yahoo successes are cached separately (`el:yx:`); the dashboard labels the
  source. Yahoo portfolio/news endpoints require a login session and are not used.
- Stooq challenge handling is bounded and shared: mining stops after `2^(4·difficulty + 3)`
  attempts (8× the expected work) and falls through to Yahoo rather than stalling the page,
  and one in-flight verification is shared per fetch function (`WeakMap`) — a success is
  cached for the page's life and failures are cleared so a later call can retry.
- Multi-ticker fetches (portfolio, watchlist, movers) run through a bounded-concurrency pool
  (`mapBatched`, concurrency 3): results stay in input order, one failure never blocks the
  others, and each settled quote repaints its panel immediately. On top of that, one shared
  price gate caps *network* loads at 3 concurrent and paces starts 200 ms apart across all
  three panels, and concurrent requests for the same ticker share a single in-flight load —
  so a cold cache no longer fires 15 simultaneous Stooq/Yahoo requests (which trips Stooq's
  challenge and Yahoo 429s). Cache hits bypass the gate entirely.
- Cache (`el:` prefix in `chrome.storage.local`): prices 6h, submissions 12h, ticker map and
  concepts 24h; 500-entry cap, price entries evicted first on quota pressure. Movers' Refresh
  bypasses the price cache; portfolio Refresh prices currently reuses it.
- Settings (benchmark, demo toggle) live in `chrome.storage.sync` (`el:settings`); holdings and
  the watchlist live in `chrome.storage.local` (`el:portfolio`, `el:watchlist`).

## Tests

```powershell
node --test test/*.test.js   # 222 tests
```

Pure logic lives in `src/lib/*` (no `chrome`, `window`, `fetch`, or `document`); only
`src/sources/*` touches the network. The background service worker only runs preflight
probes on install — the extension never injects into web pages.

## Recent additions

- **Price-only ETFs** (e.g. SPYM) load prices, returns and technicals with a hoverable price
  chart; invalid symbols are rejected only after Stooq and Yahoo both return no prices.
- **Watchlist** — fixed full-height right rail with sparklines, CSV import, collapse/remove,
  and progressive batched quote filling.
- **Market movers** — top 5 gainers / losers / most active below the watchlist.
- **Portfolio** — CSV import, progressive re-pricing, and a ↻ Refresh prices button; the
  panel is always visible under the tabs instead of being a tab of its own.
- **Performance** — bounded-concurrency batching (`src/lib/batch.js`) for portfolio, watchlist
  and movers, plus a capped, shared Stooq proof-of-work verification so cold-cache loads no
  longer mine repeatedly or paint nothing until all data arrives.
- **Layout** — tabs hidden until a ticker loads, and the watchlist rail pinned top-to-bottom
  (flowing inline at ≤ 980 px).
