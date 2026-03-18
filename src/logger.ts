import { writeFileSync, appendFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";
import { LogEntry } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sessionId = crypto.randomUUID();
const logsDir = resolve(__dirname, "..", "logs");

if (!existsSync(logsDir)) {
  mkdirSync(logsDir, { recursive: true });
}

function getLogFilePath(): string {
  const date = new Date().toISOString().split("T")[0];
  return join(logsDir, `${date}.jsonl`);
}

function log(
  level: LogEntry["level"],
  eventType: string,
  event: Record<string, unknown>,
  context?: Record<string, unknown>
): void {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    sessionId,
    eventType,
    event,
    ...(context ? { context } : {}),
  };

  appendFileSync(getLogFilePath(), JSON.stringify(entry) + "\n");

  // Human-readable summary to stderr (so it doesn't interfere with stdout streaming)
  const summary = `[${level.toUpperCase()}] ${eventType}: ${JSON.stringify(event)}`;
  if (level === "error") {
    process.stderr.write(`\x1b[31m${summary}\x1b[0m\n`);
  } else if (level === "warn") {
    process.stderr.write(`\x1b[33m${summary}\x1b[0m\n`);
  }
  // info and debug are silent on stderr to keep terminal clean
}

export function logInfo(
  eventType: string,
  event: Record<string, unknown>,
  context?: Record<string, unknown>
): void {
  log("info", eventType, event, context);
}

export function logDebug(
  eventType: string,
  event: Record<string, unknown>,
  context?: Record<string, unknown>
): void {
  log("debug", eventType, event, context);
}

export function logWarn(
  eventType: string,
  event: Record<string, unknown>,
  context?: Record<string, unknown>
): void {
  log("warn", eventType, event, context);
}

export function logError(
  eventType: string,
  event: Record<string, unknown>,
  context?: Record<string, unknown>
): void {
  log("error", eventType, event, context);
}

export function getSessionId(): string {
  return sessionId;
}
