import { request } from "./client";
import type { Review } from "./types";

export const adminReviewsApi = {
  list: () => request<Review[]>("/api/admin/reviews"),
  remove: (id: number) => request<void>(`/api/admin/reviews/${id}`, { method: "DELETE" }),
};
