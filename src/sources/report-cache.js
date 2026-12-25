// src/sources/report-cache.js — generated reports are cached for 14
// days, keyed by ticker + fact-sheet fingerprint, so a re-run of the
// same inputs returns the identical validated report without a model
// call. A changed input produces a different fingerprint and a miss.
import { getCached, setCached } from "./cache.js";

export const REPORT_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function reportKey(ticker, fingerprint) {
  return `el:rep:${String(ticker ?? "").toUpperCase()}:${fingerprint}`;
}

export async function getReport(ticker, fingerprint, deps = {}) {
  if (!ticker || !fingerprint) return null;
  const entry = await getCached(reportKey(ticker, fingerprint), deps);
  return entry ?? null;
}

export async function setReport(ticker, fingerprint, report, deps = {}) {
  if (!ticker || !fingerprint || !report) return false;
  return setCached(reportKey(ticker, fingerprint), report, REPORT_TTL_MS, deps);
}
