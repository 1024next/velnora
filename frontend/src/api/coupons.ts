import { apiRequest } from "./client";
import type { CouponCampaign, UserCoupon } from "../types/shop";

export const couponApi = {
  welcome: (token?: string, signal?: AbortSignal) => apiRequest<CouponCampaign>("/api/campaigns/welcome", { token, signal }),
  claim: (activityId: number, token: string) => apiRequest<UserCoupon>(`/api/campaigns/${activityId}/claim`, { method: "POST", token, body: {} }),
  mine: (token: string, signal?: AbortSignal) => apiRequest<UserCoupon[]>("/api/coupons", { token, signal }),
};
