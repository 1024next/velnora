import { request } from "./client";
import type { Catalog, Shop } from "./types";

export const adminCatalogApi = {
  get: () => request<Catalog>("/api/admin/catalog"),
  updateShop: (shop: Shop) => request<Shop>("/api/admin/shop", { method: "PUT", body: JSON.stringify(shop) }),
};
