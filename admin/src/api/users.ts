import { request } from "./client";
import type { AdminUser, CustomerAccount, CustomerActivity, SendNotificationInput, SendNotificationResult } from "./types";

export const adminUsersApi = {
  list: () => request<AdminUser[]>("/api/admin/users"),
  customers: () => request<CustomerAccount[]>("/api/admin/customers"),
  activity: (id: number) => request<CustomerActivity>(`/api/admin/customers/${id}/activity`),
  updateCustomer: (id: number, body: { phone: string; nickname: string; password: string }) =>
    request<CustomerAccount>(`/api/admin/customers/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  sendNotification: (body: SendNotificationInput) =>
    request<SendNotificationResult>("/api/admin/notifications", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
