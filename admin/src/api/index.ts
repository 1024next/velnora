import { getToken, request } from "./client";
import type {
  AdminUser,
  AuthResponse,
  Catalog,
  Order,
  OrderStatus,
  Product,
  Review,
  Shop,
  SupportMessage,
  SupportThread,
} from "./types";

export { ApiError, getToken, setToken } from "./client";
export { categories, statusLabel } from "./types";
export type {
  AdminUser,
  AuthResponse,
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
} from "./types";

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
  catalog: () => request<Catalog>("/api/admin/catalog"),
  updateShop: (shop: Shop) =>
    request<Shop>("/api/admin/shop", {
      method: "PUT",
      body: JSON.stringify(shop),
    }),
  products: () => request<Product[]>("/api/admin/products"),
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
