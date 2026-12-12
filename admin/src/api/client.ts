import { locale } from "../i18n";

const TOKEN_KEY = "velnora-admin-token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setToken(token: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // The current app session can continue without persisting the token.
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number | string,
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
    throw new ApiError(message, 0, -9998);
  }
  if (response.status === 204) return undefined as T;
  const payload = (await response.json().catch(() => null)) as {
    code?: number | string;
    data?: T;
    msg?: string;
    error?: string;
    message?: string;
  } | null;
  if (response.status === 401) {
    if (!path.endsWith("/login")) {
      setToken("");
    }
    throw new ApiError(payload?.msg || payload?.message || payload?.error || "请先登录", 401, payload?.code);
  }
  if (!response.ok) {
    throw new ApiError(payload?.msg || payload?.message || payload?.error || `请求失败（${response.status}）`, response.status, payload?.code);
  }
  if (payload && typeof payload === "object" && "data" in payload && "code" in payload && "msg" in payload) {
    if (payload.code !== 1 && payload.code !== "OK") {
      throw new ApiError(payload.msg || `请求失败（${response.status}）`, response.status, payload.code);
    }
    return payload.data as T;
  }
  return payload as T;
}
