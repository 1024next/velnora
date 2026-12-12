import { request } from "./client";
import type { CouponCampaign } from "./types";

export const adminCampaignsApi = {
  welcome: () => request<CouponCampaign>("/api/admin/campaigns/welcome"),
  saveWelcome: (campaign: CouponCampaign) => request<CouponCampaign>("/api/admin/campaigns/welcome", {
    method: "PUT",
    body: JSON.stringify(campaign),
  }),
};
