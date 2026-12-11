import { locale } from "../i18n";

const TOKEN_KEY = "velnora-admin-token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

export function setToken(token: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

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

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Locale", locale.value);
  headers.set("Accept-Language", locale.value);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    const message = locale.value === "vi"
      ? "Không thể kết nối mạng. Vui lòng thử lại."
      : locale.value === "en"
        ? "Network connection failed. Please try again."
        : "网络连接失败，请稍后重试";
    throw new ApiError(message, 0, "NETWORK_ERROR");
  }
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as (T & { error?: string; message?: string; code?: string }) | null;
  if (response.status === 401) {
    if (!path.endsWith("/login") && !path.endsWith("/register")) {
      setToken("");
    }
    throw new ApiError(data?.message || data?.error || "请先登录", 401, data?.code);
  }
  if (!response.ok) {
    throw new ApiError(data?.message || data?.error || `请求失败（${response.status}）`, response.status, data?.code);
  }
  return data as T;
}
