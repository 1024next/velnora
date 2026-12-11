export type AuthMode = "login" | "register";

export interface AuthLocationState {
  mode?: AuthMode;
  from?: string;
}
