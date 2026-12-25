// src/sources/report-cache.js — generated reports are retained for one
// hour, keyed by ticker + fact-sheet fingerprint, so researching the
// same stock again within the hour reuses the validated report without
// a new model call. A changed input produces a different fingerprint
// and a miss; an entry older than an hour expires and regenerates.
import { getCachedEntry, setCached } from "./cache.js";

export const REPORT_TTL_MS = 60 * 60 * 1000;

function reportKey(ticker, fingerprint) {
  return `el:rep:${String(ticker ?? "").toUpperCase()}:${fingerprint}`;
}

// { report, storedAt, expiresAt } or null. Lets the UI show how old a
// retained analysis is and when it will be regenerated.
export async function getReportEntry(ticker, fingerprint, deps = {}) {
  if (!ticker || !fingerprint) return null;
  const entry = await getCachedEntry(reportKey(ticker, fingerprint), deps);
  if (!entry) return null;
  return { report: entry.value, storedAt: entry.storedAt, expiresAt: entry.expiresAt };
}

export async function getReport(ticker, fingerprint, deps = {}) {
  const found = await getReportEntry(ticker, fingerprint, deps);
  return found ? found.report : null;
}

export async function setReport(ticker, fingerprint, report, deps = {}) {
  if (!ticker || !fingerprint || !report) return false;
  return setCached(reportKey(ticker, fingerprint), report, REPORT_TTL_MS, deps);
}
