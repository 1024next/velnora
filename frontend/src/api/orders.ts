import { apiRequest } from "./client";
import type { Contact, Order } from "../types/shop";

export const orderApi = {
  list: (token: string) => apiRequest<Order[]>("/api/orders", { token }),
  get: (id: string, token: string) => apiRequest<Order>(`/api/orders/${encodeURIComponent(id)}`, { token }),
  create: (items: Array<{ productId: string; qty: number }>, contact: Contact, token: string, couponId?: number) =>
    apiRequest<Order>("/api/orders", { method: "POST", token, body: { items, contact, ...(couponId ? { couponId } : {}) } }),
  confirmReceipt: (id: string, token: string) =>
    apiRequest<Order>(`/api/orders/${encodeURIComponent(id)}/confirm`, { method: "POST", token }),
  cancel: (id: string, reason: string, token: string) =>
    apiRequest<Order>(`/api/orders/${encodeURIComponent(id)}/cancel`, { method: "POST", token, body: { reason } }),
  requestReturn: (id: string, reason: string, token: string) =>
    apiRequest<Order>(`/api/orders/${encodeURIComponent(id)}/returns`, { method: "POST", token, body: { reason } }),
};
