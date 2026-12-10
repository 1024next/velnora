import { request } from "./client";
import type { SupportMessage, SupportThread } from "./types";

export const adminSupportApi = {
  threads: () => request<SupportThread[]>("/api/admin/support/threads"),
  messages: (sessionId: string) =>
    request<SupportMessage[]>(`/api/admin/support/messages/${encodeURIComponent(sessionId)}`),
  reply: (sessionId: string, content: string) =>
    request<SupportMessage>(`/api/admin/support/messages/${encodeURIComponent(sessionId)}`, {
      method: "POST",
      body: JSON.stringify({ content }),
    }),
};
