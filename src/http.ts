import { CliError } from "./errors.js";

export const TIMEOUT_MS = 15_000;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** fetch with a hard timeout and human error messages. Never echoes headers. */
export async function request(
  url: string,
  init: RequestInit,
  { fetchImpl = fetch, timeoutMs = TIMEOUT_MS, service }: { fetchImpl?: FetchLike; timeoutMs?: number; service: string },
): Promise<Response> {
  try {
    return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new CliError(
        `${service} did not answer within ${Math.round(timeoutMs / 1000)} s`,
        "Check your connection and try again in a minute.",
      );
    }
    throw new CliError(`Could not reach ${service} (${(err as Error)?.message ?? "network error"})`, "Check your connection or proxy settings.");
  }
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Seconds from a Retry-After header (delta seconds or HTTP date). */
export function retryAfterMs(header: string | null, fallbackMs: number, now = Date.now()): number {
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isNaN(date) ? fallbackMs : Math.max(0, date - now);
}
