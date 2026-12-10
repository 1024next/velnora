import { apiRequest } from "./client";
import type { Address, CartLine, CustomerUser, Notice } from "../types/shop";

export const accountApi = {
  updateProfile: (token: string, body: { nickname: string; phone: string; password: string }) =>
    apiRequest<CustomerUser>("/api/auth/profile", { method: "PUT", token, body }),
  addresses: (token: string) => apiRequest<Address[]>("/api/addresses", { token }),
  saveAddress: (token: string, address: Address) =>
    apiRequest<Address>("/api/addresses", {
      method: "POST",
      token,
      body: {
        id: /^\d+$/.test(address.id ?? "") ? address.id : "",
        name: address.name,
        phone: address.phone,
        address: address.address,
        default: Boolean(address.default),
      },
    }),
  setDefaultAddress: (token: string, id: string) =>
    apiRequest<{ ok: boolean }>("/api/addresses/default", { method: "POST", token, body: { id } }),
  favorites: (token: string) => apiRequest<string[]>("/api/favorites", { token }),
  saveFavorites: (token: string, ids: string[]) =>
    apiRequest<string[]>("/api/favorites", { method: "PUT", token, body: { ids } }),
  cart: (token: string) => apiRequest<CartLine[]>("/api/cart", { token }),
  saveCart: (token: string, items: CartLine[]) =>
    apiRequest<CartLine[]>("/api/cart", { method: "PUT", token, body: { items } }),
  notices: (token: string) => apiRequest<Notice[]>("/api/notifications", { token }),
  readNotices: (token: string, body: { id?: string; all?: boolean }) =>
    apiRequest<{ ok: boolean }>("/api/notifications/read", { method: "POST", token, body }),
};
