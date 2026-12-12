import { request } from "./client";
import type { InventoryMovement, Product } from "./types";

export const adminProductsApi = {
  list: () => request<Product[]>("/api/admin/products"),
  movements: (productId = "") => request<InventoryMovement[]>(`/api/admin/inventory/movements${productId ? `?productId=${encodeURIComponent(productId)}` : ""}`),
  save: (product: Product, creating: boolean) =>
    request<Product>(creating ? "/api/admin/products" : `/api/admin/products/${encodeURIComponent(product.id)}`, {
      method: creating ? "POST" : "PUT",
      body: JSON.stringify(product),
    }),
  remove: (id: string) => request<{ ok: boolean }>(`/api/admin/products/${encodeURIComponent(id)}`, { method: "DELETE" }),
  uploadImage: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<{ url: string }>("/api/admin/upload", { method: "POST", body: fd });
  },
};
