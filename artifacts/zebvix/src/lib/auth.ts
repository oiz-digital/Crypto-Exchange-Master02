import { setAuthTokenGetter } from "@workspace/api-client-react";

export const ACCESS_TOKEN_KEY = "zebvix_access_token";
export const REFRESH_TOKEN_KEY = "zebvix_refresh_token";

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

// Configure the generated API client to use our token
setAuthTokenGetter(() => {
  return getAccessToken();
});
