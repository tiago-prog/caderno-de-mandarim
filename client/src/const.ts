export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Starts the server-side Google OAuth flow. The backend creates the one-time
// CSRF state in an HttpOnly cookie; no provider secret reaches the browser.
export const startLogin = () => {
  const url = new URL("/api/auth/google", window.location.origin);
  url.searchParams.set("origin", window.location.origin);
  window.location.assign(url.toString());
};
