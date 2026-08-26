import { describe, expect, it } from "vitest";
import {
  createGoogleAuthorizationRequest,
  decodePendingGoogleOAuth,
  encodePendingGoogleOAuth,
  isValidGoogleState,
  parseGoogleProfile,
  requireGoogleOAuthConfig,
} from "./googleOAuth";

describe("Google OAuth", () => {
  const config = { clientId: "client-id", clientSecret: "client-secret" };

  it("cria uma autorização com callback da origem do aplicativo e escopos mínimos", () => {
    const request = createGoogleAuthorizationRequest(config, "https://caderno.example.com");
    const url = new URL(request.authorizationUrl);

    expect(url.searchParams.get("redirect_uri")).toBe("https://caderno.example.com/api/auth/google/callback");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("state")).toBe(request.pending.nonce);
  });

  it("rejeita configuração ausente e origem HTTP não local", () => {
    expect(() => requireGoogleOAuthConfig({ clientId: "", clientSecret: "x" })).toThrow("not configured");
    expect(() => createGoogleAuthorizationRequest(config, "http://caderno.example.com")).toThrow("HTTPS");
  });

  it("valida state com cookie pendente e rejeita perfil sem e-mail verificado", () => {
    const pending = { nonce: "nonce", origin: "https://caderno.example.com", createdAt: Date.now() };
    expect(decodePendingGoogleOAuth(encodePendingGoogleOAuth(pending))).toEqual(pending);
    expect(isValidGoogleState(pending, "nonce")).toBe(true);
    expect(() => parseGoogleProfile({ sub: "sub", email: "email@example.com", email_verified: false })).toThrow("verified");
  });
});
