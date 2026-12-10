import { request } from "./client";
import type { AdminUser, AuthResponse } from "./types";

export const adminAuthApi = {
  login: (username: string, password: string) =>
    request<AuthResponse>("/api/admin/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  register: (username: string, password: string) =>
    request<AuthResponse>("/api/admin/register", { method: "POST", body: JSON.stringify({ username, password }) }),
  logout: () => request<{ ok: boolean }>("/api/admin/logout", { method: "POST" }),
  me: () => request<AdminUser>("/api/admin/me"),
};
