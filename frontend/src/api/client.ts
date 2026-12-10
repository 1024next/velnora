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

export function queryString(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (options.locale) {
    headers.set("Accept-Language", options.locale);
    headers.set("X-Locale", options.locale);
  }

  let response: Response;
  try {
    response = await fetch(path, { method: options.method ?? "GET", body, headers, signal: options.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("网络连接失败，请稍后重试", 0, "NETWORK_ERROR");
  }

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const errorPayload = payload as { error?: string; message?: string; code?: string } | null;
    throw new ApiError(
      errorPayload?.error || errorPayload?.message || `请求失败（${response.status}）`,
      response.status,
      errorPayload?.code,
    );
  }
  return payload as T;
}
