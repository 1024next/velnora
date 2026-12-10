import type { Category, OrderStatus } from "../../../shared/api-contracts";

export type {
  Catalog,
  Category,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  Review,
  Shop,
  SupportMessage,
  SupportThread,
  Week,
} from "../../../shared/api-contracts";

export interface AdminUser {
  id: number;
  username: string;
}

export interface AuthResponse {
  token: string;
  user: AdminUser;
}

export const categories: Array<{ id: Category; label: string }> = [
  { id: "scent", label: "香品与艾草" },
  { id: "tea", label: "茶叶与饮品" },
  { id: "tableware", label: "茶器与香具" },
  { id: "textile", label: "家居布艺" },
];

export const statusLabel: Record<OrderStatus, string> = {
  pending: "待发出",
  shipped: "已发出",
  done: "已完成",
};
