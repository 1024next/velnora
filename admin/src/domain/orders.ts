import type { OrderStatus } from "../api/types";

export const orderStatuses: readonly OrderStatus[] = ["pending", "shipped"];
export const orderStatusFilters: readonly OrderStatus[] = ["pending", "shipped", "done", "cancelled"];
export type OrderStatusFilter = OrderStatus | "return_requested" | "";
export const orderPageSizes = [10, 20, 50] as const;

export function orderStatusTagType(status: OrderStatus): "warning" | "primary" | "success" | "info" {
  if (status === "pending") return "warning";
  if (status === "shipped") return "primary";
  if (status === "cancelled") return "info";
  return "success";
}
