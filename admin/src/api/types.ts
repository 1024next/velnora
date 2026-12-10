export type Category = "incense" | "vessel" | "textile" | "candle";
export type OrderStatus = "pending" | "shipped" | "done";

export interface AdminUser {
  id: number;
  username: string;
}

export interface AuthResponse {
  token: string;
  user: AdminUser;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  categoryLabel: string;
  price: number;
  unit: string;
  series: string;
  summary: string;
  note: string;
  spec: string;
  origin: string;
  scent?: string;
  stock: number;
  burn?: string;
  featured?: boolean;
  pairsWith?: string;
  image?: string;
  images?: string[];
  nameEn?: string;
  summaryEn?: string;
  noteEn?: string;
  seriesEn?: string;
}

export interface Shop {
  name: string;
  place: string;
  address: string;
  hours: string;
  shipNote: string;
}

export interface Catalog {
  shop: Shop;
  week: { values: number[]; unit: string };
  products: Product[];
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  unit: string;
}

export interface Order {
  id: string;
  createdAt: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  contact: { name: string; phone: string; address: string; note?: string };
}

export interface Review {
  id: number;
  productId: string;
  author: string;
  rating: number;
  content: string;
  createdAt: string;
}

export interface SupportThread {
  sessionId: string;
  customerName: string;
  lastMessage: string;
  lastAt: string;
  count: number;
}

export interface SupportMessage {
  id: number;
  sessionId: string;
  customerName: string;
  sender: "user" | "agent";
  content: string;
  createdAt: string;
}

export const categories: Array<{ id: Category; label: string }> = [
  { id: "incense", label: "线香" },
  { id: "vessel", label: "器物" },
  { id: "textile", label: "织物" },
  { id: "candle", label: "烛火" },
];

export const statusLabel: Record<OrderStatus, string> = {
  pending: "待发出",
  shipped: "已发出",
  done: "已完成",
};
