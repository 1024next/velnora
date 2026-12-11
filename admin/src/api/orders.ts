import { request } from "./client";
import type { Order, OrderStatus } from "./types";

export const adminOrdersApi = {
  list: () => request<Order[]>("/api/admin/orders"),
  updateStatus: (id: string, status: OrderStatus, carrier = "", trackingNumber = "") =>
    request<Order>(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status, carrier, trackingNumber }),
    }),
  reviewReturn: (id: string, decision: "approved" | "rejected") =>
    request<Order>(`/api/admin/orders/${encodeURIComponent(id)}/return-review`, { method: "POST", body: JSON.stringify({ decision }) }),
};
