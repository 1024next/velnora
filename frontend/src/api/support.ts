import { apiRequest, queryString } from "./client";
import type { SupportMessage } from "../../../shared/api-contracts";

export type { SupportMessage };

export const supportApi = {
  history: (sessionId: string, token?: string) =>
    apiRequest<SupportMessage[]>(`/api/support/messages?${queryString({ sessionId })}`, { token }),
  send: (sessionId: string, content: string, token?: string) =>
    apiRequest<SupportMessage>("/api/support/messages", {
      method: "POST",
      token,
      body: { sessionId, content },
    }),
};
