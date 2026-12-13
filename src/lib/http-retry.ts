export interface RetryFetchOptions {
  retries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  retryOnStatuses?: number[];
}

const DEFAULT_RETRY_STATUSES = [429, 500, 502, 503, 504];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetches an upstream API URL with exponential backoff on rate limits (429)
 * and transient server/network errors without masking permanent client failures.
 */
export async function fetchWithRetry(
  url: string,
  init?: RequestInit,
  options: RetryFetchOptions = {}
): Promise<Response> {
  const retries = options.retries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 350;
  const timeoutMs = options.timeoutMs ?? 15000;
  const retryOnStatuses = options.retryOnStatuses ?? DEFAULT_RETRY_STATUSES;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (
        !retryOnStatuses.includes(response.status) ||
        attempt === retries
      ) {
        return response;
      }

      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
      const delay = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, 4000)
        : baseDelayMs * Math.pow(2, attempt);
      await sleep(delay);
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt === retries) break;
      await sleep(baseDelayMs * Math.pow(2, attempt));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Upstream API request timed out or failed after retries.");
}
