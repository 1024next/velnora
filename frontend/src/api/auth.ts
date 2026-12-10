import { apiRequest } from "./client";
import type { CustomerUser } from "../types/shop";

export const customerAuthApi = {
  me: (token: string) => apiRequest<CustomerUser>("/api/auth/me", { token }),
  login: (phone: string, password: string) =>
    apiRequest<{ token: string; user: CustomerUser }>("/api/auth/login", { method: "POST", body: { phone, password } }),
  register: (phone: string, password: string, nickname: string) =>
    apiRequest<{ token: string; user: CustomerUser }>("/api/auth/register", {
      method: "POST",
      body: { phone, password, nickname },
    }),
  logout: (token: string) => apiRequest<{ ok: boolean }>("/api/auth/logout", { method: "POST", token }),
};
