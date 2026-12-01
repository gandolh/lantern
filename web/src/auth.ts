import { configureAuth, getAuthClient, type AuthClient } from "../vendor/ward/ward-auth-react.js";
import { onUnauthorized } from "./api";
import { API_BASE } from "./base";

export const AUTH_BASE_PATH = `${API_BASE}/auth`;

configureAuth({ basePath: AUTH_BASE_PATH });

export function authClient(): AuthClient {
  return getAuthClient();
}

onUnauthorized(() => {
  void authClient()
    .refresh()
    .catch(() => undefined);
});
