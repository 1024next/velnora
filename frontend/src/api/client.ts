import type { Locale } from "../lib/i18n";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  locale?: Locale;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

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

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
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
    throw new ApiError(message, 0, "NETWORK_ERROR");
  }

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const errorPayload = payload as { error?: string; message?: string; code?: string } | null;
    throw new ApiError(
      errorPayload?.message || errorPayload?.error || `请求失败（${response.status}）`,
      response.status,
      errorPayload?.code,
    );
  }
  return payload as T;
}
