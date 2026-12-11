export interface ChatMessage {
  id: string;
  role: "agent" | "user";
  text: string;
  time: string;
}
