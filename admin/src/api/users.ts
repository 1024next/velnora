import { request } from "./client";
import type { AdminRole, AdminUser, CustomerAccount, CustomerActivity, NotificationRecipient, SendNotificationInput, SendNotificationResult, SentNotification } from "./types";

export const adminUsersApi = {
  list: () => request<AdminUser[]>("/api/admin/users"),
  customers: () => request<CustomerAccount[]>("/api/admin/customers"),
  activity: (id: number) => request<CustomerActivity>(`/api/admin/customers/${id}/activity`),
  updateCustomer: (id: number, body: { phone: string; nickname: string; password: string }) =>
    request<CustomerAccount>(`/api/admin/customers/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  updateAdminRole: (id: number, role: AdminRole) => request<AdminUser>(`/api/admin/admins/${id}/role`, { method: "PUT", body: JSON.stringify({ role }) }),
  sendNotification: (body: SendNotificationInput) =>
    request<SendNotificationResult>("/api/admin/notifications", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  notificationHistory: () => request<SentNotification[]>("/api/admin/notifications"),
  notificationRecipients: (id: string) => request<NotificationRecipient[]>(`/api/admin/notifications/${encodeURIComponent(id)}/recipients`),
};
