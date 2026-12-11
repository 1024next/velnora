import type { Locale } from "../lib/i18n";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const API_ERROR_CODES = {
  NETWORK_ERROR: -9998,
  TOKEN_MISSING: -1001,
  TOKEN_INVALID: -1002,
  INVALID_CREDENTIALS: -1003,
} as const;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  locale?: Locale;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

const inFlightGetRequests = new Map<string, Promise<unknown>>();

function currentLocale(fallback: Locale = "zh"): Locale {
  try {
    const saved = localStorage.getItem("velnora-locale");
    if (saved === "zh" || saved === "en" || saved === "vi") return saved;
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
  return fallback;
}

export function queryString(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  if (method !== "GET" || options.signal) return performApiRequest<T>(path, options);

  const locale = currentLocale(options.locale);
  const key = `${locale}:${options.token ?? ""}:${path}`;
  const pending = inFlightGetRequests.get(key);
  if (pending) return pending as Promise<T>;

  const request = performApiRequest<T>(path, { ...options, locale });
  inFlightGetRequests.set(key, request);
  void request.finally(() => {
    if (inFlightGetRequests.get(key) === request) inFlightGetRequests.delete(key);
  }).catch(() => {});
  return request;
}

async function performApiRequest<T>(path: string, options: RequestOptions): Promise<T> {
  const headers = new Headers(options.headers);
  const locale = currentLocale(options.locale);
  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  headers.set("Accept-Language", locale);
  headers.set("X-Locale", locale);

  let response: Response;
  try {
    response = await fetch(path, { method: options.method ?? "GET", body, headers, signal: options.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    const message = locale === "vi"
      ? "Không thể kết nối mạng. Vui lòng thử lại."
      : locale === "en"
        ? "Network connection failed. Please try again."
        : "网络连接失败，请稍后重试";
    throw new ApiError(message, 0, API_ERROR_CODES.NETWORK_ERROR);
  }

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => null);
  const envelope = payload as { code?: number; data?: T; msg?: string; error?: string; message?: string } | null;
  if (!response.ok || (envelope?.code !== undefined && envelope.code !== 1)) {
    throw new ApiError(
      envelope?.msg || envelope?.message || envelope?.error || `请求失败（${response.status}）`,
      response.status,
      envelope?.code,
    );
  }
  if (envelope && typeof envelope === "object" && "data" in envelope && "code" in envelope && "msg" in envelope) {
    return envelope.data as T;
  }
  return payload as T;
}
