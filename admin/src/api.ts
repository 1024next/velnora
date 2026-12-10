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

const TOKEN_KEY = "velnora-admin-token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

export function setToken(token: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError(0, "后端没有连上");
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (response.status === 401) {
    if (!path.endsWith("/login") && !path.endsWith("/register")) {
      setToken("");
    }
    throw new ApiError(401, data.error || "请先登录");
  }
  if (!response.ok) throw new ApiError(response.status, data.error || "请求没有完成");
  return data;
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

export const api = {
  login: (username: string, password: string) =>
    request<AuthResponse>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  register: (username: string, password: string) =>
    request<AuthResponse>("/api/admin/register", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>("/api/admin/logout", { method: "POST" }),
  me: () => request<AdminUser>("/api/admin/me"),
  users: () => request<AdminUser[]>("/api/admin/users"),
  catalog: () => request<Catalog>("/api/catalog"),
  updateShop: (shop: Shop) =>
    request<Shop>("/api/admin/shop", {
      method: "PUT",
      body: JSON.stringify(shop),
    }),
  products: () => request<Product[]>("/api/products"),
  orders: () => request<Order[]>("/api/admin/orders"),
  saveProduct: (product: Product, creating: boolean) =>
    request<Product>(creating ? "/api/admin/products" : `/api/admin/products/${product.id}`, {
      method: creating ? "POST" : "PUT",
      body: JSON.stringify(product),
    }),
  deleteProduct: (id: string) => request<{ ok: boolean }>(`/api/admin/products/${id}`, { method: "DELETE" }),
  updateOrder: (id: string, status: OrderStatus) =>
    request<Order>(`/api/admin/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  reviews: () => request<Review[]>("/api/admin/reviews"),
  deleteReview: (id: number) => request<void>(`/api/admin/reviews/${id}`, { method: "DELETE" }),
  supportThreads: () => request<SupportThread[]>("/api/admin/support/threads"),
  supportMessages: (sessionId: string) =>
    request<SupportMessage[]>(`/api/admin/support/messages/${encodeURIComponent(sessionId)}`),
  replySupport: (sessionId: string, content: string) =>
    request<SupportMessage>(`/api/admin/support/messages/${encodeURIComponent(sessionId)}`, {
      method: "POST",
      body: JSON.stringify({ content }),
    }),
  uploadImage: async (file: File): Promise<{ url: string }> => {
    const fd = new FormData();
    fd.append("file", file);
    const token = getToken();
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !data.url) throw new Error(data.error || "图片上传失败");
    return { url: data.url };
  },
};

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
