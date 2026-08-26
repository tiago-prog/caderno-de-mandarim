import { randomBytes, timingSafeEqual } from "node:crypto";

export const GOOGLE_AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const GOOGLE_USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo";
export const GOOGLE_STATE_COOKIE = "google_oauth_state";
export const GOOGLE_STATE_TTL_MS = 10 * 60 * 1000;

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
};

export type PendingGoogleOAuth = {
  nonce: string;
  origin: string;
  createdAt: number;
};

export type GoogleProfile = {
  subject: string;
  email: string;
  name: string | null;
  picture: string | null;
};

export function requireGoogleOAuthConfig(config: GoogleOAuthConfig): GoogleOAuthConfig {
  if (!config.clientId || !config.clientSecret) {
    throw new Error("Google OAuth is not configured");
  }
  return config;
}

export function normalizeGoogleOrigin(value: string | undefined): string {
  if (!value) throw new Error("Missing application origin");

  const origin = new URL(value);
  const isLocalhost = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
  if (origin.protocol !== "https:" && !isLocalhost) {
    throw new Error("Google OAuth requires an HTTPS application origin");
  }
  if (origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("Application origin must not include a path, query, or hash");
  }
  return origin.origin;
}

export function encodePendingGoogleOAuth(value: PendingGoogleOAuth): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function decodePendingGoogleOAuth(value: string | undefined): PendingGoogleOAuth | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<PendingGoogleOAuth>;
    if (
      typeof parsed.nonce !== "string" ||
      typeof parsed.origin !== "string" ||
      typeof parsed.createdAt !== "number"
    ) {
      return null;
    }
    return {
      nonce: parsed.nonce,
      origin: normalizeGoogleOrigin(parsed.origin),
      createdAt: parsed.createdAt,
    };
  } catch {
    return null;
  }
}

export function createGoogleAuthorizationRequest(config: GoogleOAuthConfig, originValue: string) {
  requireGoogleOAuthConfig(config);
  const origin = normalizeGoogleOrigin(originValue);
  const nonce = randomBytes(32).toString("base64url");
  const redirectUri = `${origin}/api/auth/google/callback`;
  const url = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);

  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", nonce);
  url.searchParams.set("prompt", "select_account");

  return {
    authorizationUrl: url.toString(),
    pending: { nonce, origin, createdAt: Date.now() } satisfies PendingGoogleOAuth,
  };
}

export function isValidGoogleState(pending: PendingGoogleOAuth | null, state: string | undefined) {
  if (!pending || !state || Date.now() - pending.createdAt > GOOGLE_STATE_TTL_MS) return false;
  const expected = Buffer.from(pending.nonce);
  const received = Buffer.from(state);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function parseGoogleProfile(payload: unknown): GoogleProfile {
  if (!payload || typeof payload !== "object") throw new Error("Invalid Google user information");
  const source = payload as Record<string, unknown>;
  const subject = typeof source.sub === "string" ? source.sub : "";
  const email = typeof source.email === "string" ? source.email.trim().toLowerCase() : "";
  const emailVerified = source.email_verified === true || source.email_verified === "true";

  if (!subject || !email || !emailVerified) {
    throw new Error("Google did not provide a verified subject and email");
  }

  return {
    subject,
    email,
    name: typeof source.name === "string" && source.name.trim() ? source.name.trim() : null,
    picture: typeof source.picture === "string" && source.picture.trim() ? source.picture.trim() : null,
  };
}
