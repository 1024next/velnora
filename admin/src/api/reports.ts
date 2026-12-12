import { request } from "./client";
import type { AdminAuditLog, OperationsReport } from "./types";

export const adminReportsApi = {
  operations: (startDate: string, endDate: string) => request<OperationsReport>(`/api/admin/reports/operations?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`),
  auditLogs: () => request<AdminAuditLog[]>("/api/admin/audit-logs"),
};
