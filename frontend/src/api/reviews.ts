import { apiRequest } from "./client";
import type { Review } from "../types/shop";

export const reviewApi = {
  list: (productId: string) =>
    apiRequest<Review[]>(`/api/products/${encodeURIComponent(productId)}/reviews`),
  eligibility: (productId: string, token: string) =>
    apiRequest<{ canReview: boolean; reason: string }>(
      `/api/products/${encodeURIComponent(productId)}/review-eligibility`,
      { token },
    ),
  create: (productId: string, rating: number, content: string, token: string) =>
    apiRequest<Review>(`/api/products/${encodeURIComponent(productId)}/reviews`, {
      method: "POST",
      token,
      body: { rating, content },
    }),
};
