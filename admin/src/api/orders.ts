import { request } from "./client";
import type { Order, OrderStatus } from "./types";

export const adminOrdersApi = {
  list: () => request<Order[]>("/api/admin/orders"),
  updateStatus: (id: string, status: OrderStatus) =>
    request<Order>(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
};
