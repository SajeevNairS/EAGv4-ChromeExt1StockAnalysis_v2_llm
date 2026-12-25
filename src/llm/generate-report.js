// src/llm/generate-report.js — one request, one validated reply, exactly
// one retry. The transport is injected: (messages, { onDelta }) =>
// Promise<string> (or { text }). Never throws; returns a typed result.
import { buildReportMessages } from "./prompts.js";
import { validateReport, buildReportRetryMessage } from "./report-schema.js";

function stripFences(text) {
  let cleaned = String(text ?? "").trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return cleaned.trim();
}

function asText(result) {
  if (typeof result === "string") return result;
  if (result && typeof result === "object" && typeof result.text === "string") return result.text;
  return "";
}

export async function generateReport({ factSheet, transport, onDelta, onAttempt, onRetry, signal } = {}) {
  if (typeof transport !== "function") return { ok: false, errors: ["transport: no transport supplied"], attempts: 0, raw: "" };
  const messages = buildReportMessages(factSheet);
  let attempts = 0;
  let raw = "";
  const callTransport = async (msgs) => {
    attempts += 1;
    onAttempt?.(attempts);
    return asText(await transport(msgs, { onDelta, signal }));
  };
  try {
    raw = await callTransport(messages);
  } catch (err) {
    // A request failure is not a validation failure: report it as-is
    // instead of retrying against a dead server.
    return { ok: false, errors: [`request failed: ${err?.message ?? String(err)}`], attempts, raw };
  }
  const firstErrors = parseAndValidate(raw, factSheet);
  if (firstErrors.length === 0) {
    return { ok: true, report: JSON.parse(stripFences(raw)), attempts, errors: [], raw };
  }
  // Exactly one retry, with the validation errors appended.
  const retryMessages = [
    ...messages,
    { role: "assistant", content: raw },
    { role: "user", content: buildReportRetryMessage(firstErrors) },
  ];
  onRetry?.(firstErrors);
  try {
    raw = await callTransport(retryMessages);
  } catch (err) {
    return { ok: false, errors: [`request failed: ${err?.message ?? String(err)}`], attempts, raw };
  }
  const retryErrors = parseAndValidate(raw, factSheet);
  if (retryErrors.length === 0) {
    return { ok: true, report: JSON.parse(stripFences(raw)), attempts, errors: [], raw };
  }
  return { ok: false, errors: retryErrors, attempts, raw };
}

function parseAndValidate(raw, factSheet) {
  const cleaned = stripFences(raw);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return [`response was not valid JSON: ${String(err.message ?? err).slice(0, 100)}`];
  }
  return validateReport(parsed, factSheet);
}
