import { apiRequest, queryString } from "./client";
import type { SupportMessage } from "../types/shop";

export type { SupportMessage };

export const supportApi = {
  history: (sessionId: string, token?: string, signal?: AbortSignal) =>
    apiRequest<SupportMessage[]>(`/api/support/messages?${queryString({ sessionId })}`, { token, signal }),
  send: (sessionId: string, content: string, token?: string) =>
    apiRequest<SupportMessage>("/api/support/messages", {
      method: "POST",
      token,
      body: { sessionId, content },
    }),
};
