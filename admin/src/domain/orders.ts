import type { OrderStatus } from "../api/types";

export const orderStatuses: readonly OrderStatus[] = ["pending", "shipped", "done"];
export type OrderStatusFilter = OrderStatus | "";
export const orderPageSizes = [10, 20, 50] as const;

export function orderStatusTagType(status: OrderStatus): "warning" | "primary" | "success" {
  if (status === "pending") return "warning";
  if (status === "shipped") return "primary";
  return "success";
}
