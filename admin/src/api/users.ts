import { request } from "./client";
import type { AdminUser } from "./types";

export const adminUsersApi = {
  list: () => request<AdminUser[]>("/api/admin/users"),
};
